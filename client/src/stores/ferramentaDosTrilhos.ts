import { create } from 'zustand'
import { BITOLA_DE_FABRICA, bitolaValida } from '../regras/ferrovia/tabelas'
import type { TipoDoTrilho } from '../types/mapa/ferrovia'

/** O que a ferramenta Trilhos faz no próximo arrasto e a linha escolhida. Preferência da mão, fora do mapa e do desfazer. */

/** Desenhar cria; Ajustar mexe nos pontos; os outros marcam o pedaço da linha por onde o mouse passa. */
export type ModoDosTrilhos = 'desenhar' | 'ajustar' | 'ponte' | 'tunel' | 'chao' | 'apagar'
export type TracoDosTrilhos = 'mao' | 'pontos'

interface FerramentaDosTrilhos {
  modo: ModoDosTrilhos
  traco: TracoDosTrilhos
  tipo: TipoDoTrilho
  /** Em casas, entre os dois aços. */
  bitola: number
  /** 0 a 100. */
  suavidade: number
  ponteSozinha: boolean
  escolhido: string | null
  setModo: (modo: ModoDosTrilhos) => void
  setTraco: (traco: TracoDosTrilhos) => void
  /** Trocar o tipo põe a bitola de fábrica dele: o vagão de mina em trilho largo seria sempre engano. */
  setTipo: (tipo: TipoDoTrilho) => void
  setBitola: (bitola: number) => void
  setSuavidade: (suavidade: number) => void
  setPonteSozinha: (ponteSozinha: boolean) => void
  escolher: (id: string | null) => void
}

export const useFerramentaDosTrilhos = create<FerramentaDosTrilhos>((set) => ({
  modo: 'desenhar',
  traco: 'mao',
  tipo: 'carga',
  bitola: BITOLA_DE_FABRICA.carga,
  suavidade: 50,
  ponteSozinha: true,
  escolhido: null,
  setModo: (modo) => set({ modo }),
  setTraco: (traco) => set({ traco }),
  setTipo: (tipo) => set({ tipo, bitola: BITOLA_DE_FABRICA[tipo] }),
  setBitola: (bitola) => set({ bitola: bitolaValida(bitola) }),
  setSuavidade: (suavidade) => set({ suavidade: Math.min(100, Math.max(0, Math.round(suavidade))) }),
  setPonteSozinha: (ponteSozinha) => set({ ponteSozinha }),
  escolher: (escolhido) => set({ escolhido }),
}))
