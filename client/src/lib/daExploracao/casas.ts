/**
 * As casas da memória do jogador: criar, mudar de tamanho, acender, apagar e ler uma casa. Só este módulo e os de leitura em lote
 * sabem como elas são guardadas. Saiu de `lib/exploration.ts` em 01/01/2027.
 */
import type { MapData } from '../../types/map'
import { apararNaBorda } from './contornos'
import { byteLength, MAX_EXPLORED_CELLS, type Exploration } from './formaDaMemoria'

/** Célula mínima em px de mundo: abaixo disso o bitset cresce sem ganho visível. */
export const MIN_EXPLORED_CELL = 8
/** Uma célula por quarto de quadrado da grade: segue a borda da visão sem serrilhado grosseiro. */
const CELLS_PER_GRID = 4

export function createExploration(map: Pick<MapData, 'width' | 'height' | 'grid'>): Exploration {
  const grid = Number.isFinite(map.grid) && map.grid > 0 ? map.grid : 0
  let cell = Math.max(MIN_EXPLORED_CELL, grid / CELLS_PER_GRID)
  const width = Number.isFinite(map.width) && map.width > 0 ? map.width : 1
  const height = Number.isFinite(map.height) && map.height > 0 ? map.height : 1
  // Mapa enorme: engrossa a célula até caber no teto em vez de recusar o mapa.
  while (Math.ceil(width / cell) * Math.ceil(height / cell) > MAX_EXPLORED_CELLS) cell *= 2
  const cols = Math.ceil(width / cell)
  const rows = Math.ceil(height / cell)
  return { cell, cols, rows, bits: new Uint8Array(byteLength(cols, rows)), rings: [], ringVertices: 0 }
}

/**
 * A mesma memória numa planta de outro tamanho (o mestre aumentou ou diminuiu
 * o mapa): cada coisa fica no MESMO ponto do mundo, porque o mapa cresce a
 * partir do canto (0, 0). O que é novo nasce preto; o que saiu do mapa é
 * esquecido (se ele crescer de novo, pode haver outra planta lá).
 *
 * Célula nova só vira explorada quando TODAS as células antigas que ela cobre
 * estavam exploradas — a mesma regra conservadora de `markRings` quando o mapa
 * enorme engrossa a célula. Com a mesma célula, é cópia bit a bit.
 * Contorno lembrado que não cabe inteiro na planta nova sai; o que cabe fica.
 * Não mexe em `exp`: devolve uma memória nova.
 */
export function resizeExploration(exp: Exploration, map: Pick<MapData, 'width' | 'height' | 'grid'>): Exploration {
  const next = createExploration(map)
  const oldCell = exp.cell
  for (let row = 0; row < next.rows; row += 1) {
    const y0 = row * next.cell
    const firstOldRow = Math.floor(y0 / oldCell)
    const lastOldRow = Math.ceil((y0 + next.cell) / oldCell) - 1
    if (lastOldRow >= exp.rows) break
    for (let col = 0; col < next.cols; col += 1) {
      const x0 = col * next.cell
      const firstOldCol = Math.floor(x0 / oldCell)
      const lastOldCol = Math.ceil((x0 + next.cell) / oldCell) - 1
      if (lastOldCol >= exp.cols) break
      if (allCellsSet(exp, firstOldCol, lastOldCol, firstOldRow, lastOldRow)) setRun(next, row, col, col + 1)
    }
  }
  const width = next.cols * next.cell
  const height = next.rows * next.cell
  next.rings = exp.rings
  apararNaBorda(next, width, height)
  return next
}

function allCellsSet(exp: Exploration, colStart: number, colEnd: number, rowStart: number, rowEnd: number): boolean {
  for (let row = rowStart; row <= rowEnd; row += 1) {
    for (let col = colStart; col <= colEnd; col += 1) {
      if (!isCellSet(exp, col, row)) return false
    }
  }
  return true
}

export function setRun(exp: Exploration, row: number, colStart: number, colEnd: number): void {
  const base = row * exp.cols
  for (let col = colStart; col < colEnd; col += 1) {
    const index = base + col
    exp.bits[index >> 3] |= 1 << (index & 7)
  }
}

export function clearCell(exp: Exploration, col: number, row: number): void {
  const index = row * exp.cols + col
  exp.bits[index >> 3] &= ~(1 << (index & 7))
}

export function isCellSet(exp: Exploration, col: number, row: number): boolean {
  const index = row * exp.cols + col
  return ((exp.bits[index >> 3] ?? 0) & (1 << (index & 7))) !== 0
}
