import { create } from 'zustand'

/**
 * MUDAR A VIDA NA FICHA (22/12/2026, item 34): com a ficha escolhida, o campo do lado dela muda a vida sem abrir o painel.
 * Preferência do APARELHO do mestre, como o chão leve (`chaoLeveStore`): mora no localStorage e nunca vai pela rede.
 * Nasce ligada; quem não gosta desliga em Preferências.
 */
export const CHAVE_DA_VIDA_NA_FICHA = 'lb-vida-na-ficha'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
export type ArmazemDaVidaNaFicha = Pick<Storage, 'getItem' | 'setItem'>

/** Storage bloqueado, vazio ou adulterado: ligada, e nada lança. */
export function lerVidaNaFicha(armazem: ArmazemDaVidaNaFicha | null): boolean {
  if (armazem === null) return true
  try {
    return armazem.getItem(CHAVE_DA_VIDA_NA_FICHA) !== '0'
  } catch {
    return true
  }
}

function gravar(armazem: ArmazemDaVidaNaFicha | null, ligada: boolean): void {
  if (armazem === null) return
  try {
    armazem.setItem(CHAVE_DA_VIDA_NA_FICHA, ligada ? '1' : '0')
  } catch {
    // Sem persistência: segue com a escolha em memória.
  }
}

function armazemDoNavegador(): ArmazemDaVidaNaFicha | null {
  try {
    // Só ler `localStorage` já lança com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

interface VidaNaFichaState {
  ligada: boolean
  definir: (ligada: boolean) => void
}

export const useVidaNaFichaStore = create<VidaNaFichaState>()((set) => ({
  ligada: lerVidaNaFicha(armazemDoNavegador()),
  definir: (ligada) => {
    set({ ligada })
    gravar(armazemDoNavegador(), ligada)
  },
}))
