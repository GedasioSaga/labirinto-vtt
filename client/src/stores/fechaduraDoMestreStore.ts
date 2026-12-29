import { create } from 'zustand'

/**
 * O aviso da fechadura na pilha do mestre. O da ficha barrada pela porta (`stores/mapa/moverFicha.ts`) e o convite de quem encostou
 * (`components/fechaduras/conviteDoMestre.ts`) dividem a chave: um troca o outro no lugar, em vez de empilhar.
 */
export const CHAVE_DO_AVISO_DA_FECHADURA = 'fechadura'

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
  /** A ficha que o mestre acabou de mexer com a mão (soltou o arrasto, apertou a seta). Objeto novo a cada vez: a mesma ficha conta de novo. */
  mexida: { tokenId: string } | null
  pedir: (wallId: string, fichas?: readonly string[]) => void
  atendido: () => void
  mexeu: (tokenId: string) => void
}

export const useFechaduraDoMestreStore = create<EstadoDoPedido>((set, get) => ({
  pedido: null,
  mexida: null,
  pedir: (wallId, fichas = []) => set({ pedido: { id: (get().pedido?.id ?? 0) + 1, wallId, fichas: [...fichas] } }),
  atendido: () => set({ pedido: null }),
  mexeu: (tokenId) => set({ mexida: { tokenId } }),
}))
