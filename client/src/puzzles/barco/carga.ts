/**
 * O QUE A MÃO LEVA NO ESTALEIRO (25/12/2026), puro: a carga do porão, a lanterna e a figura de proa chegam penduradas no gancho
 * da talha, e a mão as leva até o lugar; o remo corre no próprio eixo; a vela maior sobe com a mão que puxa a adriça. Aqui
 * estão as partes de cada camada, onde cada uma espera, e o quanto ela acompanha a mão agora.
 */
import type { DesenhoDoBarco, ObraDoBarco } from '../tipos'
import type { Ponto } from './gesto'
import { MEDIDAS_DOS_BARCOS, type CantoETamanho } from './medidas'

/** A ponta do gancho no desenho do fundo, e a folga da alça até o alto da peça. */
export const GANCHO: Ponto = { x: 182, y: 300 }
const ALCA = 24

/** Quantas vezes a mão puxa a adriça até a vela maior chegar ao alto. */
export const PUXADAS_DA_VELA = 3

export interface ParteDaCarga {
  /** O recorte dela dentro da camada; ausente = a camada inteira. */
  janela?: string
  /** O meio dela, já no lugar. */
  casa: Ponto
  /** O quanto ela fica fora do lugar enquanto espera a mão. */
  espera: { dx: number; dy: number }
  /** A largura da peça, para a alça que a prende no gancho; ausente = não vem do gancho. */
  pendurada?: { largura: number; topo: number }
  /** Só anda no eixo da espera até o lugar (o remo na forqueta). */
  trilho?: true
}

const meio = ([x, y, largura, altura]: CantoETamanho): Ponto => ({ x: x + largura / 2, y: y + altura / 2 })

function doGancho(casa: Ponto, largura: number, altura: number, janela?: string): ParteDaCarga {
  const topo = GANCHO.y + ALCA
  return { casa, espera: { dx: GANCHO.x - casa.x, dy: topo + altura / 2 - casa.y }, pendurada: { largura, topo }, ...(janela === undefined ? {} : { janela }) }
}

const porCento = (valor: number): string => `${(valor * 100).toFixed(2)}%`

/** O caixote, o baú e o barril: onde um acaba e o outro começa na camada, e a altura de cada um. */
const CARGA_DO_PORAO: Readonly<Record<DesenhoDoBarco, { cortes: readonly [number, number, number, number]; alturas: readonly [number, number, number] }>> = {
  bote: { cortes: [0, 0.34, 0.59, 1], alturas: [48, 41, 57] },
  pesca: { cortes: [0, 0.348, 0.655, 1], alturas: [63, 53, 75] },
  navio: { cortes: [0, 0.4, 0.66, 1], alturas: [62, 53, 75] },
}

/** Os cabos dos remos no meio da altura da camada, e o quanto o cabo cai para a esquerda de alto a baixo. */
const REMOS: Readonly<Record<DesenhoDoBarco, { cabos: readonly number[]; cai: number }>> = {
  bote: { cabos: [0.1625, 0.39, 0.617, 0.835], cai: 0.347 },
  pesca: { cabos: [0.1475, 0.3875, 0.6245, 0.8545], cai: 0.311 },
  navio: { cabos: [0.132, 0.321, 0.51, 0.693, 0.868], cai: 0.284 },
}
/** São quatro idas em todo barco: no navio, a última leva os dois remos que faltam. */
export const IDAS_DOS_REMOS = 4
/** Onde a mão pega o remo (a altura na camada), e o quanto ele espera recolhido. */
const PEGA_DO_REMO = 0.2
const RECOLHIDO = 0.55
/** A divisa entre dois remos fica mais perto do da direita: a pá abre para esse lado. */
const DIVISA = 0.42

function remosDo(barco: DesenhoDoBarco): ParteDaCarga[] {
  const [x, y, largura, altura] = MEDIDAS_DOS_BARCOS[barco].camadas.remos
  const { cabos, cai } = REMOS[barco]
  const divisa = (i: number): number => (i <= 0 ? -0.3 : i >= IDAS_DOS_REMOS ? 1.4 : cabos[i] - DIVISA * (cabos[i] - cabos[i - 1]))
  return Array.from({ length: IDAS_DOS_REMOS }, (_, i): ParteDaCarga => {
    const [de, ate] = [divisa(i), divisa(i + 1)]
    const alto = cai / 2
    return {
      janela: `polygon(${porCento(de + alto)} 0%, ${porCento(ate + alto)} 0%, ${porCento(ate - alto)} 100%, ${porCento(de - alto)} 100%)`,
      casa: { x: x + largura * (cabos[i] + cai * (0.5 - PEGA_DO_REMO)), y: y + altura * PEGA_DO_REMO },
      espera: { dx: largura * cai * RECOLHIDO, dy: -altura * RECOLHIDO },
      trilho: true,
    }
  })
}

/** As partes que a mão leva, na ordem; vazio = nesta obra a mão não leva nada. */
export function partesDaCarga(barco: DesenhoDoBarco, obra: ObraDoBarco): ParteDaCarga[] {
  const { camadas } = MEDIDAS_DOS_BARCOS[barco]
  if (obra === 'remos') return remosDo(barco)
  if (obra === 'lanterna' || obra === 'figura') return [doGancho(meio(camadas[obra]), camadas[obra][2], camadas[obra][3])]
  if (obra !== 'porao') return []
  const [x, y, largura, altura] = camadas.porao
  const { cortes, alturas } = CARGA_DO_PORAO[barco]
  return alturas.map((alta, i) => {
    const [de, ate] = [cortes[i], cortes[i + 1]]
    return doGancho({ x: x + (largura * (de + ate)) / 2, y: y + altura - alta / 2 }, largura * (ate - de), alta, `inset(-4% ${porCento(1 - ate)} -4% ${porCento(de)})`)
  })
}

/** Uma parte só: pega e pousa nos dois primeiros passos; o resto do gesto (o pavio, os pregos) é com ela já no lugar. */
const umaSo = (obra: ObraDoBarco): boolean => obra === 'lanterna' || obra === 'figura'

/** Quantas partes já estão no lugar com tantos passos dados. */
export const partesPostas = (obra: ObraDoBarco, passos: number): number => (umaSo(obra) ? Math.min(1, Math.floor(passos / 2)) : Math.floor(passos / 2))

/** Este ponto é o de pegar a peça? Ali o anel fica em volta dela, e não por cima. */
export const ehPegar = (obra: ObraDoBarco, i: number): boolean => (umaSo(obra) ? i === 0 : (obra === 'porao' || obra === 'remos') && i % 2 === 0)

/** O quanto da vela maior está içado: cada puxada conta quando a mão chega embaixo. */
export const velaIcada = (passos: number): number => Math.min(1, Math.floor(passos / 2) / PUXADAS_DA_VELA)

/** O recorte de uma camada que nasce de um lado, de 0 a 1. */
export function nascendo(de: 'baixo' | 'esquerda', quanto: number): string {
  const falta = `${((1 - quanto) * 100).toFixed(2)}%`
  return de === 'baixo' ? `inset(${falta} -2% -2% -2%)` : `inset(-2% ${falta} -2% -2%)`
}

const LARGURA_DO_QUADRO = 1600
export const andando = (dx: number, dy: number, giro = 0): string => `translate(${((dx / LARGURA_DO_QUADRO) * 100).toFixed(3)}cqw, ${((dy / LARGURA_DO_QUADRO) * 100).toFixed(3)}cqw) rotate(${giro}deg)`

/** O pedaço do caminho (0 a 1) em que a mão está, entre onde pegou e onde larga. */
function noCaminho(de: Ponto, para: Ponto, mao: Ponto): number {
  const [dx, dy] = [para.x - de.x, para.y - de.y]
  return Math.min(1, Math.max(0, ((mao.x - de.x) * dx + (mao.y - de.y) * dy) / Math.max(1, dx * dx + dy * dy)))
}

export type NaMao = { parte: number; transform: string } | { parte: null; clipPath: string }

/**
 * O que acompanha a mão agora, enquanto ela está entre pegar e largar; `null` = nada. `pegou` é onde a mão estava quando
 * pegou: a peça não pula para o meio do dedo.
 */
export function naMaoAgora(barco: DesenhoDoBarco, obra: ObraDoBarco, passos: number, pegou: Ponto, mao: Ponto, pontos: readonly Ponto[]): NaMao | null {
  if (passos % 2 === 0) return null
  if (obra === 'velaMaior') return passos >= PUXADAS_DA_VELA * 2 ? null : { parte: null, clipPath: nascendo('baixo', velaIcada(passos) + noCaminho(pontos[passos - 1], pontos[passos], mao) / PUXADAS_DA_VELA) }
  if (umaSo(obra) && passos !== 1) return null
  const i = partesPostas(obra, passos)
  const parte = partesDaCarga(barco, obra)[i]
  if (parte === undefined) return null
  const { dx, dy } = parte.espera
  if (parte.trilho === true) {
    const falta = 1 - noCaminho({ x: parte.casa.x + dx, y: parte.casa.y + dy }, parte.casa, mao)
    return { parte: i, transform: andando(dx * falta, dy * falta) }
  }
  return { parte: i, transform: andando(dx + mao.x - pegou.x, dy + mao.y - pegou.y) }
}
