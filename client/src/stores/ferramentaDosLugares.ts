/** As escolhas do próximo lugar pronto. Só da tela: nada daqui é gravado nem vai à mesa. */
import { create } from 'zustand'
import type { EscolhasDoLugar, TipoDeLugar } from '../types/mapa/lugares'

export const TETO_DA_SEMENTE_DO_LUGAR = 1_000_000
const sortear = (): number => Math.floor(Math.random() * TETO_DA_SEMENTE_DO_LUGAR)

interface FerramentaDosLugares {
  /** Sobe para a seção se abrir de fora (a busca do Objeto). */
  readonly pedido: number
  readonly escolhas: EscolhasDoLugar
  /** O nome que ele escreveu; vazio = o que a semente der. */
  readonly nome: string
  /** O lugar do mapa com o cartão aberto na lista. */
  readonly escolhido: string | null
  /** O que aconteceu no último gesto, embaixo dos botões. */
  readonly recado: string
  readonly escolher: (id: string | null) => void
  readonly dizer: (recado: string) => void
  /** Abre a seção, sem mudar as escolhas. */
  readonly abrir: () => void
  readonly abrirCom: (tipo: TipoDeLugar) => void
  readonly mudar: (muda: Partial<EscolhasDoLugar>) => void
  readonly nomear: (nome: string) => void
  readonly sortearOutra: () => void
}

export const useFerramentaDosLugares = create<FerramentaDosLugares>()((set) => ({
  pedido: 0,
  escolhas: { tipo: 'parque', tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'media', semente: sortear() },
  nome: '',
  escolhido: null,
  recado: '',
  escolher: (escolhido) => set({ escolhido }),
  dizer: (recado) => set({ recado }),
  abrir: () => set((s) => ({ pedido: s.pedido + 1 })),
  abrirCom: (tipo) => set((s) => ({ pedido: s.pedido + 1, escolhas: { ...s.escolhas, tipo } })),
  mudar: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda } })),
  nomear: (nome) => set({ nome }),
  sortearOutra: () => set((s) => ({ escolhas: { ...s.escolhas, semente: sortear() } })),
}))
