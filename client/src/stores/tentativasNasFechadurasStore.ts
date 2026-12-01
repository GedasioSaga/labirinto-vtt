import { create } from 'zustand'
import { comMaisUmaTentativa, type TentativaNaFechadura } from '../lib/fechaduras/tentativas'

/**
 * As tentativas nas fechaduras desta sessão do app (`lib/fechaduras/tentativas.ts`):
 * a ponte do host registra cada uma que o host conferiu; a página Jogos lê.
 * Mora na memória da sessão, como o aviso, mas não some em segundos.
 */
interface EstadoDasTentativas {
  tentativas: TentativaNaFechadura[]
  registrar: (tentativa: TentativaNaFechadura) => void
  limpar: () => void
}

export const useTentativasNasFechadurasStore = create<EstadoDasTentativas>((set) => ({
  tentativas: [],
  registrar: (tentativa) => set((estado) => ({ tentativas: comMaisUmaTentativa(estado.tentativas, tentativa) })),
  limpar: () => set({ tentativas: [] }),
}))
