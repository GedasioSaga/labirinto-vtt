import { create } from 'zustand'
import type { EcoNaTela } from '../lib/eco/desenhoDoEco'

/**
 * O ECO DO MECANISMO NA TELA DO MESTRE (27/12/2026): a poeira que cai no editor quando uma alavanca move algo pesado. É da
 * sessão: nada daqui vai ao mapa nem ao arquivo. Quem enche é `doApp/ecoNoApp.ts`; quem desenha é `doApp/ecoNoEditor.tsx`.
 */
export interface EcoNoMapaDoMestre extends EcoNaTela {
  readonly mapId: string
  readonly piso: number
}

interface EcoState {
  ecos: readonly EcoNoMapaDoMestre[]
  ecoar: (eco: EcoNoMapaDoMestre) => void
}

/** O desenho morre sozinho; a lista só não pode crescer a sessão inteira. */
const ECOS_GUARDADOS = 4

export const useEcoStore = create<EcoState>((set) => ({
  ecos: [],
  ecoar: (eco) => set(({ ecos }) => ({ ecos: [...ecos, eco].slice(-ECOS_GUARDADOS) })),
}))
