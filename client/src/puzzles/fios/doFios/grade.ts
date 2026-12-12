/**
 * A grade e as peças dos fios (tirado de `fios.ts` na Fase 3 da arrumação): o
 * que cabe numa placa de cada lado, as saídas de cada forma no giro dela, a
 * vizinha de cada lado e a distância entre casas. A camada de baixo de `doFios/`.
 *
 * Puro: sem React, sem rede.
 */
import { GIROS_DO_FIO, LAMPADAS_DOS_FIOS_MAX, PARES_DOS_FIOS_MAX, PARES_DOS_FIOS_MIN } from '../../tipos'
import type { FormaDoFio, PecaDeFio } from '../../tipos'

/** A corrente sem cor (as cores desligadas). */
export const SEM_COR = -1

/** Quantas placas geradas e buscas dos pares ficam lembradas (cada cache). */
export const LEMBRADAS_MAX = 24

/** O passo de cada lado (0 cima, 1 direita, 2 baixo, 3 esquerda), em casas. */
const PASSO: readonly (readonly [number, number])[] = [
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
]
/** As saídas de cada forma no giro 0, em bits: 1 cima, 2 direita, 4 baixo, 8 esquerda. */
const SAIDAS: Readonly<Record<FormaDoFio, number>> = { fonte: 1, destino: 1, terminal: 0, reta: 5, curva: 3, te: 7, cruz: 15 }

/** Quantas lâmpadas cabem numa placa deste lado (fonte e lâmpada não encostam). */
export function lampadasMaxDoLado(lado: number): number {
  return Math.max(1, Math.min(LAMPADAS_DOS_FIOS_MAX, Math.floor((lado * lado) / 5)))
}

/** Quantos pares cabem numa placa deste lado (cada fio com pelo menos 3 casas). */
export function paresMaxDoLado(lado: number): number {
  return Math.max(PARES_DOS_FIOS_MIN, Math.min(PARES_DOS_FIOS_MAX, Math.floor((lado * lado) / 4)))
}

/** O jogador gira esta forma (fonte, lâmpada, terminal e cruz não giram). */
export function formaQueGira(forma: FormaDoFio): boolean {
  return forma === 'reta' || forma === 'curva' || forma === 'te'
}

/** Quantos giros a forma tem de diferentes: a reta 2, a cruz e o terminal 1, as outras 4. */
export function periodoDaForma(forma: FormaDoFio): number {
  return forma === 'cruz' || forma === 'terminal' ? 1 : forma === 'reta' ? 2 : 4
}

/** As saídas de uma peça no giro dela, em bits (1 cima, 2 direita, 4 baixo, 8 esquerda). */
export function saidasDaPeca(peca: Pick<PecaDeFio, 'forma' | 'giro'>): number {
  let bits = SAIDAS[peca.forma]
  const giro = ((peca.giro % GIROS_DO_FIO) + GIROS_DO_FIO) % GIROS_DO_FIO
  for (let i = 0; i < giro; i++) bits = ((bits << 1) | (bits >> 3)) & 15
  return bits
}

// ------------------------------------------------------------------ a grade

export function vizinho(casa: number, lado: number, direcao: number): number | null {
  const [dx, dy] = PASSO[direcao] ?? [0, 0]
  const x = (casa % lado) + dx
  const y = Math.floor(casa / lado) + dy
  return x < 0 || y < 0 || x >= lado || y >= lado ? null : y * lado + x
}

/** O lado de `a` para onde fica `b` (vizinhas); -1 = não são vizinhas. */
export function ladoEntre(a: number, b: number, lado: number): number {
  for (let direcao = 0; direcao < 4; direcao++) if (vizinho(a, lado, direcao) === b) return direcao
  return -1
}

export function distancia(a: number, b: number, lado: number): number {
  return Math.abs((a % lado) - (b % lado)) + Math.abs(Math.floor(a / lado) - Math.floor(b / lado))
}

export function embaralhar<T>(lista: T[], sortear: () => number): T[] {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(sortear() * (i + 1))
    const a = lista[i] as T
    lista[i] = lista[j] as T
    lista[j] = a
  }
  return lista
}
