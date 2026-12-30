/**
 * AS VERSÕES DA CHAMINÉ INDUSTRIAL (14/12/2026): a de Aço é o desenho do arquivo principal; aqui entram a de tijolo e a
 * apagada. Cada uma tem a sua construção, e não só outra cor.
 */
import { montarChamineApagada, montarChamineDeTijolo } from '../chamineIndustrial'
import { soOsDesenhos, VERSOES_NOVAS_DE_ANTES } from '../vapor/indice'
import type { VersoesDesenhadas } from '.'

export const versoesDaChamineIndustrial: VersoesDesenhadas = {
  tijolo: montarChamineDeTijolo,
  apagada: montarChamineApagada,
  ...soOsDesenhos(VERSOES_NOVAS_DE_ANTES.chamineIndustrial),
}
