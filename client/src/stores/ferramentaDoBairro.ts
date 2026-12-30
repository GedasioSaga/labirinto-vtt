import { create } from 'zustand'
import { ESCOLHAS_PADRAO, PALETA_PADRAO } from '../regras/cidade/gestos'
import { MURALHA_PADRAO, type MedidasDaMuralha } from '../regras/cidade/muralha'
import { MATERIAL_DA_RUA } from '../regras/cidade/ruas'
import type { EscolhasDoBairro, PaletaDoBairro } from '../types/mapa/cidade'

/** O modo da ferramenta, o que o próximo bairro, a próxima rua e a próxima muralha vão ter, o que está escolhido e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

/** A tecla de cada modo, com a ferramenta Bairro na mão. */
export const TECLA_DO_MODO: Readonly<Record<ModoDoBairro, number>> = { mover: 1, bairro: 2, rua: 3, muralha: 4, apagar: 5 }

export type ModoDoBairro = 'mover' | 'bairro' | 'rua' | 'muralha' | 'apagar'

export type EscolhidoNaCidade = { readonly tipo: 'bairro'; readonly id: number } | { readonly tipo: 'casa'; readonly n: number } | { readonly tipo: 'rua'; readonly id: string } | { readonly tipo: 'muralha'; readonly id: number }
  /** A ilha não tem número: é a que está neste ponto, em casas da grade da cidade. `bairro` = o que estava debaixo do clique. */
  | { readonly tipo: 'ilha'; readonly x: number; readonly y: number; readonly bairro?: number }

export interface RuaNova {
  /** Em casas da grade. */
  readonly largura: number
  readonly chao: string
}

interface FerramentaDoBairro {
  modo: ModoDoBairro
  escolhas: EscolhasDoBairro
  paleta: PaletaDoBairro
  ruaNova: RuaNova
  muralhaNova: MedidasDaMuralha
  escolhido: EscolhidoNaCidade | null
  /** O que o último gesto fez ("312 casas nasceram."); vazio = nada a dizer. */
  recado: string
  /** Uma conta em curso que passou do tempo de um piscar. */
  fazendo: boolean
  /** Um traço quina por quina está aberto. */
  riscando: boolean
  setModo: (modo: ModoDoBairro) => void
  setEscolhas: (muda: Partial<EscolhasDoBairro>) => void
  setPaleta: (paleta: PaletaDoBairro) => void
  setRuaNova: (muda: Partial<RuaNova>) => void
  setMuralhaNova: (muda: Partial<MedidasDaMuralha>) => void
  escolher: (escolhido: EscolhidoNaCidade | null) => void
  dizer: (recado: string) => void
  setFazendo: (fazendo: boolean) => void
  setRiscando: (riscando: boolean) => void
}

export const useFerramentaDoBairro = create<FerramentaDoBairro>((set) => ({
  // Em Mover o primeiro arrasto anda no mapa, e o cartão é o da cidade inteira.
  modo: 'mover',
  escolhas: { ...ESCOLHAS_PADRAO },
  paleta: PALETA_PADRAO,
  ruaNova: { largura: 3, chao: MATERIAL_DA_RUA },
  muralhaNova: MURALHA_PADRAO,
  escolhido: null,
  recado: '',
  fazendo: false,
  riscando: false,
  // Pegar outro modo volta ao cartão dele: o do que estava escolhido ficaria por cima.
  setModo: (modo) => set({ modo, escolhido: null, recado: '' }),
  setEscolhas: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda } })),
  setPaleta: (paleta) => set({ paleta }),
  setRuaNova: (muda) => set((s) => ({ ruaNova: { ...s.ruaNova, ...muda } })),
  setMuralhaNova: (muda) => set((s) => ({ muralhaNova: { ...s.muralhaNova, ...muda } })),
  escolher: (escolhido) => set({ escolhido, recado: '' }),
  dizer: (recado) => set({ recado }),
  setFazendo: (fazendo) => set({ fazendo }),
  setRiscando: (riscando) => set({ riscando }),
}))
