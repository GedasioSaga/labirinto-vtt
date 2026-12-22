import { useCallback } from 'react'
import { create } from 'zustand'
import { useDonosDasFichasStore } from './donosDasFichasStore'

/**
 * "REVELAR PARA…" para as telas do mestre que dizem o que cada jogadora recebe (o som das salas): por zona ou peça
 * secreta, a quem ele a abriu. Estado da sessão, não do mapa: não vai ao disco nem ao desfazer. Mesmo molde do
 * `donosDasFichasStore`: quem escreve é o App (`doApp/useEstadoDaSalaNoEditor.ts`), a cada lista que a ponte manda.
 */
interface RevelacoesDaMesaState {
  porItem: Readonly<Record<string, readonly string[]>>
}

export const useRevelacoesDaMesaStore = create<RevelacoesDaMesaState>()(() => ({ porItem: {} }))

/** Por ficha, a pergunta que a regra do som faz ao host: esta zona está aberta a quem a controla? */
export function useZonaReveladaPara(): (tokenId: string) => (zoneId: string) => boolean {
  const posse = useDonosDasFichasStore((state) => state.posse)
  const porItem = useRevelacoesDaMesaStore((state) => state.porItem)
  return useCallback(
    (tokenId: string) => {
      const donos = Object.keys(posse).filter((playerId) => posse[playerId]?.includes(tokenId))
      return (zoneId: string) => donos.some((playerId) => porItem[zoneId]?.includes(playerId) === true)
    },
    [posse, porItem],
  )
}
