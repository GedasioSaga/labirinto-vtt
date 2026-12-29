/**
 * ONDE A CIDADE PRONTA NASCE (P35), e o mapa pronto para ela: do tamanho certo, com a grama no fundo. O mapa só cresce para a
 * direita e para baixo, e nada do mestre sai do lugar. A cidade do botão em que ele não mexeu dá lugar à outra; a dele nunca sai
 * sozinha: a nova nasce ao lado, e, se não couber, o cartão pergunta. Pura.
 */
import { MAP_SIDE_MAX } from '../../../lib/mapFactory'
import { foraDoChaoLivre } from '../../../lib/offFloor'
import { comTerreno } from '../../../lib/terrenoDoChao'
import type { FloorPiece, MapData } from '../../../types/map'
import type { CidadeDoMapa, EscolhasDaCidade } from '../../../types/mapa/cidade'
import { casasAbertas, semAsCasasAbertas } from '../abertas'
import { LARGURA_DO_CAMPO, temCampo } from '../campo'
import { caixaDosPontos, entre, numeroDoTexto, type Caixa, type Ponto } from '../contas'
import { TETO_DE_CASAS } from '../encher'
import { assinaturaDaRua, ruasDosBairros } from '../ruas'
import { casasQueCabem } from './plano'
import { terrenoDaPlanta } from './planta'

/** O chão da cidade pronta. O id fixo faz a próxima cidade achar a grama desta. */
const ID_DA_GRAMA = 'grama-da-cidade'
export const MATERIAL_DA_GRAMA = 'grama-calma'
/** Entre a cidade do mestre e a que nasce ao lado, em casas. */
const ENTRE_AS_CIDADES = 8
/** Com menos vagas que isto não vale erguer outra ao lado. */
const MENOS_QUE_ISTO_NAO_VALE = 200
/** Ao lado de uma imagem a cidade encolhe de tanto em tanto, até caber. */
const PASSO_DO_ENCOLHER = 100

export interface CidadeQueSai {
  readonly casas: number
  readonly bairros: number
}

export type LugarDaCidade =
  | {
      readonly tipo: 'nasce'
      readonly origem: Ponto
      readonly lados: readonly [largura: number, altura: number]
      /** O tamanho do mapa depois, nos quadros dele. */
      readonly largura: number
      readonly altura: number
      /** A cidade que está no mapa sai antes. */
      readonly troca: boolean
      readonly casas: number
      /** Onde a grama entra, em quadros do mapa: ele todo, ou só o lado novo do mapa que tem imagem de fundo. */
      readonly grama: Caixa
    }
  | { readonly tipo: 'perguntar'; readonly sai: CidadeQueSai }
  /** A imagem de fundo enche o maior mapa. */
  | { readonly tipo: 'semLugar' }

const contar = (cidade: CidadeDoMapa): CidadeQueSai => ({ casas: cidade.casas.length + (cidade.abertas?.length ?? 0), bairros: cidade.bairros.length })

const resumo = (partes: readonly unknown[]): string => numeroDoTexto(partes.join()).toString(36)

/** O resumo da cidade que está no mapa: mudou um bairro, uma casa, uma rua ou um muro, ele é outro. Igual antes e depois de salvar. */
export function marcaDaCidade({ cidade, floor }: Pick<MapData, 'cidade' | 'floor'>): string {
  if (cidade === undefined) return ''
  const { bairros, casas, muralhas = [], abertas = [] } = cidade
  return [
    resumo(bairros.flatMap(({ id, nome, contorno, semente, escolhas: e, paleta, vazios, ruasDele, praca, quemMora }) =>
      [id, nome, contorno, semente, e.aperto, e.torto, e.tamanho, e.becos, e.patio, e.campo === true, e.praca === true, paleta, vazios, ruasDele, praca?.x, praca?.y, praca?.raio, quemMora?.zona, quemMora?.porCasa])),
    resumo(casas),
    resumo(muralhas.flatMap((m) => [m.id, m.p, m.fechada, m.largura, m.cadaTorre, m.quina, m.portoes])),
    resumo(abertas.map((a) => a.sala)),
    // A ordem das ruas no chão depende de quantos bairros vieram em cada leva, e não do que elas são.
    resumo(floor.filter((p) => p.rua === true).map((p) => `${p.id}${assinaturaDaRua(p)}`).sort()),
  ].join('.')
}

const conferidas = new WeakMap<CidadeDoMapa, { readonly floor: MapData['floor']; readonly igual: boolean }>()

/** A cidade do mapa nasceu do botão, sozinha nele, e o mestre não mexeu nela? Guardado: o cartão pergunta a cada mudança do mapa. */
export function aindaEComoNasceu({ cidade, floor }: Pick<MapData, 'cidade' | 'floor'>): boolean {
  if (cidade?.pronta === undefined || cidade.pronta.marca === '') return false
  let feita = conferidas.get(cidade)
  if (feita === undefined || feita.floor !== floor) {
    feita = { floor, igual: cidade.pronta.marca === marcaDaCidade({ cidade, floor }) }
    conferidas.set(cidade, feita)
  }
  return feita.igual
}

/** Até onde vai a cidade do mestre, com o campo dela. */
function caixaDaCidade({ bairros, muralhas = [] }: CidadeDoMapa): Caixa {
  return caixaDosPontos([...bairros.flatMap((b) => cantos(caixaDosPontos(b.contorno, temCampo(b) ? LARGURA_DO_CAMPO : 0))), ...muralhas.flatMap((m) => m.p)])
}
const cantos = ([x0, y0, x1, y1]: Caixa): Ponto[] => [[x0, y0], [x1, y1]]

/** `trocar` = o mestre já respondeu que sim: a cidade daqui sai. */
export function lugarDaCidade(map: MapData, casasPedidas: number, escolhas: EscolhasDaCidade, trocar = false): LugarDaCidade {
  const { cidade } = map
  const sai = cidade !== undefined && (trocar || aindaEComoNasceu(map))
  /** Quantos quadros do mapa mede uma casa da grade da cidade de agora; a que sai leva a grade dela junto. */
  const daCidade = (cidade?.grade ?? map.grid) / map.grid
  const quadros = sai ? 1 : daCidade
  const [W, H] = [map.width / quadros, map.height / quadros]
  const teto = MAP_SIDE_MAX / quadros
  const pedidas = casasQueCabem(escolhas, casasPedidas)
  const comImagem = map.background.type === 'image'
  const nasce = ([x, y]: Ponto, [w, h]: readonly [number, number], troca: boolean, casas: number): LugarDaCidade => {
    const largura = Math.min(MAP_SIDE_MAX, Math.max(map.width, Math.ceil((x + w) * quadros)))
    const altura = Math.min(MAP_SIDE_MAX, Math.max(map.height, Math.ceil((y + h) * quadros)))
    return { tipo: 'nasce', origem: [x, y], lados: [w, h], troca, casas, largura, altura, grama: comImagem ? [x * quadros, x > 0 ? 0 : y * quadros, largura, altura] : [0, 0, largura, altura] }
  }
  const cabe = ([x, y]: Ponto, [largura, altura]: readonly [number, number]): boolean => x + largura <= teto && y + altura <= teto

  if (cidade === undefined || sai) {
    const velha = cidade?.pronta
    const pronta = velha === undefined ? undefined : { origem: velha.origem.map((v) => v * daCidade), lados: velha.lados.map((v) => v * daCidade) }
    if (comImagem) {
      // A imagem do mestre continua à vista: a cidade nasce ao lado dela, do tamanho que couber.
      const cantosLivres: readonly Ponto[] = pronta === undefined ? [[Math.ceil(W), 0], [0, Math.ceil(H)]] : [[pronta.origem[0], pronta.origem[1]]]
      for (let casas = pedidas; casas >= MENOS_QUE_ISTO_NAO_VALE; casas -= PASSO_DO_ENCOLHER) {
        const lados = terrenoDaPlanta(casas, escolhas)
        const lugar = cantosLivres.find((canto) => cabe(canto, lados))
        if (lugar !== undefined) return nasce(lugar, lados, sai, casas)
      }
      return { tipo: 'semLugar' }
    }
    const lados = terrenoDaPlanta(pedidas, escolhas)
    // A outra nasce em volta do mesmo meio; sem cidade nenhuma, no meio do mapa. No mapa menor que ela, no canto de cima.
    const [cx, cy] = pronta === undefined ? [W / 2, H / 2] : [pronta.origem[0] + pronta.lados[0] / 2, pronta.origem[1] + pronta.lados[1] / 2]
    return nasce([Math.floor(entre(cx - lados[0] / 2, 0, Math.max(0, W - lados[0]))), Math.floor(entre(cy - lados[1] / 2, 0, Math.max(0, H - lados[1])))], lados, sai, pedidas)
  }

  const vagas = TETO_DE_CASAS - contar(cidade).casas
  const casas = Math.min(pedidas, vagas)
  if (casas < MENOS_QUE_ISTO_NAO_VALE) return { tipo: 'perguntar', sai: contar(cidade) }
  const lados = terrenoDaPlanta(casas, escolhas)
  const [x0, y0, x1, y1] = caixaDaCidade(cidade)
  const [direita, embaixo] = comImagem ? [W, H] : [entre(x1 + ENTRE_AS_CIDADES, 0, teto), entre(y1 + ENTRE_AS_CIDADES, 0, teto)]
  const aoLado: Ponto = [Math.ceil(direita), Math.floor(entre((y0 + y1 - lados[1]) / 2, 0, Math.max(0, H - lados[1])))]
  const abaixo: Ponto = [Math.floor(entre((x0 + x1 - lados[0]) / 2, 0, Math.max(0, W - lados[0]))), Math.ceil(embaixo)]
  const lugar = [aoLado, abaixo].find((canto) => cabe(canto, lados))
  return lugar === undefined ? { tipo: 'perguntar', sai: contar(cidade) } : nasce(lugar, lados, false, casas)
}

/** O mapa sem a cidade: bairros, casas, muralhas com os portões e as ruas dela. Sala, ficha, objeto e Caminho comum ficam. */
export function semACidade(antes: MapData): MapData {
  const map = semAsCasasAbertas(antes, casasAbertas(antes))
  const { cidade, ...resto } = map
  if (cidade === undefined) return map
  const portoes = new Set((cidade.muralhas ?? []).flatMap((m) => m.portoes.map(([id]) => id)))
  const dosBairros = ruasDosBairros(cidade)
  return { ...resto, walls: map.walls.filter((w) => !portoes.has(w.id)), floor: map.floor.filter((p) => p.rua !== true && !dosBairros.has(p.id)) }
}

/** A grama vai até a borda do mapa: do tamanho da cidade, ela contaria esse tamanho a quem visse um pedaço. */
function comAGrama(map: MapData, [x0, y0, x1, y1]: Caixa): MapData {
  const { grid } = map
  const shape = { kind: 'rect', cx: ((x0 + x1) / 2) * grid, cy: ((y0 + y1) / 2) * grid, w: (x1 - x0) * grid, h: (y1 - y0) * grid } as const // as const: o tipo da forma
  const peca: FloorPiece = comTerreno({ id: ID_DA_GRAMA, shape, op: 'add', modifiers: {} }, { material: MATERIAL_DA_GRAMA, larguraEmCasas: 1, borda: 0, contaComoChao: !foraDoChaoLivre(map) })
  return { ...map, floor: [peca, ...map.floor.filter((p) => p.id !== ID_DA_GRAMA)] }
}

/** O mapa em que a obra começa. */
export function terrenoDaObra(map: MapData, { largura, altura, troca, grama }: Extract<LugarDaCidade, { tipo: 'nasce' }>): MapData {
  const limpo = troca ? semACidade(map) : map
  return comAGrama({ ...limpo, width: largura, height: altura }, grama)
}
