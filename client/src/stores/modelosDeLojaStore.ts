import { isTauri } from '@tauri-apps/api/core'
import { create } from 'zustand'
import { gravarModelos, lerModelos, modeloLido, MODELOS_MAX, MODELOS_NAO_LIDOS, type ModeloDeLoja } from '../loja/modelos/modelosSalvos'
import type { LojaDoMestre } from '../types/mapa/loja'

/** Os modelos de loja na tela, no molde de `conjuntosStore`: a tela muda na hora e o disco grava atrás; falhou, volta ao que o disco tem. */
interface ModelosState {
  modelos: readonly ModeloDeLoja[]
  aviso: string | null
  podeGravar: boolean
  recarregar: () => Promise<void>
  /** `null` = sem nome ou no teto de modelos. */
  guardar: (nome: string, loja: LojaDoMestre) => Promise<ModeloDeLoja | null>
  apagar: (id: string) => Promise<void>
}

export const useModelosDeLojaStore = create<ModelosState>()((set, get) => {
  const gravar = async (modelos: readonly ModeloDeLoja[]): Promise<void> => {
    if (!get().podeGravar) throw new Error(get().aviso ?? MODELOS_NAO_LIDOS)
    set({ modelos })
    try {
      await gravarModelos(modelos)
    } catch (erro) {
      await get().recarregar()
      throw erro
    }
  }
  return {
    modelos: [],
    aviso: null,
    podeGravar: false,
    recarregar: async () => {
      // Fora do aplicativo não há disco: a lista fica vazia, sem aviso de erro sobre o que nem é oferecido.
      if (!isTauri()) return
      const { modelos, aviso, lido } = await lerModelos()
      set({ modelos, aviso, podeGravar: lido })
    },
    guardar: async (nome, loja) => {
      const novo = modeloLido({ id: `loja_${crypto.randomUUID()}`, nome, loja })
      if (novo === null || get().modelos.length >= MODELOS_MAX) return null
      await gravar([novo, ...get().modelos])
      return novo
    },
    apagar: (id) => gravar(get().modelos.filter((modelo) => modelo.id !== id)),
  }
})
