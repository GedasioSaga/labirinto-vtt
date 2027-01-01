import { create } from 'zustand'
import { ESCOLHAS_PADRAO, PALETA_PADRAO } from '../regras/cidade/gestos'
import { JEITO_DA_CLASSE } from '../regras/cidade/imperio/estilos'
import { PINCEL_DO_MAR, type PuxarABeira } from '../regras/cidade/mar/acomodar'
import { FEITIOS_DO_CAIS, type FeitioDoCais } from '../regras/cidade/mar/travessias'
import { MURALHA_PADRAO, type MedidasDaMuralha } from '../regras/cidade/muralha'
import type { QualPeca } from '../regras/cidade/pecasDaPraca'
import { MATERIAL_DA_RUA } from '../regras/cidade/ruas'
import type { EscolhasDoBairro, PaletaDoBairro } from '../types/mapa/cidade'
import type { ClasseDoBairro, TipoDoMonumento } from '../types/mapa/imperio'

/** O modo da ferramenta, o que o próximo bairro, a próxima rua e a próxima muralha vão ter, o que está escolhido e o recado do cartão. Preferência da mão, fora do mapa e do desfazer. */

/** A tecla de cada modo, com a ferramenta Bairro na mão. */
export const TECLA_DO_MODO: Readonly<Record<ModoDoBairro, number>> = { mover: 1, bairro: 2, rua: 3, muralha: 4, apagar: 5, cais: 6, agua: 7, monumento: 8 }

/** O Cais e a Água só existem na cidade com mar (`SO_COM_MAR`). */
export type ModoDoBairro = 'mover' | 'bairro' | 'rua' | 'muralha' | 'apagar' | 'cais' | 'agua' | 'monumento'
export const SO_COM_MAR: ReadonlySet<ModoDoBairro> = new Set<ModoDoBairro>(['cais', 'agua'])

export type EscolhidoNaCidade = { readonly tipo: 'bairro'; readonly id: number } | { readonly tipo: 'casa'; readonly n: number } | { readonly tipo: 'rua'; readonly id: string } | { readonly tipo: 'muralha'; readonly id: number }
  | { readonly tipo: 'monumento'; readonly id: number } | { readonly tipo: 'moinho'; readonly id: number }
  /** O rio ou o lago da cidade, pelo clique da Selecionar. */
  | { readonly tipo: 'agua'; readonly id: string }
  /** Uma peça pintada na praça do bairro. */
  | { readonly tipo: 'peca'; readonly bairro: number; readonly qual: QualPeca }
  /** A ilha não tem número: é a que está neste ponto, em casas da grade da cidade. `bairro` = o que estava debaixo do clique. */
  | { readonly tipo: 'ilha'; readonly x: number; readonly y: number; readonly bairro?: number }

export interface RuaNova {
  /** Em casas da grade. */
  readonly largura: number
  readonly chao: string
}

/** O que o modo Cais põe. Cada um guarda a largura dele, em casas da grade. */
export interface CaisNovo {
  readonly oQue: FeitioDoCais | 'farol'
  readonly larguras: Readonly<Record<FeitioDoCais, number>>
}
export type AguaNova = Pick<PuxarABeira, 'faz' | 'jeito' | 'tamanho' | 'beira'>

interface FerramentaDoBairro {
  modo: ModoDoBairro
  escolhas: EscolhasDoBairro
  paleta: PaletaDoBairro
  ruaNova: RuaNova
  muralhaNova: MedidasDaMuralha
  caisNovo: CaisNovo
  aguaNova: AguaNova
  /** Na capital: quem mora no próximo bairro. */
  classeNova: ClasseDoBairro
  /** O que o modo Monumento põe no clique. */
  monumentoNovo: TipoDoMonumento
  /** O telhado do monumento escolhido está aberto só para o mestre olhar dentro. */
  verPorDentro: boolean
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
  setCaisNovo: (muda: Partial<CaisNovo>) => void
  setAguaNova: (muda: Partial<AguaNova>) => void
  /** O próximo bairro com o jeito desta classe: as réguas vão para o dela. */
  setClasseNova: (classe: ClasseDoBairro) => void
  setMonumentoNovo: (qual: TipoDoMonumento) => void
  setVerPorDentro: (sim: boolean) => void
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
  caisNovo: { oQue: 'cais', larguras: { cais: FEITIOS_DO_CAIS.cais.largura, pier: FEITIOS_DO_CAIS.pier.largura, quebramar: FEITIOS_DO_CAIS.quebramar.largura } },
  aguaNova: { faz: 'agua', jeito: 'pincel', tamanho: PINCEL_DO_MAR.padrao, beira: 'praia' },
  classeNova: 'artesaos',
  monumentoNovo: 'templo',
  verPorDentro: false,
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
  setCaisNovo: (muda) => set((s) => ({ caisNovo: { ...s.caisNovo, ...muda } })),
  setAguaNova: (muda) => set((s) => ({ aguaNova: { ...s.aguaNova, ...muda } })),
  setClasseNova: (classeNova) => set((s) => ({ classeNova, escolhas: { ...s.escolhas, ...JEITO_DA_CLASSE[classeNova] } })),
  setMonumentoNovo: (monumentoNovo) => set({ monumentoNovo }),
  setVerPorDentro: (verPorDentro) => set({ verPorDentro }),
  escolher: (escolhido) => set({ escolhido, recado: '' }),
  dizer: (recado) => set({ recado }),
  setFazendo: (fazendo) => set({ fazendo }),
  setRiscando: (riscando) => set({ riscando }),
}))
