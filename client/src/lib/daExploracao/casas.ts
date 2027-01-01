/**
 * As casas da memória do jogador: criar, acender, apagar e ler uma casa. Só este módulo escreve nelas, e nunca no lugar: a caneta
 * copia o bloco na primeira casa que muda de verdade. Mudar de grade está em `mudarDeGrade.ts`.
 */
import type { MapData } from '../../types/map'
import { BYTES_DA_LINHA, BYTES_DO_BLOCO, chaveDoBloco, LADO_DO_BLOCO, MAX_CASAS_NO_LADO, SEM_CASAS, type Casas, type Exploration } from './formaDaMemoria'

/** Casa mínima em px de mundo: abaixo disso a memória cresce sem ganho visível. */
export const MIN_EXPLORED_CELL = 8
/** Uma casa por quarto de quadrado da grade: segue a borda da visão sem serrilhado grosseiro. */
const CELLS_PER_GRID = 4

/** O bloco todo visto, um só para todas as memórias: a planta revelada não pesa. */
const BLOCO_CHEIO = new Uint8Array(BYTES_DO_BLOCO).fill(0xff)

export function createExploration(map: Pick<MapData, 'width' | 'height' | 'grid'>): Exploration {
  const grid = Number.isFinite(map.grid) && map.grid > 0 ? map.grid : 0
  let cell = Math.max(MIN_EXPLORED_CELL, grid / CELLS_PER_GRID)
  const width = Number.isFinite(map.width) && map.width > 0 ? map.width : 1
  const height = Number.isFinite(map.height) && map.height > 0 ? map.height : 1
  // Lado absurdo: engrossa a casa até o fio conseguir ler, em vez de recusar o mapa.
  while (Math.max(width, height) / cell > MAX_CASAS_NO_LADO) cell *= 2
  return { cell, cols: Math.ceil(width / cell), rows: Math.ceil(height / cell), blocos: SEM_CASAS, rings: [], ringVertices: 0 }
}

/** Os bits do byte `b` que caem nas colunas `[de, ate)` da linha; `de` e `ate` contados dentro do bloco. */
export function bitsNoTrecho(b: number, de: number, ate: number): number {
  const primeiro = b === de >> 3 ? 0xff << (de & 7) : 0xff
  const ultimo = b === (ate - 1) >> 3 ? 0xff >> (7 - ((ate - 1) & 7)) : 0xff
  return primeiro & ultimo & 0xff
}

export function temCasa(casas: Casas, col: number, row: number): boolean {
  const bloco = casas.get(chaveDoBloco(col >> 6, row >> 6))
  return bloco !== undefined && (bloco[(row & 63) * BYTES_DA_LINHA + ((col & 63) >> 3)] & (1 << (col & 7))) !== 0
}

export const isCellSet = (exp: Exploration, col: number, row: number): boolean => temCasa(exp.blocos, col, row)

/** As oito casas da linha `row` a partir da coluna `oito * 8`, num byte. */
export function oitoCasas(casas: Casas, oito: number, row: number): number {
  return casas.get(chaveDoBloco(oito >> 3, row >> 6))?.[(row & 63) * BYTES_DA_LINHA + (oito & 7)] ?? 0
}

export const blocoVazio = (bloco: Uint8Array): boolean => bloco.every((byte) => byte === 0)

function cobre(bloco: Uint8Array, outro: Uint8Array): boolean {
  for (let i = 0; i < BYTES_DO_BLOCO; i += 1) if ((outro[i] & ~bloco[i]) !== 0) return false
  return true
}

/** Muda as casas de uma memória. Feche ao acabar: é no fechar que o bloco que ficou sem nenhuma casa some. */
export interface Caneta {
  /** As casas `[colStart, colEnd)` da linha. */
  acender(row: number, colStart: number, colEnd: number): void
  apagar(col: number, row: number): void
  /** Soma um bloco inteiro, de outra memória da mesma grade. */
  somar(chave: number, bloco: Uint8Array): void
  encher(chave: number): void
  fechar(): void
}

export function abrirCaneta(exp: Pick<Exploration, 'blocos'>): Caneta {
  let minhas: Map<number, Uint8Array> | null = null
  /** Os blocos que esta caneta criou: só neles ela escreve. */
  const meus = new Set<number>()
  const mexidos = new Set<number>()
  const trocar = (): Map<number, Uint8Array> => {
    if (minhas === null) {
      minhas = new Map(exp.blocos)
      exp.blocos = minhas
    }
    return minhas
  }
  const meuBloco = (chave: number): Uint8Array => {
    const casas = trocar()
    const antes = casas.get(chave)
    if (antes !== undefined && meus.has(chave)) return antes
    const bloco = antes === undefined ? new Uint8Array(BYTES_DO_BLOCO) : antes.slice()
    casas.set(chave, bloco)
    meus.add(chave)
    return bloco
  }
  return {
    acender(row, colStart, colEnd) {
      const linha = (row & 63) * BYTES_DA_LINHA
      for (let col = colStart; col < colEnd; ) {
        const bx = col >> 6
        const fim = Math.min(colEnd, (bx + 1) * LADO_DO_BLOCO)
        const [de, ate] = [col - bx * LADO_DO_BLOCO, fim - bx * LADO_DO_BLOCO]
        const chave = chaveDoBloco(bx, row >> 6)
        let bloco = exp.blocos.get(chave)
        for (let b = de >> 3; b <= (ate - 1) >> 3; b += 1) {
          const bits = bitsNoTrecho(b, de, ate)
          if (bloco !== undefined && (bits & ~bloco[linha + b]) === 0) continue
          bloco = meuBloco(chave)
          bloco[linha + b] |= bits
        }
        col = fim
      }
    },
    apagar(col, row) {
      if (!temCasa(exp.blocos, col, row)) return
      const chave = chaveDoBloco(col >> 6, row >> 6)
      meuBloco(chave)[(row & 63) * BYTES_DA_LINHA + ((col & 63) >> 3)] &= ~(1 << (col & 7))
      mexidos.add(chave)
    },
    somar(chave, bloco) {
      const antes = exp.blocos.get(chave)
      if (antes === bloco || (antes !== undefined && cobre(antes, bloco))) return
      if (antes === undefined || cobre(bloco, antes)) {
        trocar().set(chave, bloco)
        meus.delete(chave)
        return
      }
      const meu = meuBloco(chave)
      for (let i = 0; i < BYTES_DO_BLOCO; i += 1) meu[i] |= bloco[i]
    },
    encher(chave) {
      if (exp.blocos.get(chave) === BLOCO_CHEIO) return
      trocar().set(chave, BLOCO_CHEIO)
      meus.delete(chave)
    },
    fechar() {
      for (const chave of mexidos) {
        const bloco = minhas?.get(chave)
        if (bloco !== undefined && blocoVazio(bloco)) minhas?.delete(chave)
      }
      minhas = null
      meus.clear()
      mexidos.clear()
    },
  }
}

/** As casas que `pintar` acende, sem memória nenhuma em volta. */
export function casasPintadas(pintar: (acender: Caneta['acender']) => void): Casas {
  const folha: Pick<Exploration, 'blocos'> = { blocos: SEM_CASAS }
  const caneta = abrirCaneta(folha)
  pintar(caneta.acender)
  caneta.fechar()
  return folha.blocos
}

/** O bloco sem as casas além da borda da grade; o mesmo objeto se não havia nenhuma, `null` se não sobrou nada. */
export function dentroDaGrade(bloco: Uint8Array, bx: number, by: number, { cols, rows }: Pick<Exploration, 'cols' | 'rows'>): Uint8Array | null {
  const colunas = Math.min(LADO_DO_BLOCO, cols - bx * LADO_DO_BLOCO)
  const linhas = Math.min(LADO_DO_BLOCO, rows - by * LADO_DO_BLOCO)
  if (colunas <= 0 || linhas <= 0) return null
  if (colunas === LADO_DO_BLOCO && linhas === LADO_DO_BLOCO) return blocoVazio(bloco) ? null : bloco
  const cortado = new Uint8Array(BYTES_DO_BLOCO)
  for (let r = 0; r < linhas; r += 1) {
    for (let b = 0; b <= (colunas - 1) >> 3; b += 1) cortado[r * BYTES_DA_LINHA + b] = bloco[r * BYTES_DA_LINHA + b] & bitsNoTrecho(b, 0, colunas)
  }
  if (blocoVazio(cortado)) return null
  return cobre(cortado, bloco) ? bloco : cortado
}
