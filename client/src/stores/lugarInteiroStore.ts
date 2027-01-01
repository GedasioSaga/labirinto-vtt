/**
 * O LUGAR INTEIRO NA MÃO (01/01/2027): qual está pego, com o contorno e a barrinha no mapa, e a pergunta que a tela faz antes de levar o que é do mestre
 * e está em cima dele. Só da tela: nada daqui é gravado nem vai à mesa.
 */
import { create } from 'zustand'
import { EMPTY_SELECTION } from '../lib/selectionModel'
import { mesmoInteiro, type RefDoInteiro } from '../regras/lugares/inteiro'
import { useMapStore } from './mapStore'

export interface PerguntaDoLugar {
  /** "Levar também as 2 fichas que estão nele?" */
  readonly frase: string
  readonly nome: string
  /** O mapa só muda depois da resposta. */
  readonly responder: (comAsSoltas: boolean) => void
}

interface LugarInteiro {
  readonly pego: RefDoInteiro | null
  readonly pergunta: PerguntaDoLugar | null
  /** Pega o lugar inteiro. A peça que estava escolhida deixa de estar: o Delete e as setas passam a ser do lugar. */
  readonly pegar: (qual: RefDoInteiro) => void
  readonly largar: () => void
  readonly perguntar: (pergunta: PerguntaDoLugar) => void
  /** Fecha a pergunta sem levar nada. */
  readonly desistir: () => void
}

export const useLugarInteiro = create<LugarInteiro>()((set, get) => ({
  pego: null,
  pergunta: null,
  pegar: (qual) => {
    useMapStore.getState().setSelection(EMPTY_SELECTION)
    if (!mesmoInteiro(get().pego, qual)) set({ pego: qual })
  },
  largar: () => {
    if (get().pego !== null) set({ pego: null })
  },
  perguntar: (pergunta) => set({ pergunta }),
  desistir: () => set({ pergunta: null }),
}))

// Escolheu outra peça, trocou de cena, de ferramenta ou de andar: o lugar sai da mão.
useMapStore.subscribe((agora, antes) => {
  if (useLugarInteiro.getState().pego === null) return
  if ((agora.selection !== antes.selection && agora.selection.length > 0) || agora.map.id !== antes.map.id || agora.activeTool !== antes.activeTool || agora.pisoAtivo !== antes.pisoAtivo) useLugarInteiro.getState().largar()
})
