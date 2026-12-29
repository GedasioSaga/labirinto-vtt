import { create } from 'zustand'

/**
 * AVISAR QUANDO ALGO SAIR DO MAPA (E08): a chave do aviso curto do arrasto. Preferência DESTE computador, como o visual
 * novo (`visualNovoSempreStore.ts`): localStorage, nunca no arquivo nem na rede. Nasce ligada. O aviso de diminuir o
 * mapa e a lista não dependem dela.
 */
const CHAVE = 'lb-avisar-fora-do-mapa'

type Armazem = Pick<Storage, 'getItem' | 'setItem'>

/** Só ler `localStorage` já lança com o dado do site bloqueado: ligada, e nada lança. */
function armazemDoNavegador(): Armazem | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

function ler(armazem: Armazem | null): boolean {
  try {
    return armazem?.getItem(CHAVE) !== '0'
  } catch {
    return true
  }
}

interface EstadoDoAvisar {
  ligado: boolean
  definir: (ligado: boolean) => void
}

export const useAvisarForaDoMapa = create<EstadoDoAvisar>()((set) => ({
  ligado: ler(armazemDoNavegador()),
  definir: (ligado) => {
    set({ ligado })
    try {
      armazemDoNavegador()?.setItem(CHAVE, ligado ? '1' : '0')
    } catch {
      // Storage cheio ou bloqueado: a escolha vale só enquanto o programa estiver aberto.
    }
  },
}))
