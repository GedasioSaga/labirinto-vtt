/**
 * A LIGAÇÃO COPIADA (automação dos acionáveis, fatia d2, 20/12/2026; plano §4, "Copiar uma ligação"): o "Copiar
 * ligação" da ficha guarda aqui a lista e as opções de um acionável, e o "Colar ligação" de outro a põe nele
 * (`colarAutomacao`, `mapa/fatiaDaAutomacao.ts`, um passo do Ctrl+Z). Da sessão: nunca vai ao mapa, ao desfazer nem ao
 * arquivo, e serve a qualquer cena (os ids de alvo vão juntos; a ficha avisa o que não existe na cena de destino).
 */
import { create } from 'zustand'
import type { AutomacaoDoAcionavel } from '../types/map'
import type { AcionavelDoMapa } from './mapa/fatiaDaAutomacao'

export interface LigacaoCopiada {
  /** De onde veio (o "Colar" não cola no próprio). */
  de: AcionavelDoMapa
  /** O nome que o mestre lê ("Alavanca da roda"). */
  nome: string
  automacao: AutomacaoDoAcionavel
}

interface LigacaoCopiadaState {
  copiada: LigacaoCopiada | null
  copiar: (copiada: LigacaoCopiada) => void
}

export const useLigacaoCopiadaStore = create<LigacaoCopiadaState>()((set) => ({
  copiada: null,
  copiar: (copiada) => set({ copiada }),
}))
