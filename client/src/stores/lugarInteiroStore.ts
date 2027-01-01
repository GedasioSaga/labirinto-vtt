/**
 * O LUGAR INTEIRO NA MÃO (01/01/2027): a pergunta que a tela faz antes de levar o que é do mestre e está em cima do lugar. Só da tela: nada daqui é
 * gravado nem vai à mesa.
 */
import { create } from 'zustand'

export interface PerguntaDoLugar {
  /** "Levar também as 2 fichas que estão nele?" */
  readonly frase: string
  readonly nome: string
  /** O mapa só muda depois da resposta. */
  readonly responder: (comAsSoltas: boolean) => void
}

interface LugarInteiro {
  readonly pergunta: PerguntaDoLugar | null
  readonly perguntar: (pergunta: PerguntaDoLugar) => void
  /** Fecha a pergunta sem levar nada. */
  readonly desistir: () => void
}

export const useLugarInteiro = create<LugarInteiro>()((set) => ({
  pergunta: null,
  perguntar: (pergunta) => set({ pergunta }),
  desistir: () => set({ pergunta: null }),
}))
