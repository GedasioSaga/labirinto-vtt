import { create } from 'zustand'
import { gravarPreferenciaDaBarra, lerPreferenciaDaBarra, type ArmazemDaBarra, type PreferenciaDaBarra } from '../lib/barraDoMestre/preferencia'

/**
 * BARRA DE ATALHOS DO MESTRE (22/12/2026, item 45): a preferência do computador (ligada, travada, página), o gesto de
 * arrastar em andamento e o que está soando. O que mora em cada casa é da aventura (`stores/aventura/fatiaDaBarra.ts`).
 */

/** Onde o que se arrasta cairia: numa casa, no couro entre elas (a primeira vazia) ou na seta que vira a página. */
export type AlvoDoGesto = { tipo: 'casa'; casa: number } | { tipo: 'livre' } | { tipo: 'pagina'; passo: -1 | 1 }

export interface GestoNaBarra {
  /** O ponteiro já chegou ao pé da tela: a barra desligada aparece até o fim do gesto. */
  perto: boolean
  sobre: AlvoDoGesto | null
}

interface BarraDoMestreState extends PreferenciaDaBarra {
  /** `null` = ninguém arrastando nada que caiba na barra. */
  gesto: GestoNaBarra | null
  /** Os sons que estão soando agora. */
  tocando: ReadonlySet<string>
  /** Toca (ou para) o som da biblioteca; quem registra é a página Sons, dona do motor e da ponte com a mesa. */
  tocador: ((somId: string) => boolean) | null
  mudar: (mudanca: Partial<PreferenciaDaBarra>) => void
  setGesto: (gesto: GestoNaBarra | null) => void
  setTocando: (tocando: ReadonlySet<string>) => void
  setTocador: (tocador: ((somId: string) => boolean) | null) => void
}

const NADA_TOCANDO: ReadonlySet<string> = new Set()

function mesmoAlvo(a: AlvoDoGesto | null, b: AlvoDoGesto | null): boolean {
  if (a === null || b === null || a.tipo !== b.tipo) return a === b
  if (a.tipo === 'casa') return b.tipo === 'casa' && a.casa === b.casa
  return a.tipo !== 'pagina' || (b.tipo === 'pagina' && a.passo === b.passo)
}

/** Store com o armazém injetado, para o teste usar um dublê; o app usa `useBarraDoMestreStore`. */
export function criarBarraDoMestreStore(armazem: ArmazemDaBarra | null) {
  return create<BarraDoMestreState>()((set, get) => ({
    ...lerPreferenciaDaBarra(armazem),
    gesto: null,
    tocando: NADA_TOCANDO,
    tocador: null,
    mudar: (mudanca) => {
      set(mudanca)
      gravarPreferenciaDaBarra(armazem, get())
    },
    setGesto: (gesto) => {
      const antes = get().gesto
      // O ponteiro anda a cada quadro: a tela só refaz quando o alvo muda.
      if (gesto === antes || (gesto !== null && antes !== null && gesto.perto === antes.perto && mesmoAlvo(gesto.sobre, antes.sobre))) return
      set({ gesto })
    },
    setTocando: (tocando) => {
      const antes = get().tocando
      if (antes.size === tocando.size && [...tocando].every((id) => antes.has(id))) return
      set({ tocando })
    },
    setTocador: (tocador) => set({ tocador }),
  }))
}

function armazemDoNavegador(): ArmazemDaBarra | null {
  try {
    // Só ler `localStorage` já lança em iframe sem permissão ou com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export const useBarraDoMestreStore = criarBarraDoMestreStore(armazemDoNavegador())
