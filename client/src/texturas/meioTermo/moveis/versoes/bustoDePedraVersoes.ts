/** AS VERSÕES DO BUSTO DE PEDRA (22/12/2026, item 16 do goal). A 1ª, de cabelo curto, é o desenho de `bustoDePedra.ts`. */
import type { VersoesDesenhadas } from '.'
import { montarBustoCaido, montarBustoDeVeu, montarBustoSemCabeca } from '../bustoDePedra'

export const versoesDoBustoDePedra: VersoesDesenhadas = {
  comVeu: montarBustoDeVeu,
  semCabeca: montarBustoSemCabeca,
  caido: montarBustoCaido,
}
