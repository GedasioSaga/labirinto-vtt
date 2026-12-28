import { usePreludio } from '../estado/preludio'
import { marcarQuadroDeFora, useQuadros } from '../quadro/estadoDosQuadros'
import type { MudancaNoPreparo } from './protocolo'

/** O que a outra janela gravou, relido por quem o guarda nesta: o quadro é da lista dos quadros; o resto, da loja do Prelúdio. */
export function relerOQueMudou(mudanca: MudancaNoPreparo): Promise<void> {
  if (mudanca.o !== 'quadro') return usePreludio.getState().relerDoDisco(mudanca)
  // Se ele está aberto aqui também, a próxima gravação daqui guarda o da outra janela antes de cobri-lo.
  marcarQuadroDeFora(mudanca.id)
  return useQuadros.getState().reler(mudanca.id)
}
