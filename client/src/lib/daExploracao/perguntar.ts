/**
 * As perguntas à memória: este ponto, esta forma, esta caixa já foi vista; e os trechos vistos, linha a linha. Saiu de
 * `lib/exploration.ts` em 01/01/2027.
 */
import type { RegionPoint } from '../../types/map'
import { isCellSet } from './casas'
import { isPointInMemoryRings } from './contornos'
import type { Exploration } from './formaDaMemoria'

/**
 * Ponto já visto: célula marcada (interior, teste de um bit) ou dentro de
 * algum contorno lembrado (a faixa que o bitset conservador perde na borda).
 * Fora do retângulo do mapa é sempre falso, mesmo que um anel passe por lá.
 */
export function isPointExplored(exp: Exploration, point: RegionPoint): boolean {
  if (!Number.isFinite(point.x) || !Number.isFinite(point.y)) return false
  const col = Math.floor(point.x / exp.cell)
  const row = Math.floor(point.y / exp.cell)
  if (col < 0 || row < 0 || col >= exp.cols || row >= exp.rows) return false
  return isCellSet(exp, col, row) || isPointInMemoryRings(exp, point)
}

/**
 * A caixa (borda incluída) pode ter algum ponto já visto? `false` é certeza: `isPointExplored` é falso em toda ela.
 * `true` é "pergunte ponto a ponto" (célula marcada na caixa, ou a caixa de algum contorno lembrado encosta nela).
 */
export function talvezExploradoNaCaixa(exp: Exploration, minX: number, minY: number, maxX: number, maxY: number): boolean {
  if (!(minX <= maxX && minY <= maxY)) return true
  if (exp.rings.some((r) => !(r.maxX < minX || r.minX > maxX || r.maxY < minY || r.minY > maxY))) return true
  const col0 = Math.max(0, Math.floor(minX / exp.cell))
  const col1 = Math.min(exp.cols - 1, Math.floor(maxX / exp.cell))
  const row1 = Math.min(exp.rows - 1, Math.floor(maxY / exp.cell))
  for (let row = Math.max(0, Math.floor(minY / exp.cell)); row <= row1; row += 1) {
    for (let col = col0; col <= col1; col += 1) if (isCellSet(exp, col, row)) return true
  }
  return false
}

/** Mesma regra de amostragem da visão: basta um ponto amostrado explorado. */
export function isShapeExplored(exp: Exploration, points: readonly RegionPoint[]): boolean {
  return points.some((p) => isPointExplored(exp, p))
}

/**
 * Alguma célula EXPLORADA com o centro DENTRO do polígono `ring` e aceita por
 * `counts`. É o explorado "por dentro" de uma forma grande (o cais pintado, a
 * área fechada por paredes), onde as amostras do contorno não chegam.
 *
 * Varredura por linha de células: os cruzamentos do polígono com a linha do
 * centro dão os trechos de dentro (par-ímpar, como `pointInRing`), e só as
 * células desses trechos são lidas. Custo: vértices x linhas da caixa, mais as
 * células de dentro; para na primeira que conta.
 */
export function exploredCellInside(exp: Exploration, ring: readonly RegionPoint[], counts: (p: RegionPoint) => boolean): boolean {
  if (ring.length < 3 || !ring.every((p) => Number.isFinite(p.x) && Number.isFinite(p.y))) return false
  let minY = Infinity
  let maxY = -Infinity
  for (const p of ring) {
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  const firstRow = Math.max(0, Math.floor(minY / exp.cell))
  const lastRow = Math.min(exp.rows - 1, Math.floor(maxY / exp.cell))
  const crossings: number[] = []
  for (let row = firstRow; row <= lastRow; row += 1) {
    const y = (row + 0.5) * exp.cell
    crossings.length = 0
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) {
      const a = ring[j]
      const b = ring[i]
      if (a.y > y !== b.y > y) crossings.push(a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y))
    }
    crossings.sort((m, n) => m - n)
    for (let k = 0; k + 1 < crossings.length; k += 2) {
      const firstCol = Math.max(0, Math.ceil(crossings[k] / exp.cell - 0.5))
      const lastCol = Math.min(exp.cols - 1, Math.floor(crossings[k + 1] / exp.cell - 0.5))
      for (let col = firstCol; col <= lastCol; col += 1) {
        if (isCellSet(exp, col, row) && counts({ x: (col + 0.5) * exp.cell, y })) return true
      }
    }
  }
  return false
}

/**
 * Chama `visit` para cada trecho contínuo de células exploradas de uma linha.
 * `colEnd` é exclusivo: o retângulo do trecho é
 * `x = colStart * cell`, `largura = (colEnd - colStart) * cell`.
 */
export function forEachExploredRun(exp: Exploration, visit: (row: number, colStart: number, colEnd: number) => void): void {
  for (let row = 0; row < exp.rows; row += 1) {
    let start = -1
    for (let col = 0; col < exp.cols; col += 1) {
      const set = isCellSet(exp, col, row)
      if (set && start < 0) start = col
      else if (!set && start >= 0) {
        visit(row, start, col)
        start = -1
      }
    }
    if (start >= 0) visit(row, start, exp.cols)
  }
}

/** Quantidade de células exploradas (para `data-explored-cells` e testes). */
export function countExploredCells(exp: Exploration): number {
  let total = 0
  forEachExploredRun(exp, (_row, colStart, colEnd) => {
    total += colEnd - colStart
  })
  return total
}
