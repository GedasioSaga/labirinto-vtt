import { create } from 'zustand'
import type { TiroNaTela } from '../lib/canhao/desenhoDoTiro'
import type { QuemNoCanhao } from '../net/canhaoNoHost'

/**
 * O CANHÃO DA SESSÃO DO MESTRE (ideia 18): qual canhão está na mão dele, os tiros que o palco desenha e as cartas dos
 * tiros (o dano proposto, que só vale quando o mestre aplica). Nada daqui vai ao mapa nem ao arquivo: o que grava é
 * `stores/mapa/fatiaDoCanhao.ts` (o canhão da peça e o dano aplicado, com Ctrl+Z).
 */
export interface AtingidoNaCarta {
  readonly id: string
  readonly nome: string
  readonly dano: number
  /** A ficha não tem barra de vida: o "Aplicar" não mexe nela. */
  readonly semBarra: boolean
}

export interface CartaDoTiro {
  readonly id: string
  readonly titulo: string
  readonly atingidos: readonly AtingidoNaCarta[]
  readonly estado: 'pendente' | 'aplicado' | 'nao-vale'
}

/** Quantas cartas ficam na tela (`TIROS_NA_CARTA` do protótipo). */
export const CARTAS_MAX = 3
const TIROS_MAX = 24

interface EstadoDoCanhao {
  /** O id da peça-canhão na mão do mestre, ou `null`. */
  pegado: string | null
  /** `performance.now()` de quando pegou (a volta de entrada da mira). */
  pegadoEm: number
  tiros: TiroNaTela[]
  cartas: CartaDoTiro[]
  /** As jogadoras em cada canhão agora, ditas pela sessão. */
  quemUsa: readonly QuemNoCanhao[]
  mudouQuemUsa: (quem: readonly QuemNoCanhao[]) => void
  /** Tira a jogadora do canhão. Quem liga à ponte é o `doApp/canhaoNoEditor.tsx`. */
  tirar: (peca: string) => void
  /** O canhão que está com uma jogadora não vem para a mão do mestre: ele a tira primeiro. */
  pegar: (id: string) => void
  largar: () => void
  lancar: (tiro: TiroNaTela) => void
  abrirCarta: (carta: CartaDoTiro) => void
  marcarCarta: (id: string, estado: CartaDoTiro['estado']) => void
  fecharCarta: (id: string) => void
}

export const useCanhaoStore = create<EstadoDoCanhao>((set) => ({
  pegado: null,
  pegadoEm: 0,
  tiros: [],
  cartas: [],
  quemUsa: [],
  mudouQuemUsa: (quem) => set({ quemUsa: quem }),
  tirar: () => undefined,
  pegar: (id) => set((s) => (s.quemUsa.some((q) => q.peca === id) ? s : { pegado: id, pegadoEm: performance.now() })),
  largar: () => set({ pegado: null }),
  lancar: (tiro) => set((s) => ({ tiros: [...s.tiros, tiro].slice(-TIROS_MAX) })),
  abrirCarta: (carta) => set((s) => ({ cartas: [carta, ...s.cartas.filter((c) => c.id !== carta.id)].slice(0, CARTAS_MAX) })),
  marcarCarta: (id, estado) => set((s) => ({ cartas: s.cartas.map((c) => (c.id === id ? { ...c, estado } : c)) })),
  fecharCarta: (id) => set((s) => ({ cartas: s.cartas.filter((c) => c.id !== id) })),
}))
