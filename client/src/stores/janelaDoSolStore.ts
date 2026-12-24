import { create } from 'zustand'

/**
 * A JANELA "SOL E SOMBRA" (24/12/2026): se está aberta e onde o mestre a deixou. O lugar é uma preferência DESTE
 * computador (localStorage, nunca no arquivo nem na rede). Quem desenha é `components/sol/JanelaDoSol.tsx`.
 */
export const CHAVE_DO_LUGAR_DA_JANELA_DO_SOL = 'lb-janela-do-sol'

interface Lugar {
  x: number
  y: number
}

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
type Armazem = Pick<Storage, 'getItem' | 'setItem'>

/** Vazio, torto ou bloqueado: sem lugar, e a janela abre ao lado de quem a chamou. */
function lerLugar(armazem: Armazem | null): Lugar | null {
  try {
    const cru: unknown = JSON.parse(armazem?.getItem(CHAVE_DO_LUGAR_DA_JANELA_DO_SOL) ?? 'null')
    if (typeof cru !== 'object' || cru === null || !('x' in cru) || !('y' in cru)) return null
    const { x, y } = cru
    return typeof x === 'number' && typeof y === 'number' && Number.isFinite(x) && Number.isFinite(y) ? { x, y } : null
  } catch {
    return null
  }
}

interface EstadoDaJanelaDoSol {
  aberta: boolean
  lugar: Lugar | null
  /** A última abertura ou fechada veio do teclado: troca na hora, sem movimento. */
  peloTeclado: boolean
  abrir: (peloTeclado?: boolean) => void
  fechar: (peloTeclado?: boolean) => void
  guardarLugar: (lugar: Lugar) => void
}

/** Store com o armazém injetado, para o teste reabrir o programa; o app usa `useJanelaDoSol`. */
export function criarJanelaDoSolStore(armazem: Armazem | null) {
  return create<EstadoDaJanelaDoSol>()((set) => ({
    aberta: false,
    lugar: lerLugar(armazem),
    peloTeclado: false,
    abrir: (peloTeclado = false) => set({ aberta: true, peloTeclado }),
    fechar: (peloTeclado = false) => set({ aberta: false, peloTeclado }),
    guardarLugar: (lugar) => {
      set({ lugar })
      try {
        armazem?.setItem(CHAVE_DO_LUGAR_DA_JANELA_DO_SOL, JSON.stringify(lugar))
      } catch {
        // Storage cheio ou bloqueado: o lugar vale só enquanto o programa estiver aberto.
      }
    },
  }))
}

function armazemDoNavegador(): Armazem | null {
  try {
    // Só ler `localStorage` já lança com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export const useJanelaDoSol = criarJanelaDoSolStore(armazemDoNavegador())
