import { create } from 'zustand'

/**
 * A FERRAMENTA ZONA do mestre (Cidade viva, B4; `pixi/canvas/ponteiro/pincelDaZona.ts`, `components/gente/ZonaControls.tsx`):
 * a zona da campanha que a PRÓXIMA pincelada leva às salas. É preferência da ferramenta, fora do mapa e do arquivo; a
 * lista das zonas vem da aventura (`Adventure.populacao`). `null` = nenhuma escolhida (a pincelada só avisa).
 */
interface FerramentaDaZona {
  zonaId: string | null
  escolherZona: (zonaId: string | null) => void
}

export const useFerramentaDaZona = create<FerramentaDaZona>((set) => ({
  zonaId: null,
  escolherZona: (zonaId) => set({ zonaId }),
}))
