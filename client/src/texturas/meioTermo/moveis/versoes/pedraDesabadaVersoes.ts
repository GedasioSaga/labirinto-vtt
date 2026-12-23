/**
 * As VERSÕES do desabamento de pedra (22/12/2026). A 1ª, o monte solto de rocha com um ramo de hera, é o desenho do
 * próprio tipo (`montarPedraDesabada`); aqui ficam o de corredor, que vai de parede a parede com os lados cortados
 * retos, e os outros três montes soltos: de blocos de construção, com as tábuas do teto e coberto de neve.
 */
import type { VersoesDesenhadas } from '.'
import { montarPedraDesabadaComNeve, montarPedraDesabadaComTabuas, montarPedraDesabadaDeBlocos, montarPedraDesabadaDeCorredor } from '../pedraDesabada'

export const versoesDoPedraDesabada: VersoesDesenhadas = {
  corredor: montarPedraDesabadaDeCorredor,
  blocos: montarPedraDesabadaDeBlocos,
  tabuas: montarPedraDesabadaComTabuas,
  neve: montarPedraDesabadaComNeve,
}
