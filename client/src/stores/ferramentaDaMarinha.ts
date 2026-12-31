/** As escolhas da próxima base da Marinha. Só da tela: nada daqui é gravado nem vai à mesa. */
import { create } from 'zustand'
import { comOTipo, ESCOLHAS_DE_FABRICA } from '../regras/marinha/escolhas'
import type { BaseNoMapa, EscolhasDaBase, TipoDeBase } from '../types/mapa/marinha'

export const TETO_DA_SEMENTE_DA_BASE = 1_000_000
const sortear = (): number => Math.floor(Math.random() * TETO_DA_SEMENTE_DA_BASE)

interface FerramentaDaMarinha {
  /** Sobe para a seção se abrir de fora (a busca do Objeto). */
  readonly pedido: number
  readonly escolhas: EscolhasDaBase
  /** O nome que ele escreveu; vazio = o que a semente der. */
  readonly nome: string
  /** A base do mapa que as escolhas mudam. `null` = elas são de uma base nova. */
  readonly mudando: string | null
  readonly abrirCom: (tipo: TipoDeBase) => void
  readonly trocarTipo: (tipo: TipoDeBase) => void
  readonly mudar: (muda: Partial<EscolhasDaBase>) => void
  readonly nomear: (nome: string) => void
  readonly sortearOutra: () => void
  readonly mudarABase: (base: BaseNoMapa) => void
  readonly largarABase: () => void
}

/** Só as escolhas: o lugar, o nome e a lista de peças ficam na base. */
export function escolhasDaBase({ id: _id, nome: _nome, x: _x, y: _y, largura: _l, altura: _a, placa: _p, marca: _m, pecas: _q, piso: _andar, ...escolhas }: BaseNoMapa): EscolhasDaBase {
  return escolhas
}

export const useFerramentaDaMarinha = create<FerramentaDaMarinha>()((set) => ({
  pedido: 0,
  escolhas: { ...ESCOLHAS_DE_FABRICA, semente: sortear() },
  nome: '',
  mudando: null,
  abrirCom: (tipo) => set((s) => ({ pedido: s.pedido + 1, mudando: null, escolhas: comOTipo(s.escolhas, tipo) })),
  trocarTipo: (tipo) => set((s) => ({ escolhas: comOTipo(s.escolhas, tipo) })),
  mudar: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda } })),
  nomear: (nome) => set({ nome }),
  sortearOutra: () => set((s) => ({ escolhas: { ...s.escolhas, semente: sortear() } })),
  mudarABase: (base) => set({ mudando: base.id, nome: base.nome, escolhas: escolhasDaBase(base) }),
  largarABase: () => set((s) => ({ mudando: null, nome: '', escolhas: { ...s.escolhas, semente: sortear() } })),
}))
