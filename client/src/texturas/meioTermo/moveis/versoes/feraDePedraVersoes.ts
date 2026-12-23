/** AS VERSÕES DA FERA ALADA DE PEDRA (22/12/2026, item 16 do goal). A 1ª, de asas dobradas no pedestal, é o desenho de `feraDePedra.ts`. */
import type { VersoesDesenhadas } from '.'
import { montarFeraDeAsasAbertas, montarFeraQuebrada, montarLeaoDePedra } from '../feraDePedra'

export const versoesDaFeraDePedra: VersoesDesenhadas = {
  asasAbertas: montarFeraDeAsasAbertas,
  leaoDeitado: montarLeaoDePedra,
  semUmaAsa: montarFeraQuebrada,
}
