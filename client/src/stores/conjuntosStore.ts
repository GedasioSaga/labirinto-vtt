import { isTauri } from '@tauri-apps/api/core'
import { create } from 'zustand'
import {
  CONJUNTOS_DE_VERSAO_NOVA,
  CONJUNTOS_NAO_LIDOS,
  conjuntoLido,
  conjuntoNovo,
  gravarConjuntos,
  lerConjuntos,
  TETO_DE_CONJUNTOS,
  type ConjuntoSalvo,
  type PecaDoConjunto,
} from '../conjuntos/conjuntosSalvos'

/**
 * "MEUS CONJUNTOS" na tela (22/12/2026, item 18), no molde do `meusPuzzlesStore`: é do app, fora do mapa e da aventura. A tela
 * muda na hora e o disco grava atrás; se a gravação falhar, a tela volta ao que o disco tem e o erro sobe para quem chamou.
 */
interface ConjuntosState {
  conjuntos: readonly ConjuntoSalvo[]
  aviso: string | null
  /** Há disco e o índice foi lido: só então a tela oferece salvar e apagar. */
  podeGravar: boolean
  recarregar: () => Promise<void>
  /** Devolve o id do conjunto novo; `null` = sem nome, sem peça que sirva ou no teto. */
  salvar: (nome: string, pecas: readonly PecaDoConjunto[]) => Promise<string | null>
  /** `false` = o conjunto não existe mais ou o nome é vazio. */
  renomear: (id: string, nome: string) => Promise<boolean>
  apagar: (id: string) => Promise<boolean>
}

export const useConjuntosStore = create<ConjuntosState>()((set, get) => {
  const gravar = async (proximos: readonly ConjuntoSalvo[]): Promise<void> => {
    if (!get().podeGravar) throw new Error(get().aviso === CONJUNTOS_DE_VERSAO_NOVA ? CONJUNTOS_DE_VERSAO_NOVA : CONJUNTOS_NAO_LIDOS)
    set({ conjuntos: proximos })
    try {
      await gravarConjuntos(proximos)
    } catch (erro) {
      await get().recarregar()
      throw erro
    }
  }

  return {
    conjuntos: [],
    aviso: null,
    podeGravar: false,

    recarregar: async () => {
      // Fora do aplicativo não há disco: a lista fica vazia, sem aviso de erro sobre o que nem é oferecido.
      if (!isTauri()) {
        set({ conjuntos: [], aviso: null, podeGravar: false })
        return
      }
      const { conjuntos, aviso, lido } = await lerConjuntos()
      set({ conjuntos, aviso, podeGravar: lido })
    },

    salvar: async (nome, pecas) => {
      const novo = conjuntoNovo(nome, pecas, new Date())
      if (novo === null || get().conjuntos.length >= TETO_DE_CONJUNTOS) return null
      await gravar([...get().conjuntos, novo])
      return novo.id
    },

    renomear: async (id, nome) => {
      const atual = get().conjuntos.find((conjunto) => conjunto.id === id)
      const mudado = atual === undefined ? null : conjuntoLido({ ...atual, nome })
      if (mudado === null) return false
      await gravar(get().conjuntos.map((conjunto) => (conjunto.id === id ? mudado : conjunto)))
      return true
    },

    apagar: async (id) => {
      const restantes = get().conjuntos.filter((conjunto) => conjunto.id !== id)
      if (restantes.length === get().conjuntos.length) return false
      await gravar(restantes)
      return true
    },
  }
})
