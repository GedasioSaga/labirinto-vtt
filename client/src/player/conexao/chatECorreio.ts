/** Carta, chat (histórico e não lidas), pista e mapa mostrados ao jogador. Saiu do `playerConnection.ts`, que reexporta os tipos. */
import type { ChatEntry, ClueEntry } from '../../net/protocol'
import { CLUEBOOK_MAX_CLUES } from '../../lib/clues'
import type { LetterVia } from '../../lib/correio'
import type { ChatChannel } from '../../lib/chat'
import type { CluePeers } from './avisos'

/** CORREIO: a quem o jogador pode escrever. Mesma forma da lista de "Mostrar para…". */
export type LetterPeers = CluePeers

export interface LetterSend {
  to: string
  via: LetterVia
  /** `ok` = chegou ao MESTRE (entregar é com ele); `too_soon` e `full`, os motivos que o host conta. */
  phase: 'sending' | 'ok' | 'failed' | 'too_soon' | 'full'
}

/**
 * CHAT: as mensagens de cada canal, da mais antiga à mais nova, no máximo
 * `CHAT_HISTORY_MAX` em cada. 'cena' é a da ficha dele agora (o host troca a
 * lista inteira quando ela muda); 'global', a mesa inteira.
 */
export interface ChatLog {
  readonly cena: readonly ChatEntry[]
  readonly global: readonly ChatEntry[]
}

/** CHAT: ids das mensagens novas de cada canal que o mencionam e ele ainda não viu. */
export interface ChatUnread {
  readonly cena: readonly string[]
  readonly global: readonly string[]
}

/** CHAT: a mensagem que saiu por último. `too_soon`, `no_scene` e `not_seated` são os motivos de recusa que a tela explica. */
export interface ChatSend {
  reqId: string
  channel: ChatChannel
  phase: 'sending' | 'ok' | 'too_soon' | 'no_scene' | 'not_seated' | 'failed'
}

export const EMPTY_CHAT_LOG: ChatLog = { cena: [], global: [] }
export const NO_CHAT_UNREAD: ChatUnread = { cena: [], global: [] }

/** O registro do chat com a lista de `channel` trocada por `list`. */
export function withChatChannel(log: ChatLog, channel: ChatChannel, list: readonly ChatEntry[]): ChatLog {
  return channel === 'cena' ? { ...log, cena: list } : { ...log, global: list }
}

/** As marcas do chat com as de `channel` trocadas por `ids`. */
export function withUnreadChannel(unread: ChatUnread, channel: ChatChannel, ids: readonly string[]): ChatUnread {
  return channel === 'cena' ? { ...unread, cena: ids } : { ...unread, global: ids }
}

/**
 * As marcas depois que a lista de `channel` virou `list`: só fica a das
 * mensagens que continuam nela (a que saiu pelo teto ou com a troca de cena
 * não tem mais o que mostrar). Nada saiu = o mesmo objeto.
 */
export function unreadKeptIn(unread: ChatUnread | undefined, channel: ChatChannel, list: readonly ChatEntry[]): ChatUnread | undefined {
  if (unread === undefined || unread[channel].length === 0) return unread
  const present = new Set(list.map((entry) => entry.id))
  const ids = unread[channel].filter((id) => present.has(id))
  return ids.length === unread[channel].length ? unread : withUnreadChannel(unread, channel, ids)
}

/**
 * As marcas depois do `chat.history` de `channel`: fica a das mensagens que
 * continuam na lista e volta a de `before` (as de antes do último `welcome`)
 * cuja mensagem voltou nela. A história em si nunca acende marca nova.
 */
export function unreadAfterHistory(unread: ChatUnread | undefined, before: readonly string[], channel: ChatChannel, list: readonly ChatEntry[]): ChatUnread | undefined {
  const kept = unreadKeptIn(unread, channel, list)
  const base = kept ?? NO_CHAT_UNREAD
  const present = new Set(list.map((entry) => entry.id))
  const back = before.filter((id) => present.has(id) && !base[channel].includes(id))
  return back.length === 0 ? kept : withUnreadChannel(base, channel, [...base[channel], ...back])
}

export interface ClueShow {
  to: string
  /** `too_soon`: o mestre pediu um instante entre duas pistas mostradas; o colega segue na cena. */
  phase: 'sending' | 'ok' | 'failed' | 'too_soon'
}

/** "Mostrar meu mapa a…": as mesmas fases do "Mostrar para…" da pista. */
export type MapShare = ClueShow

/** Quanto tempo o aviso "Ana mostrou o próprio mapa a você" fica na tela. */
export const MAP_SHARED_NOTICE_TTL_MS = 5000

/** Põe a pista no fim do caderno; a mesma (mesmo id) sai de onde estava. Passou do teto, sai a mais antiga. */
export function withClue(book: readonly ClueEntry[], clue: ClueEntry): ClueEntry[] {
  return [...book.filter((entry) => entry.id !== clue.id), clue].slice(-CLUEBOOK_MAX_CLUES)
}
