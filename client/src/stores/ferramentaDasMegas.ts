/** As escolhas da próxima megaestrutura. Só da tela: nada daqui é gravado nem vai à mesa. */
import { create } from 'zustand'
import { comOTipoDeMega, MEGA_DE_FABRICA } from '../regras/megaestruturas/escolhas'
import type { EscolhasDaMega, MegaNoMapa, TipoDeMega } from '../types/mapa/megaestruturas'

export const TETO_DA_SEMENTE_DA_MEGA = 1_000_000
export const sortearSemente = (): number => Math.floor(Math.random() * TETO_DA_SEMENTE_DA_MEGA)

interface FerramentaDasMegas {
  /** Sobe para a seção se abrir de fora (a busca do Objeto). */
  readonly pedido: number
  readonly escolhas: EscolhasDaMega
  /** O nome que ele escreveu; vazio = o que a semente der. */
  readonly nome: string
  /** A do mapa que as escolhas mudam. `null` = elas são de uma nova. */
  readonly mudando: string | null
  readonly abrirCom: (tipo: TipoDeMega) => void
  readonly trocarTipo: (tipo: TipoDeMega) => void
  readonly mudar: (muda: Partial<EscolhasDaMega>) => void
  readonly nomear: (nome: string) => void
  readonly sortearOutra: () => void
  readonly mudarAMega: (mega: MegaNoMapa) => void
  readonly largarAMega: () => void
}

/** Só as escolhas: o lugar, o nome e a lista de peças ficam nela. */
export function escolhasDaMega({ id: _id, nome: _nome, x: _x, y: _y, largura: _l, altura: _a, placa: _p, marca: _m, pecas: _q, piso: _andar, ...escolhas }: MegaNoMapa): EscolhasDaMega {
  return escolhas
}

export const useFerramentaDasMegas = create<FerramentaDasMegas>()((set) => ({
  pedido: 0,
  escolhas: { ...MEGA_DE_FABRICA, semente: sortearSemente() },
  nome: '',
  mudando: null,
  abrirCom: (tipo) => set((s) => ({ pedido: s.pedido + 1, mudando: null, escolhas: comOTipoDeMega(s.escolhas, tipo) })),
  trocarTipo: (tipo) => set((s) => ({ escolhas: comOTipoDeMega(s.escolhas, tipo) })),
  mudar: (muda) => set((s) => ({ escolhas: { ...s.escolhas, ...muda } })),
  nomear: (nome) => set({ nome }),
  sortearOutra: () => set((s) => ({ escolhas: { ...s.escolhas, semente: sortearSemente() } })),
  mudarAMega: (mega) => set({ mudando: mega.id, nome: mega.nome, escolhas: escolhasDaMega(mega) }),
  largarAMega: () => set((s) => ({ mudando: null, nome: '', escolhas: { ...s.escolhas, semente: sortearSemente() } })),
}))
