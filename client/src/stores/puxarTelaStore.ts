import { create } from 'zustand'
import { ehNumeroFinito, isRecord } from '../lib/fio/validar'
import { CASAS_DA_PUXADA } from '../net/protocoloDaPuxada'

/**
 * PUXAR A TELA (22/12/2026, item 36): a força da puxada. É preferência do APARELHO do mestre, como o som
 * (`somStore`): mora no localStorage dele, e à mesa só vai o número de casas, junto de cada puxada.
 */
export interface PreferenciaDaPuxada {
  /** Ligado, a tela de quem é puxado mostra `casas` em volta do ponto. Desligado, fica no zoom de cada um. */
  aproximar: boolean
  /** Quantas casas cabem no lado menor da tela dele (inteiro, `CASAS_DA_PUXADA`). */
  casas: number
}

export const PREFERENCIA_DA_PUXADA_PADRAO: PreferenciaDaPuxada = { aproximar: false, casas: 16 }
export const CHAVE_DA_PREFERENCIA_DA_PUXADA = 'lb-puxar-tela'
/** As pontas da barra: as mesmas que a página de quem joga aceita. */
export const LIMITES_DAS_CASAS = CASAS_DA_PUXADA

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
export type ArmazemDaPuxada = Pick<Storage, 'getItem' | 'setItem'>

function limitarCasas(casas: number): number {
  return Math.min(LIMITES_DAS_CASAS.maximo, Math.max(LIMITES_DAS_CASAS.minimo, Math.round(casas)))
}

/** Storage bloqueado, vazio ou adulterado: cada campo torto volta ao padrão, e nada lança. */
export function lerPreferenciaDaPuxada(armazem: ArmazemDaPuxada | null): PreferenciaDaPuxada {
  let dado: unknown = null
  try {
    dado = JSON.parse(armazem?.getItem(CHAVE_DA_PREFERENCIA_DA_PUXADA) ?? 'null')
  } catch {
    // JSON quebrado ou storage bloqueado: vale o padrão.
  }
  if (!isRecord(dado)) return { ...PREFERENCIA_DA_PUXADA_PADRAO }
  const { aproximar, casas } = dado
  return {
    aproximar: typeof aproximar === 'boolean' ? aproximar : PREFERENCIA_DA_PUXADA_PADRAO.aproximar,
    casas: ehNumeroFinito(casas) ? limitarCasas(casas) : PREFERENCIA_DA_PUXADA_PADRAO.casas,
  }
}

interface PuxarTelaState extends PreferenciaDaPuxada {
  setAproximar: (aproximar: boolean) => void
  /** Fora da faixa é limitado; o que não é número é ignorado. */
  setCasas: (casas: number) => void
}

/** Store com o armazém injetado, para o teste usar um dublê; o app usa `usePuxarTelaStore`. */
export function criarPuxarTelaStore(armazem: ArmazemDaPuxada | null) {
  return create<PuxarTelaState>()((set, get) => {
    function gravar(): void {
      const { aproximar, casas } = get()
      try {
        armazem?.setItem(CHAVE_DA_PREFERENCIA_DA_PUXADA, JSON.stringify({ aproximar, casas }))
      } catch {
        // Storage cheio ou bloqueado: a escolha vale só enquanto o app estiver aberto.
      }
    }
    return {
      ...lerPreferenciaDaPuxada(armazem),
      setAproximar: (aproximar) => {
        set({ aproximar })
        gravar()
      },
      setCasas: (casas) => {
        if (!Number.isFinite(casas)) return
        set({ casas: limitarCasas(casas) })
        gravar()
      },
    }
  })
}

function armazemDoNavegador(): ArmazemDaPuxada | null {
  try {
    // Só ler `localStorage` já lança em iframe sem permissão ou com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export const usePuxarTelaStore = criarPuxarTelaStore(armazemDoNavegador())
