import { create } from 'zustand'
import { BITOLA_DE_FABRICA, bitolaValida } from '../regras/ferrovia/tabelas'
import type { TipoDoTrilho, Trilho } from '../types/mapa/ferrovia'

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
  /** Trocar o tipo ou a bitola da escolhida muda também as linhas ligadas a ela: com outra bitola, a ligação se perderia. */
  mudarAsLigadas: boolean
  escolhido: string | null
  /** A estação com a ficha aberta, na ficha da linha dela: pelo nome na lista ou pela placa no mapa. */
  estacao: string | null
  setModo: (modo: ModoDosTrilhos) => void
  setTraco: (traco: TracoDosTrilhos) => void
  /** Trocar o tipo põe a bitola de fábrica dele: o vagão de mina em trilho largo seria sempre engano. */
  setTipo: (tipo: TipoDoTrilho) => void
  setBitola: (bitola: number) => void
  setSuavidade: (suavidade: number) => void
  setPonteSozinha: (ponteSozinha: boolean) => void
  setMudarAsLigadas: (mudarAsLigadas: boolean) => void
  /** Escolher uma linha põe o tipo e a bitola dela na mão: o ramal puxado dela nasce igual, e só assim se liga. */
  escolher: (trilho: Pick<Trilho, 'id' | 'tipo' | 'bitola'> | null) => void
  abrirEstacao: (estacao: string | null) => void
}

export const useFerramentaDosTrilhos = create<FerramentaDosTrilhos>((set) => ({
  modo: 'desenhar',
  traco: 'mao',
  tipo: 'carga',
  bitola: BITOLA_DE_FABRICA.carga,
  suavidade: 50,
  ponteSozinha: true,
  mudarAsLigadas: true,
  escolhido: null,
  estacao: null,
  setModo: (modo) => set({ modo }),
  setTraco: (traco) => set({ traco }),
  setTipo: (tipo) => set({ tipo, bitola: BITOLA_DE_FABRICA[tipo] }),
  setBitola: (bitola) => set({ bitola: bitolaValida(bitola) }),
  setSuavidade: (suavidade) => set({ suavidade: Math.min(100, Math.max(0, Math.round(suavidade))) }),
  setPonteSozinha: (ponteSozinha) => set({ ponteSozinha }),
  setMudarAsLigadas: (mudarAsLigadas) => set({ mudarAsLigadas }),
  escolher: (trilho) => set(trilho === null ? { escolhido: null } : { escolhido: trilho.id, tipo: trilho.tipo, bitola: trilho.bitola }),
  abrirEstacao: (estacao) => set({ estacao }),
}))
