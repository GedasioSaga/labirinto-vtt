import { create } from 'zustand'

/** A tela grande da loja, no editor: o pino da loja aberta. Abre pela ficha do ponto e pela População. */
interface TelaDaLojaState {
  pinId: string | null
  abrir: (pinId: string) => void
  fechar: () => void
}

export const useTelaDaLojaStore = create<TelaDaLojaState>()((set) => ({
  pinId: null,
  abrir: (pinId) => set({ pinId }),
  fechar: () => set({ pinId: null }),
}))
