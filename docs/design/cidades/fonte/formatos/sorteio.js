/** O sorteio dos formatos: `q(k)` de -0,5 a 0,5 e `h(k)` de 0 a 1. A mesma semente dá sempre os mesmos números. */
import { sorte } from '../contas.js'

export const sorteioDe = (semente) => ({ q: (k) => sorte(semente, 63, k) - 0.5, h: (k) => sorte(semente, 64, k) })
