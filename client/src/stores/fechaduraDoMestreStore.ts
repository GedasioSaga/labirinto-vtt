import { create } from 'zustand'

/**
 * O PEDIDO DO MESTRE PARA TENTAR ABRIR UMA FECHADURA pela ficha encostada (`net/fechaduraDoMestre.ts`). Quem pede é o
 * gesto do mapa (dois cliques na porta, o "Tentar abrir com a ficha" do botão direito, o "Tentar abrir" do aviso da
 * ficha barrada); quem atende é a moldura do mestre (`components/fechaduras/FechaduraDoMestre.tsx`).
 */
export interface PedidoDeFechadura {
  /** Sobe a cada pedido: pedir de novo a mesma porta reabre. */
  id: number
  wallId: string
  /** A ficha que pede (a arrastada contra a porta); vazio = a selecionada ou a mais perto. */
  fichas: readonly string[]
}

interface EstadoDoPedido {
  pedido: PedidoDeFechadura | null
  pedir: (wallId: string, fichas?: readonly string[]) => void
  atendido: () => void
}

export const useFechaduraDoMestreStore = create<EstadoDoPedido>((set, get) => ({
  pedido: null,
  pedir: (wallId, fichas = []) => set({ pedido: { id: (get().pedido?.id ?? 0) + 1, wallId, fichas: [...fichas] } }),
  atendido: () => set({ pedido: null }),
}))
