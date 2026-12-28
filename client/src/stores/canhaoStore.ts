import { create } from 'zustand'
import type { TiroNaTela } from '../lib/canhao/desenhoDoTiro'
import type { AcaoDoTiro, BalaGasta, QuemNoCanhao } from '../net/canhaoNoHost'
import type { DoorState } from '../types/map'

/**
 * O CANHÃO DA SESSÃO DO MESTRE (ideia 18): qual canhão está na mão dele, os tiros que o palco desenha e as cartas dos
 * tiros (o dano proposto, que só vale quando o mestre aplica). Nada daqui vai ao mapa nem ao arquivo: quem grava o canhão
 * da peça é `stores/mapa/fatiaDoCanhao.ts`, e quem tira a vida da ficha é `stores/danoDoCanhao.ts`.
 */
export interface AtingidoNaCarta {
  readonly id: string
  readonly nome: string
  readonly dano: number
  /** A ficha de personagem que perde a vida. Ausente = não há de quem tirar (sem ficha ligada, ou sem vida com máximo). */
  readonly personagemId?: string
}

/** O que o "Aplicar" tirou de uma ficha: o "Desfazer o tiro" devolve isto, e não o dano proposto. */
export interface VidaTirada {
  readonly personagemId: string
  readonly tirou: number
  /** Na batalha, as linhas que o dano pôs no registro de cada cena: desfazer é tirá-las. */
  readonly linhas: ReadonlyArray<{ readonly cena: string; readonly linha: string }>
}

/** A porta que a bala arrombou, como estava antes: o "Não vale" e o "Desfazer o tiro" a devolvem. */
export interface PortaArrombada {
  readonly wallId: string
  readonly antes: DoorState
}

export interface CartaDoTiro {
  readonly id: string
  readonly titulo: string
  readonly atingidos: readonly AtingidoNaCarta[]
  readonly estado: 'pendente' | 'aplicado' | 'nao-vale'
  readonly tirada: readonly VidaTirada[]
  /** O tiro é de uma jogadora: a decisão chega a ela. */
  readonly daJogadora: boolean
  /** Na batalha, a ação que o tiro gastou: "Desfazer o tiro" a devolve. */
  readonly acao?: AcaoDoTiro
  /** A bala que o tiro da jogadora gastou: "Desfazer o tiro" a devolve à mochila. */
  readonly bala?: BalaGasta
  /** As portas que abriram na queda, no mapa `mapId`. */
  readonly portas?: readonly PortaArrombada[]
  /** A parede que segurou as balas: a quantas casas de que canhão, no mapa `mapId`. */
  readonly naParede?: { readonly peca: string; readonly casas: number }
  readonly mapId?: string
  /** A bala passou por uma parede que está no mapa do mestre e não na tela de quem está na cena. */
  readonly passouPorEscondida?: true
  /** O nome da cena, quando o tiro não foi na que o mestre olha. */
  readonly onde?: string
}

/** Quantas cartas ficam na tela (`TIROS_NA_CARTA` do protótipo). A que espera a decisão nunca sai sozinha. */
export const CARTAS_MAX = 3
/** Quantos tiros ainda dá para desfazer depois que a carta saiu da tela. */
export const DESFAZIVEIS_MAX = 5
const TIROS_MAX = 24

interface EstadoDoCanhao {
  /** O id da peça-canhão na mão do mestre, ou `null`. */
  pegado: string | null
  /** `performance.now()` de quando pegou (a volta de entrada da mira). */
  pegadoEm: number
  tiros: TiroNaTela[]
  /** O último tiro de cada canhão (`em` = `performance.now()`): a recarga é da peça, e vale para o mestre também. */
  disparos: Readonly<Record<string, { readonly em: number; readonly ultimaQueda: number }>>
  disparou: (peca: string, ultimaQueda: number) => void
  cartas: CartaDoTiro[]
  /** Os últimos tiros cuja carta saiu da tela e que ainda têm o que desfazer, o mais novo primeiro. */
  desfaziveis: CartaDoTiro[]
  /** As jogadoras em cada canhão agora, ditas pela sessão. */
  quemUsa: readonly QuemNoCanhao[]
  mudouQuemUsa: (quem: readonly QuemNoCanhao[]) => void
  /** Tira a jogadora do canhão. Quem liga à ponte é o `doApp/canhaoNoEditor.tsx`. */
  tirar: (peca: string) => void
  /** A última bala do tiro caiu: a ponte faz tremer a tela de quem não viu nada. Também ligado no `canhaoNoEditor.tsx`. */
  caiu: (tiroId: string) => void
  /** O canhão que está com uma jogadora não vem para a mão do mestre: ele a tira primeiro. */
  pegar: (id: string) => void
  largar: () => void
  lancar: (tiro: TiroNaTela) => void
  abrirCarta: (carta: CartaDoTiro) => void
  marcarCarta: (id: string, estado: CartaDoTiro['estado'], tirada?: readonly VidaTirada[]) => void
  /** A carta sai da tela; se ainda há o que desfazer, vai para os `desfaziveis`. */
  fecharCarta: (id: string) => void
  /** O tiro foi desfeito: sai das duas listas. */
  tirarCarta: (id: string) => void
  esquecerDesfaziveis: () => void
}

/** A carta espera a decisão do mestre: há de quem tirar vida. As outras (decidida, ninguém pego, só ficha sem vida) fecham na mira ou no tiro seguinte. */
export const esperaDecisao = (c: CartaDoTiro): boolean => c.estado === 'pendente' && c.atingidos.some((a) => a.personagemId !== undefined && a.dano > 0)

/** Há o que desfazer: a vida que o "Aplicar" tirou ou, sem ninguém a decidir, a porta que abriu na queda. */
export const daParaDesfazer = (c: CartaDoTiro): boolean => c.estado === 'aplicado' || (c.estado === 'pendente' && !esperaDecisao(c) && (c.portas?.length ?? 0) > 0)

type Listas = Pick<EstadoDoCanhao, 'cartas' | 'desfaziveis'>
/** A tela fica só com as cartas que `fica` deixa; a que sai e ainda dá para desfazer vai para a frente dos `desfaziveis`. */
function soFicam({ cartas, desfaziveis }: Listas, fica: (c: CartaDoTiro, i: number) => boolean): Listas {
  return { cartas: cartas.filter(fica), desfaziveis: [...cartas.filter((c, i) => !fica(c, i) && daParaDesfazer(c)), ...desfaziveis].slice(0, DESFAZIVEIS_MAX) }
}

export const useCanhaoStore = create<EstadoDoCanhao>((set) => ({
  pegado: null,
  pegadoEm: 0,
  tiros: [],
  disparos: {},
  disparou: (peca, ultimaQueda) => set((s) => ({ disparos: { ...s.disparos, [peca]: { em: performance.now(), ultimaQueda } } })),
  cartas: [],
  desfaziveis: [],
  quemUsa: [],
  mudouQuemUsa: (quem) => set({ quemUsa: quem }),
  tirar: () => undefined,
  caiu: () => undefined,
  pegar: (id) => set((s) => (s.quemUsa.some((q) => q.peca === id) ? s : { pegado: id, pegadoEm: performance.now(), ...soFicam(s, esperaDecisao) })),
  largar: () => set({ pegado: null }),
  lancar: (tiro) => set((s) => ({ tiros: [...s.tiros, tiro].slice(-TIROS_MAX), ...soFicam(s, esperaDecisao) })),
  abrirCarta: (carta) => set((s) => soFicam({ cartas: [carta, ...s.cartas.filter((c) => c.id !== carta.id)], desfaziveis: s.desfaziveis }, (c, i) => i < CARTAS_MAX || esperaDecisao(c))),
  marcarCarta: (id, estado, tirada = []) => set((s) => ({ cartas: s.cartas.map((c) => (c.id === id ? { ...c, estado, tirada } : c)) })),
  fecharCarta: (id) => set((s) => soFicam(s, (c) => c.id !== id)),
  tirarCarta: (id) => set((s) => ({ cartas: s.cartas.filter((c) => c.id !== id), desfaziveis: s.desfaziveis.filter((c) => c.id !== id) })),
  esquecerDesfaziveis: () => set({ desfaziveis: [] }),
}))
