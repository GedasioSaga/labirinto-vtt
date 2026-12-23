/**
 * O MAPA PRONTO COMO CENA DO PROGRAMA (22/12/2026, item 27): a imagem no fundo, as paredes, as portas e as luzes no lugar
 * delas. Pura: quem lê o arquivo é `lerUvtt.ts`, e quem grava é `importarUvtt.ts`.
 */
import type { Light, MapData, Wall } from '../../types/map'
import { comMapaNovo } from '../mapaNovo'
import { createEmptyMap } from '../mapFactory'
import { comForaDoChaoDeCenaNova } from '../offFloor'
import { dentroDoMapa, type Segmento, segmentosDasLinhas } from './linhasDoUvtt'
import type { LuzUvtt, MapaUvtt, PassagemUvtt } from './lerUvtt'
import type { ParedeDaImagem } from './paredesDaImagem'

export interface OpcoesDoMapaPronto {
  readonly id: string
  readonly nome: string
  /** O caminho da imagem já gravada na pasta do mapa. */
  readonly fundoSrc: string
  /** A largura dela como foi gravada: a imagem grande encolhe, e a grade encolhe junto. */
  readonly larguraDaImagem: number
  /** O que é a passagem aberta: no `.dd2vtt` é janela; nos outros, porta aberta. */
  readonly passagemAberta: 'janela' | 'porta'
  readonly novoId: () => string
}

/** Menor que isto, em px, é ponto e não parede. */
const PAREDE_MINIMA_PX = 1
/** Porta mais larga que isto, em casas, tem duas folhas. */
const LARGURA_DE_DUAS_FOLHAS = 1.75
const ALCANCE_DA_LUZ = { minimo: 0.5, maximo: 60 }
const FORCA_DA_LUZ = { minimo: 0.1, maximo: 1 }

const preso = (valor: number, { minimo, maximo }: { minimo: number; maximo: number }): number => Math.min(maximo, Math.max(minimo, valor))

function paredesDoUvtt(uvtt: MapaUvtt, grid: number, { novoId, passagemAberta }: OpcoesDoMapaPronto): Wall[] {
  const naMedida = ({ de, ate }: Segmento): Pick<Wall, 'id' | 'x1' | 'y1' | 'x2' | 'y2' | 'blocksLight' | 'blocksMove' | 'door'> | null => {
    const parede = { x1: de.x * grid, y1: de.y * grid, x2: ate.x * grid, y2: ate.y * grid }
    if (Math.hypot(parede.x2 - parede.x1, parede.y2 - parede.y1) < PAREDE_MINIMA_PX) return null
    return { id: novoId(), ...parede, blocksLight: true, blocksMove: true, door: null }
  }
  const paredes = segmentosDasLinhas(uvtt.linhas, uvtt.passagens, uvtt.largura, uvtt.altura).flatMap((segmento): ParedeDaImagem[] => {
    const parede = naMedida(segmento)
    return parede === null ? [] : [{ ...parede, hidden: true, naImagem: true }]
  })
  const passagens = uvtt.passagens.flatMap((passagem: PassagemUvtt): ParedeDaImagem[] => {
    const dentro = dentroDoMapa(passagem, uvtt.largura, uvtt.altura)
    const parede = dentro === null ? null : naMedida(dentro)
    if (parede === null) return []
    if (!passagem.fechada && passagemAberta === 'janela') return [{ ...parede, janela: true, hidden: true, naImagem: true }]
    const largura = Math.hypot(passagem.ate.x - passagem.de.x, passagem.ate.y - passagem.de.y)
    // A porta nasce à vista e leva a marca: virada secreta, ela emenda com a parede da imagem em vez de aparecer sozinha.
    return [{ ...parede, naImagem: true, door: { open: !passagem.fechada, locked: false, kind: largura >= LARGURA_DE_DUAS_FOLHAS ? 'double' : 'normal' } }]
  })
  return [...paredes, ...passagens]
}

const luzNoMapa = ({ largura, altura }: MapaUvtt, { x, y }: LuzUvtt): boolean => x >= 0 && y >= 0 && x <= largura && y <= altura

function luzesDoUvtt(uvtt: MapaUvtt, grid: number, novoId: () => string): Light[] {
  return uvtt.luzes.filter((luz) => luzNoMapa(uvtt, luz)).map((luz) => ({
    id: novoId(),
    x: luz.x * grid,
    y: luz.y * grid,
    radius: preso(luz.alcance, ALCANCE_DA_LUZ) * grid,
    color: luz.cor,
    intensity: preso(luz.forca, FORCA_DA_LUZ),
  }))
}

/**
 * A grade sai da imagem, e não do `pixels_per_grid`: o fundo do mapa é pintado em tamanho natural, então é ela que diz
 * quantos px tem uma casa. Nasce como todo mapa novo, com a imagem à vista dos jogadores no que cada um já conhece, e sem
 * peça de Chão, que taparia a imagem.
 */
export function mapaDoUvtt(uvtt: MapaUvtt, opcoes: OpcoesDoMapaPronto): MapData {
  const grid = opcoes.larguraDaImagem / uvtt.largura
  return {
    ...comMapaNovo(comForaDoChaoDeCenaNova(createEmptyMap(opcoes.id, opcoes.nome, Math.ceil(uvtt.largura), Math.ceil(uvtt.altura), grid))),
    background: { type: 'image', src: opcoes.fundoSrc },
    walls: paredesDoUvtt(uvtt, grid, opcoes),
    lights: luzesDoUvtt(uvtt, grid, opcoes.novoId),
    fundoDoJogador: { ligado: true },
  }
}

/** Portas, janelas e luzes fora da beira do mapa. As paredes de fora não contam: o arquivo de um recorte sempre as traz. */
const pecasForaDaBeira = (uvtt: MapaUvtt): number =>
  uvtt.passagens.filter((p) => dentroDoMapa(p, uvtt.largura, uvtt.altura) === null).length + uvtt.luzes.filter((luz) => !luzNoMapa(uvtt, luz)).length

const quantos = (n: number, um: string, varios: string): string[] => (n === 0 ? [] : [`${n} ${n === 1 ? um : varios}`])

/** A frase do aviso: o que veio, e o que ficou de fora. */
export function resumoDoImportado(mapa: Pick<MapData, 'width' | 'height' | 'walls' | 'lights'>, uvtt: MapaUvtt): string {
  const portas = mapa.walls.filter((w) => w.door !== null).length
  const janelas = mapa.walls.filter((w) => w.janela === true).length
  const veio = [
    `${mapa.width} × ${mapa.height} casas`,
    ...quantos(mapa.walls.length - portas - janelas, 'parede', 'paredes'),
    ...quantos(portas, 'porta', 'portas'),
    ...quantos(janelas, 'janela', 'janelas'),
    ...quantos(mapa.lights.length, 'luz', 'luzes'),
  ]
  const tortas = quantos(uvtt.ignorados, 'peça torta ficou de fora', 'peças tortas ficaram de fora')
  const longe = quantos(pecasForaDaBeira(uvtt), 'peça está fora da beira do mapa e não entrou', 'peças estão fora da beira do mapa e não entraram')
  return [`Mapa importado: ${veio.join(', ')}.`, ...[...tortas, ...longe].map((frase) => `${frase}.`)].join(' ')
}
