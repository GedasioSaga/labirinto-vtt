/**
 * A conta do Blackjack: quanto vale cada carta e a mão inteira. Fica à parte porque o motor, o robô e a tela usam a
 * mesma.
 */

import type { Carta } from './cartas.ts'
import { lerCartaFrancesa } from './frances.ts'

export const VINTE_E_UM = 21
const AS_ALTO = 11
const FIGURA = 10
/** O ás que deixa de valer 11 e passa a valer 1. */
const DESCONTO_DO_AS = 10

export interface PontosDaMao {
  total: number
  /** Tem um ás valendo 11: pedir mais uma não estoura. */
  mole: boolean
}

/** O ás vale 11 aqui; quem soma a mão o rebaixa quando precisa. */
export function valorNoBlackjack(carta: Carta): number {
  const { valor } = lerCartaFrancesa(carta)
  if (valor === null) return 0 // o Blackjack não usa curinga
  if (valor === 'A') return AS_ALTO
  return valor === 'J' || valor === 'Q' || valor === 'K' ? FIGURA : Number(valor)
}

/** O maior total que não estoura; se todos estouram, o menor. */
export function pontosDaMao(cartas: readonly Carta[]): PontosDaMao {
  const valores = cartas.map(valorNoBlackjack)
  let total = valores.reduce((soma, v) => soma + v, 0)
  let altos = valores.filter((v) => v === AS_ALTO).length
  while (total > VINTE_E_UM && altos > 0) {
    total -= DESCONTO_DO_AS
    altos -= 1
  }
  return { total, mole: altos > 0 }
}

/** Ás e uma carta de 10 nas duas primeiras. Se a mão veio de dividir, é só 21: quem sabe é o motor. */
export const ehBlackjack = (cartas: readonly Carta[]): boolean => cartas.length === 2 && pontosDaMao(cartas).total === VINTE_E_UM
