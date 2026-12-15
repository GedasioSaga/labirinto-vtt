/**
 * AS MEDIDAS DO DESTILADOR INDUSTRIAL (14/12/2026), em px do protótipo de 3 x 2 casas (168 x 112 px; o menor lado manda
 * na escala), e o que as partes dividem.
 */
import type { MaterialDaPeca } from '../motor'
import { naTela } from '../tubosEmDuasVistas'
import type { TonsDoMetal } from '../doTubulao/chapa'
import type { Ponto3 } from '../doCorpoEmPe/corpo'
import type { Tanque } from '../doTanqueDeVidro/obra'

export type VersaoDoDestilador = 'fervendo' | 'parado'

export const MENOR_LADO = 112
/** Onde fica cada parte na planta (px do objeto, com o meio da pegada em 0, 0; y positivo é a frente). */
export const BALAO = { x: -42, y: -4 } as const
export const BARRIL = { x: 38, y: -22 } as const
export const GARRAFOES = [
  { x: 2, y: 36 },
  { x: 30, y: 37 },
  { x: 58, y: 35 },
] as const
/** A válvula de alívio no ombro do balão: é dela que o vapor sobe. */
export const VALVULA = { x: -52, y: 8, z: 72 } as const
export const ALTO_DO_COLAR = 76
export const NIVEL_DA_AGUA = 50

export interface Destilador {
  readonly k: number
  readonly kd: number
  readonly quartos: number
  readonly versao: VersaoDoDestilador
  readonly cobre: TonsDoMetal
  readonly latao: TonsDoMetal
  readonly ferro: TonsDoMetal
  readonly matCobre: MaterialDaPeca
  readonly matLatao: MaterialDaPeca
  readonly matFerro: MaterialDaPeca
  readonly semente: number
}

/** Um ponto do objeto (px do protótipo) no lugar dele na tela: girado com o objeto e escalado. */
export function noLugar(q: Destilador, x: number, y: number, z: number): Ponto3 {
  const [a, b] = naTela(q.quartos, x * q.k, y * q.k)
  return [a, b, z * q.k]
}

/** Para o torneado do tanque de vidro: `ferro: true` pinta com o metal `pesado`; o resto sai no latão dos tubos. */
export function comoTanque(q: Destilador, pesado: 'cobre' | 'ferro'): Tanque {
  return {
    k: q.k,
    kd: q.kd,
    quartos: q.quartos,
    latao: q.latao,
    ferro: pesado === 'cobre' ? q.cobre : q.ferro,
    matLatao: q.matLatao,
    matFerro: pesado === 'cobre' ? q.matCobre : q.matFerro,
    semente: q.semente,
  }
}
