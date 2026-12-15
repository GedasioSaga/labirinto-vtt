/**
 * AS VERSÕES DA CALDEIRA COLOSSAL (14/12/2026): a Acesa é o desenho do arquivo principal; aqui entram a fria e a rachada.
 * Cada uma tem a sua construção, e não só outra cor.
 */
import { montarCaldeiraFria, montarCaldeiraRachada } from '../caldeiraColossal'
import type { VersoesDesenhadas } from '.'

export const versoesDaCaldeiraColossal: VersoesDesenhadas = {
  fria: montarCaldeiraFria,
  rachada: montarCaldeiraRachada,
}
