/**
 * As versões do CONE DE TRÂNSITO (L11 do plano de arte por tema, 28/11/2026). A 1ª, o CONE, é o desenho do próprio
 * tipo (`montarConeDeTransito`); aqui ficam o CAVALETE de bloqueio e o BARRIL listrado, desenhados no mesmo arquivo
 * do tipo para o laranja, o branco refletivo e a borracha serem os mesmos.
 */
import type { VersoesDesenhadas } from '.'
import { montarConeDeTransitoBarril, montarConeDeTransitoCavalete } from '../coneDeTransito'

export const versoesDoConeDeTransito: VersoesDesenhadas = {
  cavalete: montarConeDeTransitoCavalete,
  barril: montarConeDeTransitoBarril,
}
