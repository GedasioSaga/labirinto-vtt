import type { RefObject } from 'react'
import { useHistoricoDaTeia } from '../estado/mudarLugares'
import { useDesfazerPeloTeclado } from '../parede/useDesfazerPeloTeclado'

/** O desfazer da Teia inteira, pelo teclado, e se há o que desfazer e refazer. */
export function useDesfazerDaTeia(raiz: RefObject<HTMLElement | null>, andar: (para: 'antes' | 'depois') => void): { readonly antes: boolean; readonly depois: boolean } {
  useDesfazerPeloTeclado(raiz, andar)
  const antes = useHistoricoDaTeia((historico) => historico.antes.length > 0)
  const depois = useHistoricoDaTeia((historico) => historico.depois.length > 0)
  return { antes, depois }
}
