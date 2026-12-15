import { create } from 'zustand'
import type { LiquidoDaPoca } from '../types/mapa/pocas'
import { limitarRaioDaPoca, RAIO_PADRAO_DA_POCA } from '../regras/pocas'

/**
 * A FERRAMENTA POÇA do mestre (`pixi/pocaNoEditor.ts`, `components/PocaControls.tsx`):
 * o líquido e o raio da PRÓXIMA poça e a poça escolhida para mexer no painel.
 * É da mão, não do mapa: não entra no desfazer nem no arquivo. Mora fora do
 * `mapStore` (ferramenta própria, fora da água do rio, ordem do conselho).
 */
interface FerramentaDaPoca {
  liquido: LiquidoDaPoca
  /** Em casas: o raio do clique sem arrasto. */
  raio: number
  /** A poça que o painel mexe; `null` = nenhuma (o painel mostra o líquido da próxima). */
  escolhida: string | null
  escolherLiquido: (liquido: LiquidoDaPoca) => void
  escolherRaio: (raio: number) => void
  escolher: (id: string | null) => void
}

export const useFerramentaDaPoca = create<FerramentaDaPoca>((set) => ({
  liquido: 'agua',
  raio: RAIO_PADRAO_DA_POCA,
  escolhida: null,
  escolherLiquido: (liquido) => set({ liquido }),
  escolherRaio: (raio) => set({ raio: limitarRaioDaPoca(raio) }),
  escolher: (id) => set({ escolhida: id }),
}))
