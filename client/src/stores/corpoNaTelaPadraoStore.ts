import { create } from 'zustand'
import type { Adventure } from '../lib/adventure'
import { lerCorpoNaTela, type CorpoNaTela } from '../regras/corpoNaTela'

/**
 * O CORPO NA TELA LIGADO POR PADRÃO (pedido de 24/12/2026: "poderia ter uma opção de ligar por padrão"). As escolhas que o
 * mestre guardou NESTE computador (localStorage, nunca no arquivo nem na rede). Valem na leitura, para toda aventura que
 * ainda não escolheu as dela: abrir não muda a aventura, não acende "não salvo", e esquecer o padrão volta ao de fábrica.
 */
export const CHAVE_DO_CORPO_POR_PADRAO = 'lb-corpo-na-tela-padrao'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
type Armazem = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>

/** Storage bloqueado, vazio ou adulterado: sem padrão, e nada lança. */
function ler(armazem: Armazem | null): CorpoNaTela | null {
  try {
    const cru: unknown = JSON.parse(armazem?.getItem(CHAVE_DO_CORPO_POR_PADRAO) ?? 'null')
    return lerCorpoNaTela(cru)
  } catch {
    return null
  }
}

interface EstadoDoCorpoPorPadrao {
  /** `null` = o de fábrica: tudo desligado. */
  padrao: CorpoNaTela | null
  guardar: (corpo: CorpoNaTela) => void
  esquecer: () => void
}

/** Store com o armazém injetado, para o teste reabrir o programa; o app usa `useCorpoPorPadrao`. */
export function criarCorpoPorPadraoStore(armazem: Armazem | null) {
  const gravar = (acao: (armazem: Armazem) => void) => {
    try {
      if (armazem !== null) acao(armazem)
    } catch {
      // Storage cheio ou bloqueado: a escolha vale só enquanto o programa estiver aberto.
    }
  }
  return create<EstadoDoCorpoPorPadrao>()((set) => ({
    padrao: ler(armazem),
    guardar: (corpo) => {
      set({ padrao: corpo })
      gravar((a) => a.setItem(CHAVE_DO_CORPO_POR_PADRAO, JSON.stringify(corpo)))
    },
    esquecer: () => {
      set({ padrao: null })
      gravar((a) => a.removeItem(CHAVE_DO_CORPO_POR_PADRAO))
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

export const useCorpoPorPadrao = criarCorpoPorPadraoStore(armazemDoNavegador())

/** O corpo na tela que vale nesta aventura (ou no mapa solto, `null`): o dela, se ela escolheu; senão o padrão. */
export function corpoNaTelaQueVale(aventura: Pick<Adventure, 'corpoNaTela'> | null, padrao = useCorpoPorPadrao.getState().padrao): CorpoNaTela | undefined {
  return aventura?.corpoNaTela ?? padrao ?? undefined
}
