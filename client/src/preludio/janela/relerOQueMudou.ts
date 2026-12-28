import { usePreludio } from '../estado/preludio'
import { useQuadros } from '../quadro/estadoDosQuadros'
import type { MudancaNoPreparo } from './protocolo'

/** O que a outra janela gravou, relido por quem o guarda nesta: o quadro é da lista dos quadros; o resto, da loja do Prelúdio. */
export function relerOQueMudou(mudanca: MudancaNoPreparo): Promise<void> {
  return mudanca.o === 'quadro' ? useQuadros.getState().reler(mudanca.id) : usePreludio.getState().relerDoDisco(mudanca)
}
