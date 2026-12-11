import type { RegionPoint } from '../../types/map'

/**
 * A forma da memória do jogador: os tipos (`Exploration`, `MemoryRing`,
 * `ExploredWire`), os tetos que valem para o bitset e para o fio, e as contas
 * de tamanho e de caixa que os dois lados usam. Saiu de `lib/exploration.ts`
 * na Fase 3 do plano; quem é de fora continua importando de lá.
 */

/** Teto de células: 1.000.000 bits = 125 KB antes do base64, por mensagem. */
export const MAX_EXPLORED_CELLS = 1_000_000
/** Passo da quantização do contorno lembrado, em px de mundo: é a unidade do inteiro que vai no fio. */
export const MEMORY_QUANTUM = 0.5
/**
 * Teto de vértices guardados em `rings`, somando todos os anéis: ~16 KB antes
 * do base64. Cheio, anel novo não entra e só o bitset conservador cresce —
 * a borda volta a ser a da célula naquele pedaço, em vez de o fio inchar sem
 * limite numa sessão longa.
 */
export const MAX_MEMORY_VERTICES = 4000

export interface ExploredWire {
  cell: number
  cols: number
  rows: number
  bits: string
  /** Contornos lembrados que cabem no Int16, em base64 (ver `encodeRings`). Ausente = fio antigo, só bitset. */
  rings: string
  /**
   * Contornos lembrados além de 16.383 px (mapa muito grande), em base64 (ver
   * `encodeFarRings`). Ausente = nenhum anel longe — é o fio de sempre, byte a
   * byte, para todo mapa até 16.383 px.
   */
  ringsFar?: string
}

/** Contorno lembrado com a caixa envolvente pronta: o teste de ponto descarta a maioria sem varrer os vértices. */
export interface MemoryRing {
  points: RegionPoint[]
  minX: number
  minY: number
  maxX: number
  maxY: number
}

export interface Exploration {
  cell: number
  cols: number
  rows: number
  bits: Uint8Array
  /** Contornos dos anéis de visão já vistos; a borda da memória sai daqui. */
  rings: MemoryRing[]
  /** Soma dos vértices de `rings`: o teto é conferido sem recontar a cada anel. */
  ringVertices: number
}

export function byteLength(cols: number, rows: number): number {
  return Math.ceil((cols * rows) / 8)
}

/** Caixa envolvente, ou `null` se algum ponto não for finito. */
export function boxOf(points: readonly RegionPoint[]): { minX: number; minY: number; maxX: number; maxY: number } | null {
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const p of points) {
    if (p.x < minX) minX = p.x
    if (p.x > maxX) maxX = p.x
    if (p.y < minY) minY = p.y
    if (p.y > maxY) maxY = p.y
  }
  if (!Number.isFinite(minX) || !Number.isFinite(minY) || !Number.isFinite(maxX) || !Number.isFinite(maxY)) return null
  return { minX, minY, maxX, maxY }
}
