import type { RegionPoint } from '../../types/map'

/**
 * A forma da memória do jogador: os tipos (`Exploration`, `MemoryRing`,
 * `ExploredWire`), os tetos que valem para as casas e para o fio, e a conta da
 * caixa que os dois lados usam.
 *
 * AS CASAS EM BLOCOS (01/01/2027). Antes era um bitset do mapa inteiro com um
 * teto de casas: no mapa grande a casa engrossava até caber (um quadrado
 * inteiro em 1.000 x 1.000) e ela esquecia o corredor estreito. Agora só
 * existem os blocos onde ela viu algo, e a casa tem sempre um quarto de
 * quadrado. A memória cresce com o que ela andou, não com o mapa.
 */

/** Lado do bloco, em casas: 16 x 16 quadrados. */
export const LADO_DO_BLOCO = 64
/** Um bit por casa, 8 bytes por linha de casas, a partir do bit menos significativo. */
export const BYTES_DA_LINHA = LADO_DO_BLOCO / 8
export const BYTES_DO_BLOCO = LADO_DO_BLOCO * BYTES_DA_LINHA
/** Maior lado da grade, em casas: só barra número absurdo vindo da rede. O maior mapa de hoje tem 4.000. */
export const MAX_CASAS_NO_LADO = 65_536
/** Passo da chave entre uma linha de blocos e a seguinte: a chave não depende da largura do mapa. */
const PASSO_DA_CHAVE = MAX_CASAS_NO_LADO

/** Teto de casas do fio ANTIGO (`ExploredAntigo`), que é um bitset do mapa inteiro: 125 KB antes do base64. */
export const MAX_EXPLORED_CELLS = 1_000_000
/** Passo da quantização do contorno lembrado, em px de mundo: é a unidade do inteiro que vai no fio. */
export const MEMORY_QUANTUM = 0.5
/**
 * Teto de vértices guardados em `rings`, somando todos os anéis: ~16 KB antes
 * do base64. Cheio, anel novo não entra e só as casas crescem — a borda volta
 * a ser a da casa naquele pedaço, em vez de o fio inchar sem limite numa
 * sessão longa.
 */
export const MAX_MEMORY_VERTICES = 4000

interface ContornosNoFio {
  cell: number
  cols: number
  rows: number
  /** Contornos lembrados que cabem no Int16, em base64 (ver `encodeRings`). Ausente = fio antigo, só as casas. */
  rings: string
  /**
   * Contornos lembrados além de 16.383 px (mapa muito grande), em base64 (ver
   * `encodeFarRings`). Ausente = nenhum anel longe — é o fio de sempre, byte a
   * byte, para todo mapa até 16.383 px.
   */
  ringsFar?: string
}

/** Coluna e linha do bloco, e as casas dele em texto (`textoDoBloco.ts`). */
export type BlocoNoFio = readonly [bx: number, by: number, casas: string]

/** O explorado no fio: só os blocos onde ela viu algo, sempre na ordem do mapa (linha, depois coluna). */
export interface ExploredEmBlocos extends ContornosNoFio {
  blocos: readonly BlocoNoFio[]
}

/** O fio de antes de 01/01/2027: o bitset do mapa inteiro em base64. Vai a quem não avisou que lê blocos, e está nas mesas gravadas. */
export interface ExploredAntigo extends ContornosNoFio {
  bits: string
}

export type ExploredWire = ExploredEmBlocos | ExploredAntigo

/** Contorno lembrado com a caixa envolvente pronta: o teste de ponto descarta a maioria sem varrer os vértices. */
export interface MemoryRing {
  points: RegionPoint[]
  minX: number
  minY: number
  maxX: number
  maxY: number
}

/**
 * As casas vistas, por bloco. NUNCA MUDA no lugar, nem o mapa nem o bloco: quem muda a memória troca o objeto (`abrirCaneta`, em
 * `casas.ts`). Guardar a referência é guardar como estava, e duas memórias podem dividir o mesmo bloco. Bloco sem casa não existe.
 */
export type Casas = ReadonlyMap<number, Uint8Array>

export interface Exploration {
  cell: number
  cols: number
  rows: number
  blocos: Casas
  /** Contornos dos anéis de visão já vistos; a borda da memória sai daqui. */
  rings: MemoryRing[]
  /** Soma dos vértices de `rings`: o teto é conferido sem recontar a cada anel. */
  ringVertices: number
}

export const SEM_CASAS: Casas = new Map()

export const chaveDoBloco = (bx: number, by: number): number => by * PASSO_DA_CHAVE + bx
export const colunaDoBloco = (chave: number): number => chave % PASSO_DA_CHAVE
export const linhaDoBloco = (chave: number): number => Math.floor(chave / PASSO_DA_CHAVE)
/** As chaves na ordem do mapa (linha, depois coluna): a ordem em que ela andou não sai daqui. */
export const chavesEmOrdem = (casas: Casas): number[] => [...casas.keys()].sort((a, b) => a - b)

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
