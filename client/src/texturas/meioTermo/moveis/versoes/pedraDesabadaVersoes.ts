/**
 * As VERSÕES do desabamento de pedra (22/12/2026). A 1ª, de rocha com um ramo de hera, é o desenho do próprio tipo
 * (`montarPedraDesabada`); aqui ficam o de blocos de construção, o que trouxe as tábuas do teto e o coberto de neve.
 */
import type { VersoesDesenhadas } from '.'
import { montarPedraDesabadaComNeve, montarPedraDesabadaComTabuas, montarPedraDesabadaDeBlocos } from '../pedraDesabada'

export const versoesDoPedraDesabada: VersoesDesenhadas = {
  blocos: montarPedraDesabadaDeBlocos,
  tabuas: montarPedraDesabadaComTabuas,
  neve: montarPedraDesabadaComNeve,
}
