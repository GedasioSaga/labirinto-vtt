/**
 * As contas de polígono da memória do jogador: os trechos de um anel numa linha de células, o anel que toca um retângulo e as
 * áreas proibidas com a caixa pronta. Não sabe onde a memória é guardada. Saiu de `lib/exploration.ts` em 01/01/2027.
 */
import type { RegionPoint } from '../../types/map'
import { cruzamentosNaLinha } from '../faixasDoPoligono'
import { pointInRing } from '../floorContour'
import { boxOf, LADO_DO_BLOCO, type Exploration } from './formaDaMemoria'

/**
 * Recuo das linhas de amostra da borda de cima e de baixo da célula, em fração
 * da célula. Sem ele, anel alinhado à borda da célula (regra semiaberta do
 * cruzamento) nunca marcaria a última linha; é pequeno demais para uma parede
 * caber entre a borda e a amostra.
 */
const ROW_EDGE_INSET = 1e-6

/** Trechos `[l, r]` da linha horizontal `y` dentro do anel (regra par-ímpar, igual a `pointInRing`). */
function insideSpans(ring: readonly RegionPoint[], y: number, xs: number[]): number[] {
  xs.length = 0
  cruzamentosNaLinha(ring, y, xs)
  xs.sort((u, v) => u - v)
  if (xs.length % 2 === 1) xs.length -= 1
  return xs
}

/** Interseção de duas listas ordenadas de trechos `[l0, r0, l1, r1, ...]`. */
function intersectSpans(a: readonly number[], b: readonly number[]): number[] {
  const out: number[] = []
  let i = 0
  let j = 0
  while (i + 1 < a.length && j + 1 < b.length) {
    const l = Math.max(a[i], b[j])
    const r = Math.min(a[i + 1], b[j + 1])
    if (r > l) out.push(l, r)
    if (a[i + 1] < b[j + 1]) i += 2
    else j += 2
  }
  return out
}

/** Um lado do recorte de Liang–Barsky; devolve `null` quando o segmento sai inteiro. */
function clipSide(p: number, q: number, range: [number, number]): [number, number] | null {
  if (p === 0) return q < 0 ? null : range
  const r = q / p
  if (p < 0) {
    if (r > range[1]) return null
    return r > range[0] ? [r, range[1]] : range
  }
  if (r < range[0]) return null
  return r < range[1] ? [range[0], r] : range
}

/** Segmento `a→b` cruza ou encosta no retângulo FECHADO. */
function segmentTouchesRect(a: RegionPoint, b: RegionPoint, minX: number, minY: number, maxX: number, maxY: number): boolean {
  const dx = b.x - a.x
  const dy = b.y - a.y
  let range: [number, number] | null = [0, 1]
  range = clipSide(-dx, a.x - minX, range)
  if (range) range = clipSide(dx, maxX - a.x, range)
  if (range) range = clipSide(-dy, a.y - minY, range)
  if (range) range = clipSide(dy, maxY - a.y, range)
  return range !== null
}

/**
 * Polígono toca o retângulo: alguma aresta cruza/encosta nele, ou o retângulo
 * está inteiro dentro (o centro basta, já que nenhuma aresta o cruza).
 */
export function ringTouchesRect(ring: RegionPoint[], minX: number, minY: number, maxX: number, maxY: number): boolean {
  if (ring.length < 3) return false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
    if (segmentTouchesRect(ring[j], ring[i], minX, minY, maxX, maxY)) return true
  }
  return pointInRing({ x: (minX + maxX) / 2, y: (minY + maxY) / 2 }, ring)
}

export interface ZoneBox {
  ring: RegionPoint[]
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export function zoneBoxes(zones: readonly RegionPoint[][]): ZoneBox[] {
  return zones.flatMap((ring) => {
    if (ring.length < 3) return []
    const box = boxOf(ring)
    return box === null ? [] : [{ ring, ...box }]
  })
}

/** Zonas cuja caixa alcança a faixa da linha `row`: as únicas que podem tocar células dela. */
export function zonesOnRow(exp: Exploration, row: number, zones: readonly ZoneBox[]): ZoneBox[] {
  const y0 = row * exp.cell
  const y1 = y0 + exp.cell
  return zones.filter((z) => z.maxY >= y0 && z.minY <= y1)
}

/** As zonas cuja caixa alcança o bloco: as únicas que podem tocar alguma casa dele. */
export function zonasDoBloco(exp: Pick<Exploration, 'cell'>, bx: number, by: number, zones: readonly ZoneBox[]): ZoneBox[] {
  const lado = LADO_DO_BLOCO * exp.cell
  const [x0, y0] = [bx * lado, by * lado]
  return zones.filter((z) => z.maxX >= x0 && z.minX <= x0 + lado && z.maxY >= y0 && z.minY <= y0 + lado)
}

/** Os trechos de células INTEIRAS dentro do anel (a regra de `markRings`), linha a linha; `colEnd` exclusivo. */
export function porTrechoInteiro({ cell, cols, rows }: Exploration, ring: readonly RegionPoint[], trecho: (row: number, colStart: number, colEnd: number) => void): void {
  const top: number[] = []
  const mid: number[] = []
  const bottom: number[] = []
  const inset = cell * ROW_EDGE_INSET
  let minY = Infinity
  let maxY = -Infinity
  for (const p of ring) {
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  if (!Number.isFinite(minY) || !Number.isFinite(maxY)) return
  const rowStart = Math.max(0, Math.floor(minY / cell))
  const rowEnd = Math.min(rows - 1, Math.floor(maxY / cell))
  for (let row = rowStart; row <= rowEnd; row += 1) {
    const y0 = row * cell
    const spans = intersectSpans(
      intersectSpans(insideSpans(ring, y0 + inset, top), insideSpans(ring, y0 + cell / 2, mid)),
      insideSpans(ring, y0 + cell - inset, bottom),
    )
    for (let k = 0; k + 1 < spans.length; k += 2) {
      // Célula [col * cell, (col + 1) * cell] contida em [spans[k], spans[k+1]].
      const colStart = Math.max(0, Math.ceil(spans[k] / cell))
      const colEnd = Math.min(cols, Math.floor(spans[k + 1] / cell))
      if (colEnd > colStart) trecho(row, colStart, colEnd)
    }
  }
}

/** A célula `(col, row)` toca alguma das áreas (caixa primeiro, anel depois). */
export function cellTouchesZones(exp: Exploration, col: number, row: number, zones: readonly ZoneBox[]): boolean {
  const x0 = col * exp.cell
  const y0 = row * exp.cell
  const x1 = x0 + exp.cell
  const y1 = y0 + exp.cell
  return zones.some((z) => z.maxX >= x0 && z.minX <= x1 && z.maxY >= y0 && z.minY <= y1 && ringTouchesRect(z.ring, x0, y0, x1, y1))
}
