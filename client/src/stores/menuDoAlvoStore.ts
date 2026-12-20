/**
 * O MENU JUNTO DO ALVO (automação dos acionáveis, fatia d1, 19/12/2026): depois do "Ligar a um evento", o clique no
 * mapa acha o alvo (a comporta, a porta, a água...) e abre aqui o menu das frases prontas, no ponto da tela onde ele
 * está. Estado da tela, da sessão: nunca vai ao mapa, ao desfazer nem ao arquivo. Quem desenha é
 * `components/aoAcionar/LigarAoEventoNoMapa.tsx`; quem grava a escolha é `adicionarEfeito` (`mapa/fatiaDaAutomacao.ts`).
 */
import { create } from 'zustand'
import type { EfeitoDaAutomacao } from '../types/map'
import type { NomeNaFrase } from '../regras/automacao/frases'
import type { AcionavelDoMapa } from './mapa/fatiaDaAutomacao'

export interface MenuDoAlvo {
  acionavel: AcionavelDoMapa
  /** O nome do alvo, como a frase o diz. */
  nome: NomeNaFrase
  /** Os efeitos que ele pode ter, o mais provável primeiro. */
  propostas: EfeitoDaAutomacao[]
  /** Onde o menu abre, em px da janela (o ponto do clique). */
  tela: { x: number; y: number }
}

interface MenuDoAlvoState {
  menu: MenuDoAlvo | null
  abrir: (menu: MenuDoAlvo) => void
  fechar: () => void
}

export const useMenuDoAlvoStore = create<MenuDoAlvoState>()((set) => ({
  menu: null,
  abrir: (menu) => set({ menu }),
  fechar: () => set({ menu: null }),
}))
