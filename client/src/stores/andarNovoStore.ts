import { create } from 'zustand'

/**
 * ANDAR NOVO: o padrão da escolha "Trazer as paredes do prédio" do botão
 * "Criar andar" da escada (pedido de 07/12/2026: "Ele herda e pergunta, além
 * de da para desligar nas configurações"). Mora na janela Configurações do
 * mapa, seção "Andar novo", e a escolha do painel da escada nasce com ele.
 * Preferência do APARELHO, como o "Chão leve" (`chaoLeveStore`): localStorage,
 * nunca no arquivo nem na rede. Nasce ligada, como o botão era antes.
 */

export const CHAVE_DO_ANDAR_NOVO = 'lb-andar-novo-paredes'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
export type ArmazemDoAndarNovo = Pick<Storage, 'getItem' | 'setItem'>

/** Storage bloqueado, vazio ou adulterado: ligada, e nada lança. */
export function lerTrazerParedes(armazem: ArmazemDoAndarNovo | null): boolean {
  if (armazem === null) return true
  try {
    return armazem.getItem(CHAVE_DO_ANDAR_NOVO) !== '0'
  } catch {
    return true
  }
}

/** Storage cheio ou bloqueado (aba anônima): a escolha vale só enquanto a página estiver aberta. */
export function gravarTrazerParedes(armazem: ArmazemDoAndarNovo | null, ligado: boolean): void {
  if (armazem === null) return
  try {
    armazem.setItem(CHAVE_DO_ANDAR_NOVO, ligado ? '1' : '0')
  } catch {
    // Sem persistência: segue com a escolha em memória.
  }
}

interface AndarNovoState {
  trazerParedes: boolean
  definir: (ligado: boolean) => void
}

/** Store com o armazém injetado, para o teste usar um dublê; o app usa `useAndarNovoStore`. */
export function criarAndarNovoStore(armazem: ArmazemDoAndarNovo | null) {
  return create<AndarNovoState>()((set) => ({
    trazerParedes: lerTrazerParedes(armazem),
    definir: (ligado) => {
      set({ trazerParedes: ligado })
      gravarTrazerParedes(armazem, ligado)
    },
  }))
}

function armazemDoNavegador(): ArmazemDoAndarNovo | null {
  try {
    // Só ler `localStorage` já lança em iframe sem permissão ou com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export const useAndarNovoStore = criarAndarNovoStore(armazemDoNavegador())

/** O rótulo da escolha, o mesmo no painel da escada e nas Configurações do mapa. */
export const ROTULO_TRAZER_PAREDES = 'Trazer as paredes do prédio'
