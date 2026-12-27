/** Ajudantes sobre o estado do jogador: notas e chat não lidos, listas, a ficha no mapa e a caminhada (`Walk`, `PendingMove`). Saiu do `playerConnection.ts`, que reexporta o público. */
import type { MapData, Token } from '../../types/map'
import { NOTEBOOK_MAX_NOTES, type NoteEntry } from '../../net/protocol'
import { passoNaTela } from '../../regras/veiculo/naTela'
import type { ChatLog } from './chatECorreio'
import type { PlayerState } from './estado'

/** Caminhada em curso: os trechos que faltam e o pedido que espera o host. */
export interface Walk {
  tokenId: string
  /** Onde ela termina (a marca na tela): o fim do último trecho. */
  destino: { x: number; y: number }
  legs: { x: number; y: number }[]
  /** Trecho enviado e ainda sem resposta; `null` entre trechos. */
  reqId: string | null
  timer: ReturnType<typeof setTimeout> | null
  /** Última esquina que o host aceitou; `null` até o primeiro aceite. */
  at: { x: number; y: number } | null
  /** ROTA COM PARADAS (22/12/2026): veio do arrasto, e não do "clicar para andar" (a chave da cena não a segura). */
  arrasto?: true
}

export interface PendingMove {
  tokenId: string
  x: number
  y: number
  /** VEÍCULO COM CORPO: para onde ele ficou olhando no fim do arrasto. Ausente = o giro do passo reto. */
  rumo?: number
  prevX: number
  prevY: number
  /** MODO BATALHA: os blocos que a prévia contou com as paredes que ele conhece; o host pode parar antes. */
  previstos?: number
  /** O mapa da tela antes deste passo: a recusa devolve o veículo que ela dirigia ao lugar e ao giro de antes. */
  antes: MapData
}

/**
 * Há recado que o jogador não viu? O que está num cartão aberto (o do recado
 * ou o "Enquanto você esteve fora") não conta: ele está lendo. É o que acende
 * o ponto no Painel e na aba Caderno.
 */
export function hasUnreadNotes(state: PlayerState): boolean {
  const onCard = new Set((state.awayNotes ?? []).map((entry) => entry.id))
  if (state.note !== undefined) onCard.add(state.note.id)
  return (state.unreadNotes ?? []).some((id) => !onCard.has(id))
}

/** Há menção a ele no chat que ainda não viu? Acende o ponto na aba Chat e no Painel. */
export function hasChatMention(state: PlayerState): boolean {
  const unread = state.chatUnread
  return unread !== undefined && (unread.cena.length > 0 || unread.global.length > 0)
}

/** CHAT: as conversas, só para quem joga (com ficha). Quem aguarda o mestre não tem chat: a aba nem aparece. */
export function chatOf(state: PlayerState): ChatLog | undefined {
  return state.status === 'playing' ? state.chat : undefined
}

/** `extra` no fim de `list`, sem repetir id; passou de `max`, saem os mais antigos. */
export function appendNotes(list: NoteEntry[], extra: NoteEntry[], max: number): NoteEntry[] {
  const known = new Set(list.map((entry) => entry.id))
  return [...list, ...extra.filter((entry) => !known.has(entry.id))].slice(-max)
}

/** Os ids de recado novo, sem repetir, no mesmo teto do caderno. */
export function appendIds(list: string[], extra: string[]): string[] {
  const known = new Set(list)
  return [...list, ...extra.filter((id) => !known.has(id))].slice(-NOTEBOOK_MAX_NOTES)
}

/** Mesma regra do mestre: a tocha presa na ficha anda junto (`lib/lightAttachment.ts`). */
/** O passo na tela, antes de o mestre responder: a ficha e, se ela dirige, o veículo com quem vai nele. */
export function withTokenAt(map: MapData, tokenId: string, x: number, y: number, rumo?: number): MapData {
  return passoNaTela(map, tokenId, x, y, rumo)
}

export function withTokenPatch(map: MapData, tokenId: string, patch: Partial<Token>): MapData {
  return { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, ...patch } : t)) }
}

/**
 * TRANSIÇÃO ESPECIAL: o mais que a cena da travessia espera pelo snapshot do
 * mapa novo antes de tocar. Rede que não entrega o mapa nesse tempo não segura
 * a cena: ela toca, e o mapa monta quando chegar.
 */
export const ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS = 2500
