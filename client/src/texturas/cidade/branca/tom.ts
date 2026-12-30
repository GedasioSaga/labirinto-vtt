/**
 * O TOM DE UM PIXEL do estilo branco e azul (P46): cada volume passa a tinta dele por cima do que já estava ali, com a sombra azul que
 * faz o branco parecer branco. Uma lista só para todos os pixels: são milhões por cidade.
 */
import { DIRECAO_DA_SOMBRA } from '../../../lib/sombra'
import { comprimento, mistura } from '../../../regras/cidade/contas'
import type { Cor } from '../../../regras/cidade/estilo'

export const [SX, SY] = [DIRECAO_DA_SOMBRA.x, DIRECAO_DA_SOMBRA.y]
export const SOMBRA_AZUL: Cor = [58, 82, 128]
export const OURO: Cor = [206, 168, 84]
export const CAL: Cor = [246, 243, 234]

/** Vermelho, verde e azul já vezes a opacidade, e ela, de 0 a 1, no fim. */
export const TOM: [number, number, number, number] = [0, 0, 0, 0]

export function pinta([r, g, b]: Cor, luz: number, a: number): void {
  TOM[0] = mistura(TOM[0], r * luz, a)
  TOM[1] = mistura(TOM[1], g * luz, a)
  TOM[2] = mistura(TOM[2], b * luz, a)
  TOM[3] = mistura(TOM[3], 1, a)
}
export const naSombra = (f: number): void => pinta(SOMBRA_AZUL, 1, f)

/** Distância até um retângulo de cantos redondos: negativa dentro. */
export function quadro(x: number, y: number, mx: number, my: number, r: number): number {
  const [dx, dy] = [Math.abs(x) - mx + r, Math.abs(y) - my + r]
  return Math.max(Math.min(Math.max(dx, dy), 0) + comprimento(Math.max(dx, 0), Math.max(dy, 0)) - r, -9)
}

export const daCor = (cor: Cor, f: (v: number, k: number) => number): Cor => [f(cor[0], 0), f(cor[1], 1), f(cor[2], 2)]
