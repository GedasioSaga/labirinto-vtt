/**
 * As versões da CANCELA (29/12/2026): a 1ª, a de rua abaixada, é o desenho do próprio tipo (`montarCancelaListrada`). As outras saem do
 * mesmo arquivo, para o poste e o braço serem os mesmos: a erguida e o par da cancela de trem, com a cruz e as luzes.
 */
import type { VersoesDesenhadas } from '.'
import { montarCancelaDeTrem, montarCancelaDeTremErguida, montarCancelaErguida } from '../cancelaListrada'

export const versoesDoCancelaListrada: VersoesDesenhadas = {
  erguida: montarCancelaErguida,
  deTrem: montarCancelaDeTrem,
  deTremErguida: montarCancelaDeTremErguida,
}
