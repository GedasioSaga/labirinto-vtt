import type { RegionPoint } from '../types/map'
import { cacheDoRecorte } from './cacheDoRecorte'
import { pointInRing } from './floorContour'
import { NESTING_TOLERANCE, pertoDoSegmento, pointInPolygonInclusive, pointOnPolygonBorder } from './roomNesting'

/**
 * FAIXAS DO POLÍGONO (0.6.39): as três perguntas do recorte do jogador sobre
 * um ponto e um polígono (dentro, dentro ou na borda, na borda), com a MESMA
 * resposta de `pointInRing`, `pointInPolygonInclusive` e
 * `pointOnPolygonBorder`, sem reler o polígono inteiro a cada ponto.
 *
 * As arestas ficam guardadas por faixa de altura. A aresta longe da altura do
 * ponto não cruza a linha dele nem encosta nele, então só as da faixa dele são
 * lidas, com a conta de sempre. Medido em 13/12/2026 (mapa de 1.321 paredes, 4
 * jogadores): o anel de visão tem ~3 mil vértices, o desenho pintado centenas,
 * e reler um pelo outro era um terço do tempo do mestre arrastando uma ficha.
 *
 * QUANDO VENCE: a faixa é guardada pela própria lista de pontos (WeakMap). A
 * lista do mapa é imutável: sala ou desenho editado é lista nova e monta faixa
 * nova; o anel de visão é lista nova a cada recorte. Quem muda uma lista de
 * pontos no lugar NÃO pode perguntar por aqui: use as contas de origem.
 *
 * QUANTO OCUPA: até `ENTRADAS_POR_PONTO + 2` inteiros de 4 bytes por vértice,
 * mais um por faixa; some com a lista de pontos.
 */

/** Com menos vértices que isto, reler o polígono custa o mesmo que achar a faixa. */
const PONTOS_MIN = 24
const FAIXAS_MIN = 4
const FAIXAS_MAX = 2048
/** Aresta alta entra em muitas faixas: a altura da faixa cresce até caber nesta média de entradas por vértice. */
const ENTRADAS_POR_PONTO = 8
/** Maior folga de borda que as faixas atendem, em px de mundo; acima dela, a conta de origem. */
const TOLERANCIA_MAX = 2
/** Quanto a aresta passa da altura dela nas faixas: a folga de borda e o erro de arredondamento cabem aqui. */
const FOLGA = TOLERANCIA_MAX + 0.5
/** Coordenada além disto (ou não finita) tem arredondamento maior que a sobra da `FOLGA`: a conta de origem. */
const COORDENADA_MAX = 1e9

interface Faixas {
  /** A altura onde a primeira faixa começa e a última termina. */
  base: number
  topo: number
  faixasPorPx: number
  quantas: number
  /** A faixa k guarda `arestas[inicio[k]]` até `arestas[inicio[k + 1]]`, sem a última. */
  inicio: Int32Array
  /** A aresta i vai do vértice anterior ao vértice i. */
  arestas: Int32Array
}

function faixaDaAltura(f: Pick<Faixas, 'base' | 'faixasPorPx' | 'quantas'>, y: number): number {
  return Math.min(f.quantas - 1, Math.max(0, Math.floor((y - f.base) * f.faixasPorPx)))
}

function montarFaixas(pontos: readonly RegionPoint[]): Faixas | null {
  const n = pontos.length
  let minY = Infinity
  let maxY = -Infinity
  let alturaSomada = 0
  let anterior = pontos[n - 1].y
  for (const { x, y } of pontos) {
    if (!(Math.abs(x) <= COORDENADA_MAX && Math.abs(y) <= COORDENADA_MAX)) return null
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
    alturaSomada += Math.abs(y - anterior)
    anterior = y
  }
  const vao = maxY - minY + 2 * FOLGA
  const cabem = Math.floor((vao * ENTRADAS_POR_PONTO * n) / (alturaSomada + 2 * FOLGA * n))
  const quantas = Math.min(FAIXAS_MAX, n >> 1, cabem)
  if (quantas < FAIXAS_MIN) return null
  const medida = { base: minY - FOLGA, topo: maxY + FOLGA, faixasPorPx: quantas / vao, quantas }
  // Duas passadas: conta as arestas de cada faixa, e depois as põe no lugar.
  const primeira = new Int32Array(n)
  const ultima = new Int32Array(n)
  const inicio = new Int32Array(quantas + 2)
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const a = pontos[j].y
    const b = pontos[i].y
    primeira[i] = faixaDaAltura(medida, Math.min(a, b) - FOLGA)
    ultima[i] = faixaDaAltura(medida, Math.max(a, b) + FOLGA)
    for (let k = primeira[i]; k <= ultima[i]; k += 1) inicio[k + 2] += 1
  }
  for (let k = 2; k < quantas + 2; k += 1) inicio[k] += inicio[k - 1]
  const arestas = new Int32Array(inicio[quantas + 1])
  for (let i = 0; i < n; i += 1) {
    for (let k = primeira[i]; k <= ultima[i]; k += 1) {
      arestas[inicio[k + 1]] = i
      inicio[k + 1] += 1
    }
  }
  return { ...medida, inicio, arestas }
}

/** `null` guardado = este polígono fica na conta de origem. */
const guardadas = new WeakMap<readonly RegionPoint[], Faixas | null>()

function faixasDe(pontos: readonly RegionPoint[]): Faixas | null {
  // Sem o cache (teste de igualdade), a conta de origem.
  if (pontos.length < PONTOS_MIN || !cacheDoRecorte.ligado) return null
  const ja = guardadas.get(pontos)
  if (ja !== undefined) return ja
  const novas = montarFaixas(pontos)
  guardadas.set(pontos, novas)
  return novas
}

/** O ponto está na altura do polígono (com a folga)? Fora dela nenhuma aresta o cruza nem encosta nele. */
const naAltura = (f: Faixas, y: number): boolean => y >= f.base && y <= f.topo

/** A mesma resposta de `pointInRing`. */
export function dentroDoAnel(ponto: RegionPoint, anel: readonly RegionPoint[]): boolean {
  const f = faixasDe(anel)
  if (f === null) return pointInRing(ponto, anel)
  const { x, y } = ponto
  if (!naAltura(f, y)) return false
  const k = faixaDaAltura(f, y)
  let dentro = false
  for (let e = f.inicio[k]; e < f.inicio[k + 1]; e += 1) {
    const i = f.arestas[e]
    const a = anel[i === 0 ? anel.length - 1 : i - 1]
    const b = anel[i]
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/** A mesma resposta de `pointOnPolygonBorder`. */
export function naBordaDoPoligono(ponto: RegionPoint, poligono: readonly RegionPoint[], tolerancia = NESTING_TOLERANCE): boolean {
  const f = tolerancia <= TOLERANCIA_MAX ? faixasDe(poligono) : null
  if (f === null) return pointOnPolygonBorder(ponto, poligono, tolerancia)
  if (!naAltura(f, ponto.y)) return false
  const k = faixaDaAltura(f, ponto.y)
  for (let e = f.inicio[k]; e < f.inicio[k + 1]; e += 1) {
    const i = f.arestas[e]
    if (pertoDoSegmento(ponto, poligono[i === 0 ? poligono.length - 1 : i - 1], poligono[i], tolerancia)) return true
  }
  return false
}

/**
 * A mesma resposta de `pointInPolygonInclusive`. A conta do cruzamento parte
 * do vértice `i`, e não do anterior como em `dentroDoAnel`: é a ordem da
 * função de origem, e o arredondamento depende dela.
 */
export function dentroOuNaBorda(ponto: RegionPoint, poligono: readonly RegionPoint[], tolerancia = NESTING_TOLERANCE): boolean {
  const f = tolerancia <= TOLERANCIA_MAX ? faixasDe(poligono) : null
  if (f === null) return pointInPolygonInclusive(ponto, poligono, tolerancia)
  const { x, y } = ponto
  if (!naAltura(f, y)) return false
  const k = faixaDaAltura(f, y)
  let dentro = false
  for (let e = f.inicio[k]; e < f.inicio[k + 1]; e += 1) {
    const i = f.arestas[e]
    const a = poligono[i]
    const b = poligono[i === 0 ? poligono.length - 1 : i - 1]
    if (pertoDoSegmento(ponto, b, a, tolerancia)) return true
    if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) dentro = !dentro
  }
  return dentro
}

/** Põe em `xs`, na ordem das arestas, onde o anel cruza a linha de altura `y` (a conta de `insideSpans`, `lib/exploration.ts`). */
export function cruzamentosNaLinha(anel: readonly RegionPoint[], y: number, xs: number[]): void {
  const n = anel.length
  const cruzar = (i: number): void => {
    const a = anel[i === 0 ? n - 1 : i - 1]
    const b = anel[i]
    if (a.y > y !== b.y > y) xs.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
  }
  const f = faixasDe(anel)
  if (f === null) {
    for (let i = 0; i < n; i += 1) cruzar(i)
    return
  }
  if (!naAltura(f, y)) return
  const k = faixaDaAltura(f, y)
  for (let e = f.inicio[k]; e < f.inicio[k + 1]; e += 1) cruzar(f.arestas[e])
}
