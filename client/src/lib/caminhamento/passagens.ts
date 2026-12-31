/**
 * CAMINHO POR CIMA DA PONTE (30/12/2026). A rede do motor é plana: num ponto da ponte do relevo só cabe um andar, então as paredes dela
 * ficam fechadas para quem está embaixo. Aqui a ponte vira um salto entre dois pedaços da rede: do vale sobe-se a escada até a ponta
 * dela, atravessa-se, e o resto segue pela rede de sempre. Puro: não conhece o mapa, só recebe as duas pontas em px.
 */
import type { Point } from '../../pixi/world'
import type { Wall } from '../../types/map'
import { tracoLivre } from './busca'
import { DIRECOES, type Malha, paredesProntas } from './malha'
import { passaFolgado } from './marcos'

/** Uma ponte que liga dois chãos, atravessada em linha reta de uma ponta à outra. */
export interface PassagemNoCaminho {
  readonly id: string
  readonly a: Point
  readonly b: Point
}

/** Um pedaço do caminho entre dois pontos, pela rede. */
export interface Perna<T> {
  readonly custo: number
  readonly trecho: T
}

export interface PernaDaRota<T> {
  readonly trecho: T
  /** A ponte no fim desta perna: por onde entra e onde sai. `null` = a perna acaba no destino. */
  readonly atravessa: { readonly entra: Point; readonly sai: Point } | null
}

export interface Rota<T> {
  readonly custo: number
  readonly pernas: readonly PernaDaRota<T>[]
}

/** Quantas pernas uma rota experimenta: na tela da jogadora cada uma é uma busca de caminho. */
const TETO_DE_PERNAS = 24
/** Mais perto que isto da ponta (px), já está nela. */
const NA_PONTA = 1

export const distancia = (p: Point, q: Point): number => Math.hypot(q.x - p.x, q.y - p.y)

interface Parada<T> {
  readonly onde: Point
  readonly custo: number
  readonly pernas: readonly PernaDaRota<T>[]
  readonly usadas: ReadonlySet<string>
}

const saidasDe = <T>({ onde, usadas }: Parada<T>, passagens: readonly PassagemNoCaminho[], para: Point): { readonly id: string; readonly entra: Point; readonly sai: Point }[] =>
  passagens
    .filter(({ id }) => !usadas.has(id))
    .flatMap(({ id, a, b }) => [{ id, entra: a, sai: b }, { id, entra: b, sai: a }])
    .sort((p, q) => distancia(onde, p.entra) + distancia(p.sai, para) - distancia(onde, q.entra) - distancia(q.sai, para))

/**
 * A rota mais curta de `de` a `para` que usa ao menos uma ponte, ou `null`. `perna` responde se dois pontos se ligam sem ponte, e por
 * onde. A que não passa por ponte nenhuma é de quem chama: ele já a tem.
 */
export function rotaPelasPassagens<T>(passagens: readonly PassagemNoCaminho[], de: Point, para: Point, perna: (de: Point, para: Point) => Perna<T> | null, teto = TETO_DE_PERNAS): Rota<T> | null {
  let melhor: Rota<T> | null = null
  let pernas = 0
  const fila: Parada<T>[] = [{ onde: de, custo: 0, pernas: [], usadas: new Set() }]
  const aoMenos = (p: Parada<T>): number => p.custo + distancia(p.onde, para)
  while (fila.length > 0) {
    fila.sort((p, q) => aoMenos(p) - aoMenos(q))
    const aqui = fila.shift()
    if (aqui === undefined || (melhor !== null && aoMenos(aqui) >= melhor.custo)) break
    if (aqui.pernas.length > 0) {
      const fim = perna(aqui.onde, para)
      pernas += 1
      if (fim !== null && (melhor === null || aqui.custo + fim.custo < melhor.custo)) melhor = { custo: aqui.custo + fim.custo, pernas: [...aqui.pernas, { trecho: fim.trecho, atravessa: null }] }
    }
    for (const { id, entra, sai } of saidasDe(aqui, passagens, para)) {
      if (pernas >= teto) return melhor
      pernas += 1
      const ate = perna(aqui.onde, entra)
      if (ate === null) continue
      fila.push({ onde: sai, custo: aqui.custo + ate.custo + distancia(entra, sai), pernas: [...aqui.pernas, { trecho: ate.trecho, atravessa: { entra, sai } }], usadas: new Set([...aqui.usadas, id]) })
    }
  }
  return melhor
}

// ---------------------------------------------------------------- os pedaços da rede

const pedacosPorMalha = new WeakMap<Malha, Int32Array>()

/** De que pedaço da rede é cada ponto: dois pontos do mesmo número se ligam andando (a porta destrancada passa, a trancada não). */
function pedacosDa(m: Malha): Int32Array {
  const prontos = pedacosPorMalha.get(m)
  if (prontos !== undefined) return prontos
  const pedaco = new Int32Array(m.nx * m.ny)
  const pilha: number[] = []
  let quantos = 0
  for (let comeco = 0; comeco < pedaco.length; comeco += 1) {
    if (pedaco[comeco] !== 0) continue
    quantos += 1
    pedaco[comeco] = quantos
    pilha.push(comeco)
    for (let no = pilha.pop(); no !== undefined; no = pilha.pop()) {
      const i = no % m.nx
      const j = (no - i) / m.nx
      for (let dir = 0; dir < DIRECOES.length; dir += 1) {
        const [dx, dy] = DIRECOES[dir]
        const [ni, nj] = [i + dx, j + dy]
        if (ni < 0 || nj < 0 || ni >= m.nx || nj >= m.ny) continue
        const outro = ni + nj * m.nx
        if (pedaco[outro] !== 0 || (m.tranca[no] & (1 << dir)) !== 0 || !passaFolgado(m, no, dir)) continue
        pedaco[outro] = quantos
        pilha.push(outro)
      }
    }
  }
  pedacosPorMalha.set(m, pedaco)
  return pedaco
}

/** Os pedaços a que um ponto se liga em linha reta: os pontos da rede em volta dele, sem parede no meio. */
function pedacosEmVolta(m: Malha, paredes: readonly Wall[], p: Point): number[] {
  const pedaco = pedacosDa(m)
  const [i, j] = [(p.x - m.x0) / m.grid, (p.y - m.y0) / m.grid]
  const achados: number[] = []
  for (const nj of new Set([Math.floor(j), Math.ceil(j)])) {
    for (const ni of new Set([Math.floor(i), Math.ceil(i)])) {
      if (ni < 0 || nj < 0 || ni >= m.nx || nj >= m.ny) continue
      if (tracoLivre(m, paredes, p, { x: m.x0 + ni * m.grid, y: m.y0 + nj * m.grid }, null)) achados.push(pedaco[ni + nj * m.nx])
    }
  }
  return achados
}

/** Dá para ir de um ao outro sem ponte? Na dúvida (a malha ainda em montagem, o ponto rente a uma parede) sim: quem responde é a busca. */
export function mesmoPedaco(m: Malha, paredes: readonly Wall[], de: Point, para: Point): boolean {
  if (!paredesProntas(m)) return true
  const [daqui, dali] = [pedacosEmVolta(m, paredes, de), pedacosEmVolta(m, paredes, para)]
  return daqui.length === 0 || dali.length === 0 || daqui.some((n) => dali.includes(n))
}

/** A primeira ponte do caminho de `de` a `para`; `null` = dá para ir sem ponte, ou nem com ela. */
export function primeiraPonte(m: Malha, paredes: readonly Wall[], passagens: readonly PassagemNoCaminho[], de: Point, para: Point): { readonly id: string; readonly entra: Point; readonly sai: Point } | null {
  if (passagens.length === 0 || mesmoPedaco(m, paredes, de, para)) return null
  const rota = rotaPelasPassagens<null>(passagens, de, para, (p, q) => (mesmoPedaco(m, paredes, p, q) ? { custo: distancia(p, q), trecho: null } : null))
  const ponte = rota?.pernas[0]?.atravessa
  if (ponte == null) return null
  const id = passagens.find(({ a, b }) => (a === ponte.entra && b === ponte.sai) || (b === ponte.entra && a === ponte.sai))?.id
  return id === undefined ? null : { id, ...ponte }
}

/**
 * Aonde quem anda sozinho vai agora, para um dia chegar a `para`: a ponta da próxima ponte, ou o próprio destino. Chegando à ponta ele
 * está na altura dela, as paredes dele se abrem em cima do piso, e a rede volta a ligar os dois lados. `rumo` é a parada de agora: ele
 * só troca de ponte depois de chegar nela, e não fica indo e voltando entre duas.
 */
export function proximaParada(m: Malha, paredes: readonly Wall[], passagens: readonly PassagemNoCaminho[], de: Point, para: Point, rumo?: Point): Point {
  if (passagens.length === 0 || mesmoPedaco(m, paredes, de, para)) return para
  const eDePonte = rumo !== undefined && passagens.some(({ a, b }) => distancia(a, rumo) < NA_PONTA || distancia(b, rumo) < NA_PONTA)
  if (eDePonte && distancia(de, rumo) >= NA_PONTA) return rumo
  const entra = primeiraPonte(m, paredes, passagens, de, para)?.entra
  return entra === undefined || distancia(de, entra) < NA_PONTA ? para : entra
}
