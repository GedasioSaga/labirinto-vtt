/**
 * As versões do CARRO MODERNO (L11 do plano de arte por tema, 28/11/2026). A 1ª, o SEDÃ, é o desenho do próprio tipo
 * (`montarCarroModerno`); aqui ficam o HATCH, o TÁXI, a VIATURA e a AMBULÂNCIA, desenhados no mesmo arquivo do tipo
 * para as rodas, os vidros e a lataria (que pega a Cor do móvel) serem os mesmos.
 */
import type { VersoesDesenhadas } from '.'
import { montarCarroModernoAmbulancia, montarCarroModernoHatch, montarCarroModernoTaxi, montarCarroModernoViatura } from '../carroModerno'

export const versoesDoCarroModerno: VersoesDesenhadas = {
  hatch: montarCarroModernoHatch,
  taxi: montarCarroModernoTaxi,
  viatura: montarCarroModernoViatura,
  ambulancia: montarCarroModernoAmbulancia,
}
