/**
 * As versões da PLACA DE TRÂNSITO (L11 do plano de arte por tema, 28/11/2026). A 1ª, o PARE, é o desenho do próprio
 * tipo (`montarPlacaDeTransito`); aqui ficam a PREFERÊNCIA, o PROIBIDO ESTACIONAR, os PEDESTRES e a VELOCIDADE,
 * desenhados no mesmo arquivo do tipo para o poste, a chapa e a sombra serem os mesmos.
 */
import type { VersoesDesenhadas } from '.'
import { montarPlacaDeTransitoPedestres, montarPlacaDeTransitoPreferencia, montarPlacaDeTransitoProibidoEstacionar, montarPlacaDeTransitoVelocidade } from '../placaDeTransito'

export const versoesDoPlacaDeTransito: VersoesDesenhadas = {
  preferencia: montarPlacaDeTransitoPreferencia,
  proibidoEstacionar: montarPlacaDeTransitoProibidoEstacionar,
  pedestres: montarPlacaDeTransitoPedestres,
  velocidade: montarPlacaDeTransitoVelocidade,
}
