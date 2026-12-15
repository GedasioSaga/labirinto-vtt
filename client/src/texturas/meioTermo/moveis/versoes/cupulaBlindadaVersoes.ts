/**
 * Versões da CÚPULA BLINDADA: `comFenda` (o rasgo de 2 x 1,2 casas do lado esquerdo, com a moldura de ferro e o escuro
 * dentro) e `comMastro` (a haste com a esfera no alto do lanternim). A primeira, `inteira`, é a de `../cupulaBlindada.ts`,
 * e as três saem da mesma `montarCupula`, na mesma pegada e com os mesmos lugares de material.
 */
import { COM_FENDA, COM_MASTRO, montarCupula } from '../cupulaBlindada'
import type { VersoesDesenhadas } from '.'

export const versoesDaCupulaBlindada: VersoesDesenhadas = {
  comFenda: montarCupula(COM_FENDA),
  comMastro: montarCupula(COM_MASTRO),
}
