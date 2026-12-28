import { create } from 'zustand'

/**
 * OS PRÉDIOS NO EDITOR: o "Ver dentro" de cada um, só do mestre. Vale enquanto o editor está aberto e não vai para o arquivo
 * nem para a jogadora; o editor chama `reiniciar` ao montar, como o dos telhados (`stores/telhadosNoEditor.ts`).
 */
interface PrediosNoEditor {
  /** As salas com o "Ver dentro" ligado. */
  verDentro: ReadonlySet<string>
  mudarVerDentro: (id: string, ligado: boolean) => void
  reiniciar: () => void
}

const NENHUM: ReadonlySet<string> = new Set()

export const usePrediosNoEditor = create<PrediosNoEditor>((set, get) => ({
  verDentro: NENHUM,
  mudarVerDentro: (id, ligado) => {
    if (get().verDentro.has(id) === ligado) return
    const proximo = new Set(get().verDentro)
    if (ligado) proximo.add(id)
    else proximo.delete(id)
    set({ verDentro: proximo })
  },
  reiniciar: () => set({ verDentro: NENHUM }),
}))
