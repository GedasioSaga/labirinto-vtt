import type { MapData, Region } from '../../types/map'
import type { FichaComVida, FichasComVida } from './fichas'
import { assustarGente } from './gente/susto'
import { type OndaDoBarulho, ondaDoBarulho, quemOuviu } from './ouvir'
import type { Figurante, Ponto, Sorte } from './tipos'

/**
 * O TIRO NO PÁTIO (R0.3, o pico da medida, `7-tiro-no-patio.png` do protótipo): um barulho forte numa cena. A onda
 * diz quem ouviu (a lista única, `ouvir.ts`); a gente que ouviu foge para longe e volta; a ficha com vida que ouviu
 * claro vai ver (marca "!"), a que ouviu de longe só vira o rosto (marca "?"). A onda e as marcas ficam no ar um
 * pouco: o mestre as desenha e o recorte as manda a quem vê.
 *
 * Puro: sai o estado novo; quem chama larga os pedidos de caminho antigos de quem mudou de destino.
 */

/** A marca sobre a cabeça dura isto (ms). */
export const MARCA_DURA_MS = 4000
/** A onda fica no ar isto (ms): a frente anda e some em ~2,3 s; a folga cobre o envio. */
export const ONDA_DURA_MS = 2500
/** Quem só virou o rosto fica olhando isto (ms) antes de voltar ao passeio. */
const OLHANDO_MS = 3000

/**
 * Por que a marca nasceu (R3.3). A jogadora só recebe a marca quando VÊ a causa: um barulho que ela também ouviu, a
 * ficha dela ou a de um colega que ela vê (`lib/nevoa/vidaParaJogador.ts`). `mestre` (o mestre mandou ver) nunca vai.
 * Sem causa: a marca do tiro do R0.3, que segue a regra de antes (vai a quem vê a ficha).
 */
export type CausaDaMarca =
  | { readonly tipo: 'barulho'; readonly ouviram: readonly string[] }
  | { readonly tipo: 'ficha'; readonly tokenId: string }
  | { readonly tipo: 'mestre' }

export interface MarcaDaVida {
  readonly tokenId: string
  readonly sinal: '?' | '!'
  readonly ate: number
  readonly causa?: CausaDaMarca
}

export interface OndaNoAr {
  /** Número da onda na sessão do mestre (nunca vai ao jogador). */
  readonly id: number
  readonly onda: OndaDoBarulho
  readonly piso: number
  readonly ate: number
  /** R3.1: a sala secreta que segurou o som; a onda refeita para a jogadora para na parede dela também. */
  readonly presaEm?: Region
}

export interface AvisosDaCena {
  readonly marcas: readonly MarcaDaVida[]
  readonly ondas: readonly OndaNoAr[]
}

export const SEM_AVISOS: AvisosDaCena = { marcas: [], ondas: [] }

export interface EntradaDoTiro {
  map: MapData
  figurantes: readonly Figurante[]
  fichas: FichasComVida
  origem: Ponto
  piso: number
  alcance: number
  /** Quanto dura o susto da gente (ms). */
  sustoMs: number
  agora: number
  sorte: Sorte
  ondaId: number
  avisos: AvisosDaCena
}

export interface TiroNaCena {
  figurantes: Figurante[]
  fichas: Map<string, FichaComVida>
  avisos: AvisosDaCena
  /** Os ids de quem mudou de destino (para largar o pedido de caminho antigo). */
  figurantesQueFugiram: number[]
  fichasQueForamVer: string[]
  /** Quanto levou a conta de quem ouviu (a onda e a lista), em ms. */
  ouvirMs: number
}

export function tiroNaCena(e: EntradaDoTiro): TiroNaCena {
  const comeco = performance.now()
  const onda = ondaDoBarulho(e.map, e.origem, e.alcance, e.piso)
  const genteQueOuviu = quemOuviu(onda, e.figurantes, e.map.grid)
  const fichasComVida = e.map.tokens.filter((t) => t.vida !== undefined && e.fichas.has(t.id))
  const fichasQueOuviram = quemOuviu(onda, fichasComVida.map((t) => ({ id: t.id, x: t.x, y: t.y })), e.map.grid)
  const ouvirMs = performance.now() - comeco
  const ouviram = new Set(genteQueOuviu.map((q) => q.id))
  const figurantes = assustarGente({ map: e.map, figurantes: e.figurantes, origem: e.origem, ouviram, agora: e.agora, duracaoMs: e.sustoMs, sorte: e.sorte })
  const fichas = new Map(e.fichas)
  const marcas: MarcaDaVida[] = e.avisos.marcas.filter((m) => !fichasQueOuviram.some((q) => q.id === m.tokenId))
  const fichasQueForamVer: string[] = []
  for (const q of fichasQueOuviram) {
    const antes = fichas.get(q.id)
    const token = fichasComVida.find((t) => t.id === q.id)
    if (antes === undefined || token === undefined) continue
    const olhar = Math.atan2(e.origem.y - token.y, e.origem.x - token.x)
    if (q.claro) {
      fichas.set(q.id, { sala: antes.sala, alvo: { x: e.origem.x, y: e.origem.y }, esperaAte: e.agora, ang: olhar })
      fichasQueForamVer.push(q.id)
    } else fichas.set(q.id, { ...antes, esperaAte: Math.max(antes.esperaAte, e.agora + OLHANDO_MS), ang: olhar })
    marcas.push({ tokenId: q.id, sinal: q.claro ? '!' : '?', ate: e.agora + MARCA_DURA_MS })
  }
  return {
    figurantes,
    fichas,
    avisos: { marcas, ondas: [...e.avisos.ondas, { id: e.ondaId, onda, piso: e.piso, ate: e.agora + ONDA_DURA_MS }] },
    // Só quem mudou de destino (o figurante fora de área conhecida ouve, mas fica onde está).
    figurantesQueFugiram: figurantes.filter((f, i) => f !== e.figurantes[i]).map((f) => f.id),
    fichasQueForamVer,
    ouvirMs,
  }
}

/** Os avisos que ainda valem em `agora`; nada venceu: o MESMO objeto. */
export function avisosQueValem(avisos: AvisosDaCena, agora: number): AvisosDaCena {
  const marcas = avisos.marcas.filter((m) => m.ate > agora)
  const ondas = avisos.ondas.filter((o) => o.ate > agora)
  if (marcas.length === avisos.marcas.length && ondas.length === avisos.ondas.length) return avisos
  return marcas.length === 0 && ondas.length === 0 ? SEM_AVISOS : { marcas, ondas }
}
