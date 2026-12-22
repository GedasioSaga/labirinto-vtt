import { create } from 'zustand'

/**
 * A CONEXÃO DE CADA JOGADOR na tela do mestre (22/12/2026, item 35): a última ida e volta, em ms, por jogador. `null` = caiu
 * (ou ainda não mediu). Estado da sala aberta: não vai ao disco.
 */
interface ConexaoDosJogadoresState {
  porJogador: Readonly<Record<string, number | null>>
  definir: (playerId: string, ms: number | null) => void
  clear: () => void
}

export const useConexaoDosJogadoresStore = create<ConexaoDosJogadoresState>()((set, get) => ({
  porJogador: {},

  definir: (playerId, ms) => {
    // Nada mudou: não troca a referência (o painel não se redesenha a cada ping).
    if (get().porJogador[playerId] === ms) return
    set({ porJogador: { ...get().porJogador, [playerId]: ms } })
  },

  clear: () => set({ porJogador: {} }),
}))
