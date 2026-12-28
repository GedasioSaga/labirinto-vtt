import { useSyncExternalStore } from 'react'
import { movimentoReduzido, ouvirMovimento } from '../lib/movimento'

/** As animações estão reduzidas nesta tela (pela escolha da pessoa ou pelo sistema)? Vivo. */
export function useMovimentoReduzido(): boolean {
  return useSyncExternalStore(ouvirMovimento, movimentoReduzido)
}
