/** As versões do FOOD TRUCK (28/12/2026): a 1ª, aberto, é o desenho de `../foodTruck.ts`. */
import { carro } from '../daCarroceria/carroceria'
import { COZINHA } from '../foodTruck'
import type { VersoesDesenhadas } from '.'

export const versoesDoFoodTruck = {
  fechado: (c, cena) => carro(c, cena, COZINHA),
} as const satisfies VersoesDesenhadas
