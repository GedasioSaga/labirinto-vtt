/**
 * AS MEDIDAS DO TANQUE DE VIDRO (14/12/2026), em px do protótipo (56 px = 1 casa), num tanque de 2 casas: de baixo para
 * cima, a sapata de ferro, o anel de latão com a lâmpada dentro, o cilindro de vidro, o anel de cima e a tampa. O lugar de
 * cada coisa é dito no espaço, e as duas vistas saem dele (`tubosEmDuasVistas.ts`).
 */
import type { MaterialDaPeca } from '../motor'
import { naTela } from '../tubosEmDuasVistas'
import type { TonsDoMetal } from '../doTubulao/chapa'
import type { Perfil, Ponto3 } from '../doCorpoEmPe/corpo'

export const LADO_DA_PEGADA = 112

/** O cilindro: o raio, onde ele sai do anel de baixo e onde entra no de cima. */
export const RAIO_DO_VIDRO = 41
export const PE_DO_VIDRO = 18.6
export const ALTO_DO_VIDRO = 121
/** Até onde vai o líquido. */
export const NIVEL = 113

export const SAPATA: Perfil = [[52.8, 0], [52.8, 5.2], [51.2, 7], [46, 7]]
/** O anel de latão de 1,8 casa. */
export const ANEL_DE_BAIXO: Perfil = [[49.4, 6.6], [50.4, 7.6], [50.4, 15.4], [48.4, 18.6], [40, 18.6]]
export const ANEL_DE_CIMA: Perfil = [[42.4, 118], [45.6, 119.4], [45.6, 128.4], [43.4, 131.6], [36.4, 131.6], [36.4, 127]]
export const RAIO_DA_TAMPA = 36.4
export const ALTURA_DA_TAMPA = 127.6
export const ALTURA_DO_TANQUE = 134

/** Os quatro tirantes que prendem um anel no outro, nas diagonais. */
export const RAIO_DOS_TIRANTES = 44.6

/** O que as peças do tanque dividem. */
export interface Tanque {
  readonly k: number
  /** A escala do que é fino (cabo, porca, tirante): cresce pela raiz. */
  readonly kd: number
  readonly quartos: number
  readonly latao: TonsDoMetal
  readonly ferro: TonsDoMetal
  readonly matLatao: MaterialDaPeca
  readonly matFerro: MaterialDaPeca
  readonly semente: number
}

/** Um ponto do tanque (px do protótipo) no lugar dele na tela, com a altura. */
export function noLugar(q: Tanque, x: number, y: number, z: number): Ponto3 {
  const [tx, ty] = naTela(q.quartos, x * q.k, y * q.k)
  return [tx, ty, z * q.k]
}

export function escalado(perfil: Perfil, k: number): Perfil {
  return perfil.map(([r, z]): readonly [number, number] => [r * k, z * k])
}
