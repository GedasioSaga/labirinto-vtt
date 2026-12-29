/** Os leitores do que o jogador recebe sobre ação na ficha, encontro marcado, laser, destinos, dado, marca, rota, troca e chamado (saíram do `protocol.ts`, Fase 3). */

import type { CarriedItem, RegionPoint } from '../../types/map'
import { cleanItemName } from '../../lib/items'
import { isCoinAmount, TRADE_FROM_MAX_LENGTH, TRADE_ITEMS_MAX } from '../../lib/troca'
import { LASER_MAX_POINTS_PER_MESSAGE } from '../../lib/laser'
import { type DestinationMark, MAX_DESTINATION_MARKS, SIGNAL_COLOR_PATTERN } from '../../lib/signals'
import { type DiceRequest, type DiceRollEntry, MASTER_ROLLER_NAME, parseDiceRequest, termosDoPedido } from '../../lib/dice'
import { isTokenAction, isTokenActionRejection, TOKEN_ACTION_REPLY_MAX_LENGTH, TOKEN_ACTION_TEXT_MAX_LENGTH } from '../../lib/tokenActions'
import { ESPERA_ONDE_MAX_LENGTH, isFimDaEsperaMotivo, type MinhaEspera } from '../../lib/encontroMarcado'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { ehTextoAte as isBoundedString, ehNumeroFinito as isFiniteNumber, isRecord } from '../../lib/fio/validar'
import { type CallReplyMessage, type LaserMessage, type MarkPlaceRefusal, type MarkPlaceResultMessage, type RelayedLaserMessage, type RouteHostMessage, type TokenActionHostMessage, TRADE_CLOSED_RESULTS, type WaitHostMessage } from './mensagensDoMestre'
import { lerFichaRecusada } from './fichaRecusada'
import { isNoteTime, isRoomName, NAME_SUFFIX_ROOM } from './leitoresDosRecados'
import { NAME_MAX_LENGTH, NAME_MIN_LENGTH, NOTE_MAX_LENGTH, REQ_ID_MAX_LENGTH, ROUTE_MAX_POINTS, ROUTE_MIN_POINTS } from './limitesDoProtocolo'
import type { DestinationsMessage, DiceRolledMessage, TradeClosedMessage, TradeOfferMessage } from './mensagensDoJogador'

/**
 * Valida a volta do pedido de ação que o jogador recebe. Devolve cópia só com
 * os campos conhecidos: nome, cena ou posição que viessem juntos ficam para
 * trás. Motivo de recusa que esta versão não conhece vira `unavailable`.
 * O `reply` sai aparado; fora de forma, só espaço ou acima do teto, ele cai
 * sozinho e o veredito fica: sem o veredito o jogador esperaria para sempre.
 */
export function parseTokenActionHostMessage(value: unknown): TokenActionHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'token.action.notice') {
    const { from, action, tokenId, text } = value
    if (!isRoomName(from) || !isTokenAction(action) || !isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(text, 1, TOKEN_ACTION_TEXT_MAX_LENGTH) || text.trim() === '') return null
    return { type: 'token.action.notice', from, action, tokenId, text: text.trim() }
  }
  const { reqId, reply } = value
  if (!isBoundedString(reqId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'token.action.answer') {
    if (typeof value.accepted !== 'boolean') return null
    const said = isBoundedString(reply, 1, TOKEN_ACTION_REPLY_MAX_LENGTH) ? reply.trim() : ''
    return said === '' ? { type: 'token.action.answer', reqId, accepted: value.accepted } : { type: 'token.action.answer', reqId, accepted: value.accepted, reply: said }
  }
  if (value.type === 'token.action.rejected') {
    const reason = isTokenActionRejection(value.reason) ? value.reason : 'unavailable'
    return { type: 'token.action.rejected', reqId, reason }
  }
  return null
}

/**
 * Texto opcional do jogador: ausente vale ausente; presente tem de ser texto
 * até `max` DEPOIS de aparado. `''` = sem texto (o campo some); `null` =
 * malformado (a mensagem inteira cai).
 */
export function optionalTrimmed(value: unknown, max: number): string | null {
  if (value === undefined) return ''
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return trimmed.length <= max ? trimmed : null
}

function parseOwnWait(value: unknown): MinhaEspera | null {
  if (!isRecord(value)) return null
  const { who, where, remainingMs } = value
  if (!isFiniteNumber(remainingMs) || remainingMs < 0) return null
  const wait: MinhaEspera = { remainingMs }
  if (who !== undefined) {
    if (!isRoomName(who)) return null
    wait.who = who
  }
  if (where !== undefined) {
    if (!isBoundedString(where, 1, ESPERA_ONDE_MAX_LENGTH)) return null
    wait.where = where
  }
  return wait
}

/**
 * Valida o que o jogador recebe do ENCONTRO MARCADO. Mesma regra do caderno:
 * forma errada cai inteira; devolve só os campos conhecidos. No "chegou" o
 * nome do colega é obrigatório (é o aviso); nos outros, opcional.
 */
export function parseWaitHostMessage(value: unknown): WaitHostMessage | null {
  if (!isRecord(value)) return null
  if (value.type === 'wait.state') {
    if (value.wait === null) return { type: 'wait.state', wait: null }
    const wait = parseOwnWait(value.wait)
    return wait === null ? null : { type: 'wait.state', wait }
  }
  const reason = value.reason
  if (value.type !== 'wait.ended' || !isFimDaEsperaMotivo(reason)) return null
  const who = value.who
  let colega: string | undefined
  if (who !== undefined) {
    if (!isRoomName(who)) return null
    colega = who
  }
  if (reason === 'met') return colega === undefined ? null : { type: 'wait.ended', reason, who: colega }
  return colega === undefined ? { type: 'wait.ended', reason } : { type: 'wait.ended', reason, who: colega }
}

/** Cor do laser repassado: `#rrggbb`, a forma que `Token.color` grava. */
const LASER_COLOR_PATTERN = /^#[0-9a-f]{6}$/i

/**
 * O corpo do laser, nos dois sentidos: `off: true` ou 1 a
 * `LASER_MAX_POINTS_PER_MESSAGE` pontos finitos. Devolve cópia só com `x`/`y`.
 */
export function parseLaserBody(value: Record<string, unknown>): LaserMessage | null {
  if (value.off === true) return { type: 'laser', off: true }
  const { points } = value
  if (!Array.isArray(points) || points.length === 0 || points.length > LASER_MAX_POINTS_PER_MESSAGE) return null
  const parsed: RegionPoint[] = []
  for (const point of points) {
    if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) return null
    parsed.push({ x: point.x, y: point.y })
  }
  return { type: 'laser', points: parsed }
}

/**
 * Valida a mensagem `laser` que o jogador recebe (objeto já desserializado).
 * Sem `from` nem `color` é o laser do mestre; com os dois, o de outro jogador
 * (`RelayedLaserMessage`). Um só dos dois, nome fora do teto, cor fora de
 * `#rrggbb` ou `key` torta recusam a mensagem inteira — a cor vai direto para
 * o desenho. Nome vazio só vale com `key`: sem ela, é o nome que separa o rastro.
 */
export function parseLaserMessage(value: unknown): LaserMessage | RelayedLaserMessage | null {
  if (!isRecord(value) || value.type !== 'laser') return null
  const body = parseLaserBody(value)
  if (body === null) return null
  const { from, color, key } = value
  if (from === undefined && color === undefined) return body
  if (key !== undefined && !isBoundedString(key, 1, REQ_ID_MAX_LENGTH)) return null
  const minFrom = key === undefined ? NAME_MIN_LENGTH : 0
  if (!isBoundedString(from, minFrom, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)) return null
  if (typeof color !== 'string' || !LASER_COLOR_PATTERN.test(color)) return null
  return key === undefined ? { ...body, from, color } : { ...body, from, color, key }
}

function parseDestinationMark(value: unknown): DestinationMark | null {
  if (!isRecord(value)) return null
  const { x, y, from, color, mine } = value
  if (!isFiniteNumber(x) || !isFiniteNumber(y) || !isRoomName(from) || typeof mine !== 'boolean') return null
  // A cor vai direto para o desenho: só `#rrggbb`.
  if (typeof color !== 'string' || !SIGNAL_COLOR_PATTERN.test(color)) return null
  return { x, y, from, color, mine }
}

/**
 * Valida a lista de marcas que o jogador recebe. Mesma regra das outras
 * listas: acima do teto ou com uma marca torta, recusa inteira (não mostra
 * lista pela metade). Devolve cópia só com os campos conhecidos.
 */
export function parseDestinationsMessage(value: unknown): DestinationsMessage | null {
  if (!isRecord(value) || value.type !== 'destinations') return null
  const { marks } = value
  if (!Array.isArray(marks) || marks.length > MAX_DESTINATION_MARKS) return null
  const parsed: DestinationMark[] = []
  for (const item of marks) {
    const mark = parseDestinationMark(item)
    if (mark === null) return null
    parsed.push(mark)
  }
  return { type: 'destinations', marks: parsed }
}

/** Uma face por dado, cada uma de 1 ao lado do SEU grupo, e o total que elas dão com o sinal dele; incoerente = `null`. */
function lerFaces(results: unknown, total: unknown, request: DiceRequest): number[] | null {
  if (!Array.isArray(results)) return null
  const faces: number[] = []
  let soma = request.modifier
  for (const { count, sides, menos } of termosDoPedido(request)) {
    for (let i = 0; i < count; i += 1) {
      const face: unknown = results[faces.length]
      if (typeof face !== 'number' || !Number.isInteger(face) || face < 1 || face > sides) return null
      faces.push(face)
      soma += menos === true ? -face : face
    }
  }
  return results.length === faces.length && total === soma ? faces : null
}

function parseDiceRollEntry(value: unknown): DiceRollEntry | null {
  if (!isRecord(value)) return null
  const request = parseDiceRequest(value)
  if (request === null) return null
  const { id, from, master, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isRoomName(from) || !isNoteTime(at)) return null
  if (master !== undefined && (master !== true || from !== MASTER_ROLLER_NAME)) return null
  const faces = lerFaces(value.results, value.total, request)
  if (faces === null || !isFiniteNumber(value.total)) return null
  return { id, from, ...request, results: faces, total: value.total, at, ...(master === true ? { master } : {}), ...(value.soMestre === true ? { soMestre: true } : {}) }
}

/**
 * Valida a rolagem que o jogador recebe. Forma errada, face fora do dado ou
 * total que não bate recusam a mensagem inteira. Devolve cópia só com os
 * campos conhecidos — marca de escondida, cena ou id de jogador ficam para trás.
 */
export function parseDiceRolled(value: unknown): DiceRolledMessage | null {
  if (!isRecord(value) || value.type !== 'dice.rolled') return null
  const roll = parseDiceRollEntry(value.roll)
  return roll === null ? null : { type: 'dice.rolled', roll }
}

/**
 * Valida o `mark.place.result` que o jogador recebe. Motivo que este jogador
 * não conhece (mestre mais novo) vira a recusa comum, como na pista.
 */
export function parseMarkPlaceResult(value: unknown): MarkPlaceResultMessage | null {
  if (!isRecord(value) || value.type !== 'mark.place.result' || typeof value.ok !== 'boolean') return null
  if (value.ok) return { type: 'mark.place.result', ok: true }
  const { reason } = value
  const known: MarkPlaceRefusal = reason === 'full' || reason === 'too_soon' ? reason : 'unavailable'
  return { type: 'mark.place.result', ok: false, reason: known }
}

/** O traço do caminho: `ROUTE_MIN_POINTS` a `ROUTE_MAX_POINTS` pontos finitos. Devolve cópia só com `x`/`y`. */
export function parseRoutePoints(points: unknown): RegionPoint[] | null {
  if (!Array.isArray(points) || points.length < ROUTE_MIN_POINTS || points.length > ROUTE_MAX_POINTS) return null
  const parsed: RegionPoint[] = []
  for (const point of points) {
    if (!isRecord(point) || !isFiniteNumber(point.x) || !isFiniteNumber(point.y)) return null
    parsed.push({ x: point.x, y: point.y })
  }
  return parsed
}

/**
 * Valida as mensagens do CAMINHO DA RÉGUA que o jogador recebe. Nome fora do
 * teto, cor fora de `#rrggbb` (vai direto para o desenho) ou traço malformado
 * recusam a mensagem inteira. Devolve cópia só com os campos conhecidos.
 */
export function parseRouteMessage(value: unknown): RouteHostMessage | null {
  if (!isRecord(value)) return null
  switch (value.type) {
    case 'route.shown': {
      const { from, color } = value
      const points = parseRoutePoints(value.points)
      if (points === null || !isRoomName(from)) return null
      if (typeof color !== 'string' || !LASER_COLOR_PATTERN.test(color)) return null
      return { type: 'route.shown', from, color, points }
    }
    case 'route.show.result': {
      const { to, ok, reason } = value
      if (!isRoomName(to) || typeof ok !== 'boolean' || (reason !== undefined && typeof reason !== 'string')) return null
      // Motivo que este jogador não conhece (mestre mais novo) vira a recusa comum.
      return !ok && reason === 'too_soon' ? { type: 'route.show.result', to, ok, reason } : { type: 'route.show.result', to, ok }
    }
    default:
      return null
  }
}

/** Lista de ids de item: até `TRADE_ITEMS_MAX`, cada um id válido. `null` = forma torta. */
export function parseItemIds(value: unknown): string[] | null {
  if (!Array.isArray(value) || value.length > TRADE_ITEMS_MAX) return null
  const ids: string[] = []
  for (const id of value) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
    ids.push(id)
  }
  return ids
}

/** Um lado "dou" da oferta, como o jogador o recebe: nomes limpos e moedas. */
function parseTradeGive(value: unknown): TradeOfferMessage['dou'] | null {
  if (!isRecord(value) || !Array.isArray(value.itens) || value.itens.length > TRADE_ITEMS_MAX || !isCoinAmount(value.moedas)) return null
  const itens: string[] = []
  for (const nome of value.itens) {
    if (typeof nome !== 'string' || cleanItemName(nome) === '') return null
    itens.push(cleanItemName(nome))
  }
  return { itens, moedas: value.moedas }
}

/** O lado "peço": itens da mochila dele (id e nome) e moedas. */
function parseTradeAsk(value: unknown): TradeOfferMessage['peco'] | null {
  if (!isRecord(value) || !Array.isArray(value.itens) || value.itens.length > TRADE_ITEMS_MAX || !isCoinAmount(value.moedas)) return null
  const itens: CarriedItem[] = []
  for (const item of value.itens) {
    if (!isRecord(item) || !isBoundedString(item.id, 1, REQ_ID_MAX_LENGTH) || typeof item.nome !== 'string' || cleanItemName(item.nome) === '') return null
    itens.push({ id: item.id, nome: cleanItemName(item.nome) })
  }
  return { itens, moedas: value.moedas }
}

/**
 * MOEDAS E TROCA: valida a oferta e o fim da troca que o jogador recebe.
 * Forma errada recusa a mensagem inteira; a cópia leva só os campos
 * conhecidos — cena, ficha de outro ou id de NPC que viessem juntos ficam para trás.
 */
export function parseHostTradeMessage(value: unknown): TradeOfferMessage | TradeClosedMessage | null {
  if (!isRecord(value) || !isBoundedString(value.offerId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'trade.closed') {
    const result = TRADE_CLOSED_RESULTS.find((known) => known === value.result)
    return result === undefined ? null : { type: 'trade.closed', offerId: value.offerId, result, ...lerFichaRecusada(value) }
  }
  if (value.type !== 'trade.offer' || !isBoundedString(value.de, 1, TRADE_FROM_MAX_LENGTH)) return null
  if (!isBoundedString(value.tokenId, 1, REQ_ID_MAX_LENGTH)) return null
  const dou = parseTradeGive(value.dou)
  const peco = parseTradeAsk(value.peco)
  if (dou === null || peco === null) return null
  return { type: 'trade.offer', offerId: value.offerId, tokenId: value.tokenId, de: value.de, dou, peco }
}

/** Valida o `call.reply` que o jogador recebe: mesma regra do recado por cena. */
export function parseCallReply(value: unknown): CallReplyMessage | null {
  if (!isRecord(value) || value.type !== 'call.reply') return null
  const { id, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  return { type: 'call.reply', id, text }
}
