import { create } from 'zustand'

/**
 * COMO O MESTRE VÊ O ANDAR DE BAIXO ao editar um andar de cima (pedido de 23/12/2026: "mesmo tendo textura o andar de cima
 * fica sem nada"). Preferência DESTE computador, como o Chão leve (`chaoLeveStore`): mora no localStorage, não entra no
 * mapa nem no desfazer, e nunca vai pela rede. A tela da jogadora não a lê.
 */
export type ModoDoAndarDeBaixo = 'borrado' | 'nitido' | 'oculto'

/** Nítido: a queixa foi não ver nada embaixo. O que separa os dois andares é o de baixo ficar mais escuro e sem cor viva. */
export const MODO_PADRAO: ModoDoAndarDeBaixo = 'nitido'
export const CHAVE_DO_ANDAR_DE_BAIXO = 'lb-andar-de-baixo'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
type Armazem = Pick<Storage, 'getItem' | 'setItem'>

export function ehModoDoAndarDeBaixo(valor: string | null): valor is ModoDoAndarDeBaixo {
  return valor === 'borrado' || valor === 'nitido' || valor === 'oculto'
}

/** Storage bloqueado, vazio ou adulterado: Nítido, e nada lança. */
function ler(armazem: Armazem | null): ModoDoAndarDeBaixo {
  try {
    const valor = armazem?.getItem(CHAVE_DO_ANDAR_DE_BAIXO) ?? null
    return ehModoDoAndarDeBaixo(valor) ? valor : MODO_PADRAO
  } catch {
    return MODO_PADRAO
  }
}

interface EstadoDoAndarDeBaixo {
  modo: ModoDoAndarDeBaixo
  definir: (modo: ModoDoAndarDeBaixo) => void
}

/** Store com o armazém injetado, para o teste usar um dublê; o app usa `useAndarDeBaixoNoEditor`. */
export function criarAndarDeBaixoStore(armazem: Armazem | null) {
  return create<EstadoDoAndarDeBaixo>()((set) => ({
    modo: ler(armazem),
    definir: (modo) => {
      set({ modo })
      try {
        armazem?.setItem(CHAVE_DO_ANDAR_DE_BAIXO, modo)
      } catch {
        // Storage cheio ou bloqueado: a escolha vale só enquanto o programa estiver aberto.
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

export const useAndarDeBaixoNoEditor = criarAndarDeBaixoStore(armazemDoNavegador())
