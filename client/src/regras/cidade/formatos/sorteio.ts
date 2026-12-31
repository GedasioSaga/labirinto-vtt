/** O sorteio dos formatos: `q(k)` de -0,5 a 0,5 e `h(k)` de 0 a 1. A mesma semente dá sempre os mesmos números. Puro. */
import { sorte } from '../contas'

export type Sorteio = (k: number) => number
export interface Sorteios {
  readonly q: Sorteio
  readonly h: Sorteio
}

export const sorteioDe = (semente: number): Sorteios => ({ q: (k) => sorte(semente, 63, k) - 0.5, h: (k) => sorte(semente, 64, k) })
