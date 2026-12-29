import { create } from 'zustand'

/**
 * O "TENTAR ABRIR" DO AVISO "TRANCADA" (`PlayerDoorNotice`): o aviso mora numa parte da página e a moldura do minigame noutra
 * (`FechaduraDoJogador.tsx`, que atende). A porta é a do aviso, e não a mais perto da ficha.
 */
interface EstadoDoPedidoDeFechadura {
  wallId: string | null
  pedir: (wallId: string) => void
  atendido: () => void
}

export const usePedidoDeFechadura = create<EstadoDoPedidoDeFechadura>((set) => ({
  wallId: null,
  pedir: (wallId) => set({ wallId }),
  atendido: () => set({ wallId: null }),
}))
