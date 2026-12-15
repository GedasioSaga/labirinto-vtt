/**
 * Uma ESCOLHA NO MAPA armada fora do App (rotina de NPC, R1.2: o "Falo com aquele ali"): enquanto armada, o próximo
 * clique esquerdo no mapa do mestre vai para ela (`pixi/canvas/ponteiro/apertar.ts`, depois do Colocar da batalha) e
 * não seleciona nem desenha. Quem arma desarma (Esc, Cancelar ou o próprio clique).
 */
import { create } from 'zustand'

export interface EscolhaNoMapa {
  /** O ponto exato do clique no mundo (sem encaixe na casa). */
  aoEscolher: (ponto: { x: number; y: number }) => void
  /** Quem armou: o aviso no mapa mostra só a sua. */
  dono: string
}

interface EscolhaNoMapaState {
  escolha: EscolhaNoMapa | null
  armar: (escolha: EscolhaNoMapa) => void
  desarmar: () => void
}

export const useEscolhaNoMapaStore = create<EscolhaNoMapaState>()((set) => ({
  escolha: null,
  armar: (escolha) => set({ escolha }),
  desarmar: () => set({ escolha: null }),
}))
