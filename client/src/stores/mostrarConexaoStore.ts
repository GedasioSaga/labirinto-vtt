import { create } from 'zustand'

/**
 * MOSTRAR A CONEXÃO DE CADA JOGADOR no Grupo (22/12/2026, item 38). Preferência DESTE computador, como o andar de baixo
 * (`andarDeBaixoNoEditorStore`): mora no localStorage do mestre e nunca vai pela rede. Nasce ligada. Desligada, só a tela
 * muda: a página continua medindo, e ligar de novo mostra o número na hora.
 */
export const CHAVE_DA_CONEXAO_NO_GRUPO = 'lb-conexao-no-grupo'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
type Armazem = Pick<Storage, 'getItem' | 'setItem'>

/** Storage bloqueado, vazio ou adulterado: ligada, e nada lança. */
function ler(armazem: Armazem | null): boolean {
  try {
    return armazem?.getItem(CHAVE_DA_CONEXAO_NO_GRUPO) !== '0'
  } catch {
    return true
  }
}

interface EstadoDeMostrarConexao {
  mostra: boolean
  definir: (mostra: boolean) => void
}

/** Store com o armazém injetado, para o teste reabrir o programa; o app usa `useMostrarConexao`. */
export function criarMostrarConexaoStore(armazem: Armazem | null) {
  return create<EstadoDeMostrarConexao>()((set) => ({
    mostra: ler(armazem),
    definir: (mostra) => {
      set({ mostra })
      try {
        armazem?.setItem(CHAVE_DA_CONEXAO_NO_GRUPO, mostra ? '1' : '0')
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

export const useMostrarConexao = criarMostrarConexaoStore(armazemDoNavegador())
