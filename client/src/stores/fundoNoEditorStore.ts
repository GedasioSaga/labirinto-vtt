import { create } from 'zustand'
import type { MapData } from '../types/map'

/**
 * O FUNDO DA CENA no mapa do mestre (26/12/2026): mostrar ou esconder enquanto ele edita. Preferência DESTE computador, como
 * o andar de baixo (`andarDeBaixoNoEditorStore`): mora no localStorage, não entra no mapa nem no desfazer, e nunca vai pela
 * rede. A tela da jogadora não a lê: para ela vale o fundo da cena.
 */
export const CHAVE_DO_FUNDO_NO_EDITOR = 'lb-fundo-no-editor'
const ESCONDIDO = 'escondido'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
type Armazem = Pick<Storage, 'getItem' | 'setItem'>

/** Storage bloqueado, vazio ou adulterado: mostra, e nada lança. */
function ler(armazem: Armazem | null): boolean {
  try {
    return armazem?.getItem(CHAVE_DO_FUNDO_NO_EDITOR) !== ESCONDIDO
  } catch {
    return true
  }
}

interface EstadoDoFundoNoEditor {
  mostrar: boolean
  definir: (mostrar: boolean) => void
}

/** Store com o armazém injetado, para o teste usar um dublê; o app usa `useFundoNoEditor`. */
export function criarFundoNoEditorStore(armazem: Armazem | null) {
  return create<EstadoDoFundoNoEditor>()((set) => ({
    mostrar: ler(armazem),
    definir: (mostrar) => {
      set({ mostrar })
      try {
        armazem?.setItem(CHAVE_DO_FUNDO_NO_EDITOR, mostrar ? 'mostra' : ESCONDIDO)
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

export const useFundoNoEditor = criarFundoNoEditorStore(armazemDoNavegador())

/** O desenho do fundo está sendo pintado agora (os do mapa inteiro levam alguns segundos). Só desta sessão: o painel avisa enquanto dura. */
export const useFundoSendoPintado = create<{ pintando: boolean }>()(() => ({ pintando: false }))

/** O fundo da cena está à vista no mapa do mestre: a cena tem um, ligado, e ele não o escondeu. */
export const fundoNoMapaDoMestre = (fora: MapData['ladoDeFora']): boolean => fora !== undefined && fora.desligado !== true && useFundoNoEditor.getState().mostrar
