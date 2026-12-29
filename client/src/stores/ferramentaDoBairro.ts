import { create } from 'zustand'
import { ESCOLHAS_PADRAO, PALETA_PADRAO } from '../regras/cidade/gestos'
import type { EscolhasDoBairro, PaletaDoBairro } from '../types/mapa/cidade'

/** O que o próximo bairro contornado vai ter, o que está escolhido e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

export type EscolhidoNaCidade = { readonly tipo: 'bairro'; readonly id: number } | { readonly tipo: 'casa'; readonly n: number }

interface FerramentaDoBairro {
  escolhas: EscolhasDoBairro
  paleta: PaletaDoBairro
  escolhido: EscolhidoNaCidade | null
  /** O que o último gesto fez ("312 casas nasceram."); vazio = nada a dizer. */
  recado: string
  /** Uma conta em curso que passou do tempo de um piscar. */
  fazendo: boolean
  setEscolhas: (muda: Partial<EscolhasDoBairro>) => void
  setPaleta: (paleta: PaletaDoBairro) => void
  escolher: (escolhido: EscolhidoNaCidade | null) => void
  dizer: (recado: string) => void
  setFazendo: (fazendo: boolean) => void
}

export const useFerramentaDoBairro = create<FerramentaDoBairro>((set) => ({
  escolhas: { ...ESCOLHAS_PADRAO },
  paleta: PALETA_PADRAO,
  escolhido: null,
  recado: '',
  fazendo: false,
  setEscolhas: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda } })),
  setPaleta: (paleta) => set({ paleta }),
  escolher: (escolhido) => set({ escolhido, recado: '' }),
  dizer: (recado) => set({ recado }),
  setFazendo: (fazendo) => set({ fazendo }),
}))
