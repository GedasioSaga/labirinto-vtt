/** A ALTURA da ficha, em casas acima do chão (22/12/2026, item 22). Pura, igual no mestre e no jogador. */
import type { Token } from '../../types/map'

/** Quem voa sem altura gravada voa a uma casa do chão. */
const ALTURA_DE_QUEM_VOA = 1
/** Duas fichas com menos de uma casa de diferença de altura disputam a mesma casa do mapa. */
const DIFERENCA_QUE_LIBERA_A_CASA = 1

/** Casas acima do chão; 0 = no chão. A fonte única: a sombra (`regras/sombra/alturas.ts`) também pergunta aqui. */
export function alturaDaFicha(ficha: Pick<Token, 'movimento'>): number {
  const { movimento } = ficha
  if (movimento === undefined) return 0
  return movimento.altura ?? (movimento.jeito === 'voar' ? ALTURA_DE_QUEM_VOA : 0)
}

/** Quem voa bem alto não ocupa a casa de quem está embaixo. */
export function disputamACasa(a: Pick<Token, 'movimento'>, b: Pick<Token, 'movimento'>): boolean {
  return Math.abs(alturaDaFicha(a) - alturaDaFicha(b)) < DIFERENCA_QUE_LIBERA_A_CASA
}
