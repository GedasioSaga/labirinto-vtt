import { create } from 'zustand'
import { AJUSTES_DE_FABRICA, lerAjustesDaNarracao, type AjustesDaNarracao } from '../regras/narracao'

/**
 * A NARRAÇÃO NA TELA, no app do mestre (26/12/2026): a última escolha do "Mostrar na tela" e o tamanho da letra, o tempo e o som
 * da frase. São do computador do mestre, como o som, e valem para as mesas dele.
 */
export const CHAVE_DA_NARRACAO = 'lb-narracao-na-tela'

interface Guardado {
  mostrar: boolean
  ajustes: AjustesDaNarracao
}

/** Storage bloqueado, vazio ou torto: ligada, com os ajustes de fábrica. */
function ler(): Guardado {
  try {
    const guardado: unknown = JSON.parse(localStorage.getItem(CHAVE_DA_NARRACAO) ?? '{}')
    const mostrar = !(typeof guardado === 'object' && guardado !== null && 'mostrar' in guardado && guardado.mostrar === false)
    return { mostrar, ajustes: lerAjustesDaNarracao(guardado) }
  } catch {
    return { mostrar: true, ajustes: AJUSTES_DE_FABRICA }
  }
}

function guardar({ mostrar, ajustes }: Guardado): void {
  try {
    localStorage.setItem(CHAVE_DA_NARRACAO, JSON.stringify({ mostrar, ...ajustes }))
  } catch {
    // Sem persistência: a escolha vale enquanto o app estiver aberto.
  }
}

interface NarracaoState extends Guardado {
  definirMostrar: (mostrar: boolean) => void
  mudar: (parte: Partial<AjustesDaNarracao>) => void
}

export const useNarracaoStore = create<NarracaoState>()((set, get) => ({
  ...ler(),
  definirMostrar: (mostrar) => {
    set({ mostrar })
    guardar(get())
  },
  mudar: (parte) => {
    set((antes) => ({ ajustes: lerAjustesDaNarracao({ ...antes.ajustes, ...parte }) }))
    guardar(get())
  },
}))
