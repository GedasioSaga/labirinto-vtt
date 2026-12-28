/** Os leitores do que o jogador recebe do mestre: recados, alarme, abalo, caderno, teste secreto, grupo, assentos e a tela (saíram do `protocol.ts`, Fase 3). */

import type { PinCard } from '../../types/map'
import { isPinIcon, isPlayerSafePinImage } from '../../lib/pins'
import { ROOM_TEXT_MAX_LENGTH } from '../../lib/roomText'
import { isPointActionKind, isPointActionRejection } from '../../lib/pointActions'
import { isLetterVia, type LetterVia } from '../../lib/correio'
import { isNoiseDirection } from '../../lib/noise'
import type { OwnTokenElsewhere } from '../../lib/fogFilter'
import { ABALO_SETAS, type AbaloSeta } from '../../lib/abalo'
import { TOKEN_ACTION_REPLY_MAX_LENGTH } from '../../lib/tokenActions'
import { ESPIAR_DURACAO_MAX_MS, parseEspiada } from '../../lib/espiar'
import { O_QUE_MAX } from '../../regras/ecoDoMecanismo'
import { ehForcaDoEco } from '../protocoloDoEco'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos que o jogador usa; os nomes de antes ficam por apelido.
import { ehTextoAte as isBoundedString, ehNumeroFinito as isFiniteNumber, isRecord } from '../../lib/fio/validar'
import { type AbaloMessage, type DoorRequestAnswer, type NoiseMessage, type NotebookMessage, type NoteEntry, type NotesAwayMessage, type NotesRecolherMessage, PARTY_MAX_MEMBERS, PARTY_NAME_SUFFIX_MAX, PARTY_TOKEN_IDS_MAX, type PartyMember, type PartyUpdateMessage, type PeekHostMessage, type PinShowMessage, type RoomTextMessage, type SceneAlarmEndMessage, type SceneAlarmMessage, type SceneNoteMessage, SEAT_OPTION_NAME_MAX_LENGTH, SEAT_OPTIONS_MAX, type SeatOption, type SeatOptionsMessage, type SecretCheckClosedMessage, type SecretCheckMessage } from './mensagensDoMestre'
import { ALARM_MAX_LENGTH, AWAY_NOTES_MAX, NAME_MAX_LENGTH, NAME_MIN_LENGTH, NOTE_MAX_LENGTH, NOTEBOOK_MAX_NOTES, REQ_ID_MAX_LENGTH, SECRET_CHECK_LABEL_MAX_LENGTH, SECRET_CHECK_RESULT_MAX, SECRET_CHECK_RESULT_MIN, TRAVEL_DENY_TEXT_MAX_LENGTH } from './limitesDoProtocolo'
import type { HostMessage } from './todasAsMensagensDoMestre'

/** A resposta do mestre ao pedido da porta, como o jogador a recebe. */
export interface DoorRequestAnswerMessage {
  type: 'door.request.answer'
  answer: DoorRequestAnswer
  /** "Resposta só para <jogador>": o que o mestre escreveu, aparado. Ausente = só o veredito. */
  reply?: string
}

/**
 * Valida o `door.request.answer` que o jogador recebe. O `reply` sai aparado;
 * fora de forma, só espaço ou acima do teto, ele cai sozinho e o veredito
 * fica (como no `parseTokenActionHostMessage`). Mestre antigo não manda `reply`.
 */
export function parseDoorRequestAnswer(value: unknown): DoorRequestAnswerMessage | null {
  if (!isRecord(value) || value.type !== 'door.request.answer') return null
  const { answer, reply } = value
  if (answer !== 'opened' && answer !== 'denied') return null
  const said = isBoundedString(reply, 1, TOKEN_ACTION_REPLY_MAX_LENGTH) ? reply.trim() : ''
  return said === '' ? { type: 'door.request.answer', answer } : { type: 'door.request.answer', answer, reply: said }
}

/**
 * Valida o `scene.alarm` que o jogador recebe, no molde do `scene.note`: forma
 * errada, texto vazio ou acima do teto recusam a mensagem inteira. Devolve
 * cópia só com os campos conhecidos.
 */
export function parseSceneAlarm(value: unknown): SceneAlarmMessage | null {
  if (!isRecord(value) || value.type !== 'scene.alarm') return null
  const { id, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, ALARM_MAX_LENGTH)) return null
  return { type: 'scene.alarm', id, text }
}

/** Valida o `scene.alarm.end`; `null` para qualquer outra forma. */
export function parseSceneAlarmEnd(value: unknown): SceneAlarmEndMessage | null {
  if (!isRecord(value) || value.type !== 'scene.alarm.end') return null
  const { id } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  return { type: 'scene.alarm.end', id }
}

/**
 * O motivo do `pin.travel.denied` que o jogador recebe: texto de 1 a
 * `TRAVEL_DENY_TEXT_MAX_LENGTH`. Qualquer outra coisa vale "sem motivo" — a
 * recusa continua valendo, só a frase não chega: o jogador precisa saber que
 * não passou mesmo que o motivo venha estragado.
 */
export function parseTravelDenyText(value: unknown): string | undefined {
  return isBoundedString(value, 1, TRAVEL_DENY_TEXT_MAX_LENGTH) ? value : undefined
}

/**
 * Valida o `scene.note` que o jogador recebe. O mestre é confiável, mas o
 * texto vai para a tela: forma errada, texto vazio ou acima do teto recusam a
 * mensagem inteira em vez de mostrar um pedaço. Devolve cópia só com os campos
 * conhecidos.
 */
export function parseSceneNote(value: unknown): SceneNoteMessage | null {
  if (!isRecord(value) || value.type !== 'scene.note') return null
  const { id, text, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  const sender = parseLetterSender(value)
  if (sender === null) return null
  const note: SceneNoteMessage = { type: 'scene.note', id, text }
  if (at !== undefined) {
    // Presente e fora da forma recusa inteiro, como o resto: hora torta no caderno é pior que recado nenhum.
    if (!isNoteTime(at)) return null
    note.at = at
  }
  // Só `true` marca: qualquer outro valor é recado comum, sem faixa.
  if (value.onlyYou === true) note.onlyYou = true
  return sender === undefined ? note : { ...note, ...sender }
}

/** O `notes.recolher` do Desfazer do mestre: só ids bons; lista vazia ou torta recusa a mensagem. */
export function parseNotesRecolher(value: unknown): NotesRecolherMessage | null {
  if (!isRecord(value) || value.type !== 'notes.recolher' || !Array.isArray(value.ids)) return null
  const ids = value.ids.filter((id): id is string => isBoundedString(id, 1, REQ_ID_MAX_LENGTH)).slice(0, NOTEBOOK_MAX_NOTES)
  return ids.length === 0 ? null : { type: 'notes.recolher', ids }
}

export function isNoteTime(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0
}

function isAbaloSeta(value: unknown): value is AbaloSeta {
  return typeof value === 'string' && ABALO_SETAS.some((seta) => seta === value)
}

/**
 * Valida o `pin.show` que o jogador recebe. Devolve cópia só com os campos do
 * cartão. Pino de viagem, tipo ou símbolo desconhecido e forma errada recusam
 * a mensagem inteira; imagem em texto que não é data URL vira `null` — o
 * `<img>` do jogador nunca recebe caminho do disco do mestre nem outro esquema.
 */
export function parsePinShow(value: unknown): PinShowMessage | null {
  if (!isRecord(value) || value.type !== 'pin.show' || !isRecord(value.pin)) return null
  const { id, kind, icon, description, image } = value.pin
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (kind !== 'exclamacao' && kind !== 'interrogacao') return null
  if (typeof description !== 'string') return null
  if (image !== null && typeof image !== 'string') return null
  if (icon !== undefined && !isPinIcon(icon)) return null
  const pin: PinCard = { id, kind, description, image: isPlayerSafePinImage(image) ? image : null }
  if (icon !== undefined) pin.icon = icon
  return { type: 'pin.show', pin }
}

/**
 * Valida o `abalo` que o jogador recebe. Mesma regra do recado: forma errada,
 * texto vazio ou acima do teto recusam a mensagem inteira. A `seta` que este
 * jogador não conhece (mestre mais novo) cai sozinha — o texto ainda vale.
 * Devolve cópia só com os campos conhecidos.
 */
export function parseAbalo(value: unknown): AbaloMessage | null {
  if (!isRecord(value) || value.type !== 'abalo') return null
  const { id, text, at, forte, seta } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, NOTE_MAX_LENGTH)) return null
  if (!isNoteTime(at) || typeof forte !== 'boolean') return null
  const parsed: AbaloMessage = { type: 'abalo', id, text, at, forte }
  if (forte && isAbaloSeta(seta)) parsed.seta = seta
  return parsed
}

/**
 * CORREIO: `from` e `via` do bilhete entregue. `undefined` = nenhum dos dois
 * (recado do mestre); `null` = um só, nome fora da forma ou meio desconhecido —
 * recusa o recado inteiro, como a cor do laser: remetente pela metade mentiria.
 */
function parseLetterSender(value: Record<string, unknown>): { from: string; via: LetterVia } | null | undefined {
  const { from, via } = value
  if (from === undefined && via === undefined) return undefined
  if (!isRoomName(from) || !isLetterVia(via)) return null
  return { from, via }
}

function parseNoteEntry(value: unknown): NoteEntry | null {
  if (!isRecord(value)) return null
  const { id, text, at } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH) || !isBoundedString(text, 1, NOTE_MAX_LENGTH) || !isNoteTime(at)) return null
  const sender = parseLetterSender(value)
  if (sender === null) return null
  return sender === undefined ? { id, text, at } : { id, text, at, ...sender }
}

/** O resultado do teste secreto vale: inteiro dentro da faixa. */
export function isSecretCheckResult(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= SECRET_CHECK_RESULT_MIN && value <= SECRET_CHECK_RESULT_MAX
}

/**
 * Valida o `secret.check` que o jogador recebe. Devolve cópia só com `id` e
 * `label`: campo a mais (uma lista de quem mais foi escolhido) não chega à tela.
 */
export function parseSecretCheck(value: unknown): SecretCheckMessage | null {
  if (!isRecord(value) || value.type !== 'secret.check') return null
  const { id, label } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(label, 1, SECRET_CHECK_LABEL_MAX_LENGTH)) return null
  return { type: 'secret.check', id, label }
}

/** Valida o `secret.check.closed` que o jogador recebe. */
export function parseSecretCheckClosed(value: unknown): SecretCheckClosedMessage | null {
  if (!isRecord(value) || value.type !== 'secret.check.closed') return null
  return isBoundedString(value.id, 1, REQ_ID_MAX_LENGTH) ? { type: 'secret.check.closed', id: value.id } : null
}

/**
 * Valida o `noise` que o jogador recebe. Devolve cópia só com `id`, `dir` e, no eco do
 * mecanismo, a frase e o volume: campo a mais (uma posição, um nome) não chega ao estado da tela.
 */
export function parseNoiseMessage(value: unknown): NoiseMessage | null {
  if (!isRecord(value) || value.type !== 'noise') return null
  const { id, dir, oQue, som } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isNoiseDirection(dir)) return null
  return { type: 'noise', id, dir, ...(isBoundedString(oQue, 1, O_QUE_MAX) ? { oQue } : {}), ...(ehForcaDoEco(som) ? { som } : {}) }
}

/**
 * Valida o `party.update` que o jogador recebe. Os nomes vão para a tela:
 * qualquer membro malformado (nome vazio ou acima do teto, `where` fora dos
 * três) recusa a lista inteira em vez de mostrar metade do grupo. Devolve
 * cópia só com os campos conhecidos: um `sceneId` que viesse junto não passa.
 */
export function parsePartyUpdate(value: unknown): PartyUpdateMessage | null {
  if (!isRecord(value) || value.type !== 'party.update') return null
  const { members } = value
  if (!Array.isArray(members) || members.length > PARTY_MAX_MEMBERS) return null
  const parsed: PartyMember[] = []
  for (const member of members) {
    if (!isRecord(member)) return null
    const { playerId, name, where } = member
    if (!isBoundedString(playerId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(name, NAME_MIN_LENGTH, NAME_MAX_LENGTH + PARTY_NAME_SUFFIX_MAX)) return null
    if (where !== 'aqui' && where !== 'longe' && where !== 'fora') return null
    const { tokenIds } = member
    if (tokenIds === undefined) {
      parsed.push({ playerId, name, where })
      continue
    }
    if (!Array.isArray(tokenIds) || tokenIds.length === 0 || tokenIds.length > PARTY_TOKEN_IDS_MAX) return null
    if (!tokenIds.every((id: unknown): id is string => isBoundedString(id, 1, REQ_ID_MAX_LENGTH))) return null
    parsed.push({ playerId, name, where, tokenIds: [...tokenIds] })
  }
  return { type: 'party.update', members: parsed }
}

/**
 * Valida o `seat.options` que o jogador recebe. Os nomes vão para a tela: item
 * malformado (id ou nome vazio, nome acima do teto) ou lista acima do teto
 * recusam a lista inteira. Devolve cópia só com id e nome.
 */
export function parseSeatOptions(value: unknown): SeatOptionsMessage | null {
  if (!isRecord(value) || value.type !== 'seat.options') return null
  const { tokens } = value
  if (!Array.isArray(tokens) || tokens.length > SEAT_OPTIONS_MAX) return null
  const parsed: SeatOption[] = []
  for (const item of tokens) {
    if (!isRecord(item)) return null
    const { tokenId, name } = item
    if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH)) return null
    if (!isBoundedString(name, 1, SEAT_OPTION_NAME_MAX_LENGTH)) return null
    parsed.push({ tokenId, name })
  }
  return { type: 'seat.options', tokens: parsed }
}

export type PointActionReply = Extract<HostMessage, { type: 'point.action.answer' } | { type: 'point.action.rejected' }>

/**
 * Valida a resposta (ou a recusa) da AÇÃO NO PONTO que o jogador recebe.
 * Qualquer valor fora do conhecido recusa a mensagem inteira: o texto que o
 * jogador lê sai daqui, e um "talvez" não pode virar "O mestre viu".
 */
export function parsePointActionReply(value: unknown): PointActionReply | null {
  if (!isRecord(value)) return null
  if (value.type === 'point.action.answer') {
    const { action, answer } = value
    if (!isPointActionKind(action) || (answer !== 'nothing' && answer !== 'seen')) return null
    return { type: 'point.action.answer', action, answer }
  }
  if (value.type === 'point.action.rejected') {
    const { reason } = value
    if (!isPointActionRejection(reason)) return null
    return { type: 'point.action.rejected', reason }
  }
  return null
}

/**
 * Valida o caderno que o jogador recebe. Até `NOTEBOOK_MAX_NOTES` itens, cada
 * um com id, texto dentro do teto e hora; um item ruim recusa a mensagem
 * inteira (não mostra caderno pela metade). Devolve cópia só com os campos
 * conhecidos.
 */
export function parseNotebook(value: unknown): NotebookMessage | null {
  if (!isRecord(value) || value.type !== 'notes.book') return null
  const { notes } = value
  if (!Array.isArray(notes) || notes.length > NOTEBOOK_MAX_NOTES) return null
  const parsed: NoteEntry[] = []
  for (const item of notes) {
    const entry = parseNoteEntry(item)
    if (entry === null) return null
    parsed.push(entry)
  }
  const { unread } = value
  if (unread === undefined) return { type: 'notes.book', notes: parsed }
  if (!Array.isArray(unread) || unread.length > NOTEBOOK_MAX_NOTES) return null
  // Só vale marcar o que está no caderno: id solto não acende ponto de nada.
  const known = new Set(parsed.map((entry) => entry.id))
  const marked: string[] = []
  for (const id of unread) {
    if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
    if (known.has(id)) marked.push(id)
  }
  return { type: 'notes.book', notes: parsed, unread: marked }
}

/**
 * Valida a fila de quem esteve fora. De 1 a `AWAY_NOTES_MAX` itens (fila vazia
 * não abre cartão), cada um com id, texto dentro do teto e hora; um item ruim
 * recusa a mensagem inteira. Devolve cópia só com os campos conhecidos.
 */
export function parseNotesAway(value: unknown): NotesAwayMessage | null {
  if (!isRecord(value) || value.type !== 'notes.away') return null
  const { notes } = value
  if (!Array.isArray(notes) || notes.length === 0 || notes.length > AWAY_NOTES_MAX) return null
  const parsed: NoteEntry[] = []
  for (const item of notes) {
    const entry = parseNoteEntry(item)
    if (entry === null) return null
    parsed.push(entry)
  }
  return { type: 'notes.away', notes: parsed }
}

/** Folga para o sufixo que o host põe em nome repetido ("Ana (2)", ver `uniqueName`). */
export const NAME_SUFFIX_ROOM = 8

/** Nome de jogador como o host o manda (com o sufixo de nome repetido). */
export function isRoomName(value: unknown): value is string {
  return isBoundedString(value, NAME_MIN_LENGTH, NAME_MAX_LENGTH + NAME_SUFFIX_ROOM)
}

/**
 * Valida o que o jogador recebe do ESPIAR. Mesma regra do caderno: forma
 * errada, recorte ruim (`parseEspiada`) ou tempo fora de (0, teto] recusam a
 * mensagem inteira; devolve só os campos conhecidos — um nome de cena que
 * viesse junto fica para trás. Motivo de recusa desconhecido vira o genérico.
 */
export function parsePeekHostMessage(value: unknown): PeekHostMessage | null {
  if (!isRecord(value)) return null
  const { pinId } = value
  if (!isBoundedString(pinId, 1, REQ_ID_MAX_LENGTH)) return null
  if (value.type === 'pin.peek.rejected') {
    return { type: 'pin.peek.rejected', pinId, reason: value.reason === 'too_soon' ? 'too_soon' : 'unavailable' }
  }
  if (value.type !== 'pin.peek.view') return null
  const { durationMs } = value
  if (!isFiniteNumber(durationMs) || durationMs <= 0 || durationMs > ESPIAR_DURACAO_MAX_MS) return null
  const view = parseEspiada(value.view)
  return view === null ? null : { type: 'pin.peek.view', pinId, durationMs, view }
}

/**
 * Valida o `room.text` que o jogador recebe. Mesma regra do recado: forma
 * errada, texto vazio ou acima do teto recusam a mensagem inteira. O título
 * pode vir vazio (nome da Sala oculto do jogador).
 */
export function parseRoomText(value: unknown): RoomTextMessage | null {
  if (!isRecord(value) || value.type !== 'room.text') return null
  const { id, title, text } = value
  if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
  if (!isBoundedString(title, 0, ROOM_TEXT_MAX_LENGTH)) return null
  if (!isBoundedString(text, 1, ROOM_TEXT_MAX_LENGTH)) return null
  return { type: 'room.text', id, title, text }
}

/**
 * Valida o `snapshot.elsewhere` que o jogador recebe: lista de fichas dele em
 * outra cena, cada uma com id (do tamanho que o `view.switch` aceita de volta),
 * nome e Sala em texto ('' vale). Qualquer item fora da forma recusa a lista
 * inteira. Devolve cópia só com os três campos.
 */
export function parseElsewhere(value: unknown): OwnTokenElsewhere[] | null {
  if (!Array.isArray(value)) return null
  const parsed: OwnTokenElsewhere[] = []
  for (const item of value) {
    if (!isRecord(item)) return null
    const { tokenId, name, room } = item
    if (!isBoundedString(tokenId, 1, REQ_ID_MAX_LENGTH) || typeof name !== 'string' || typeof room !== 'string') return null
    parsed.push({ tokenId, name, room })
  }
  return parsed
}

/**
 * Teto da lista `places`: bem acima do que o host guarda por jogador (8), bem
 * abaixo de um host hostil inflando a memória da tela.
 */
export const PLACES_MAX = 32

/** Os campos de LUGARES de um snapshot, já conferidos. */
export interface SnapshotPlaces {
  place?: string
  places?: string[]
}

/**
 * Valida `place` e `places` do snapshot que o jogador recebe. Ausentes valem
 * (mestre antigo); presentes e tortos — id que não é texto curto, lista acima
 * do teto ou com item torto — devolvem `null`; o jogador ignora os dois e
 * fica com o resto da tela (leitor tolerante, Fase 2 da arrumação).
 */
export function parseSnapshotPlaces(value: Record<string, unknown>): SnapshotPlaces | null {
  const { place, places } = value
  const parsed: SnapshotPlaces = {}
  if (place !== undefined) {
    if (!isBoundedString(place, 1, REQ_ID_MAX_LENGTH)) return null
    parsed.place = place
  }
  if (places !== undefined) {
    if (!Array.isArray(places) || places.length > PLACES_MAX) return null
    const ids: string[] = []
    for (const id of places) {
      if (!isBoundedString(id, 1, REQ_ID_MAX_LENGTH)) return null
      ids.push(id)
    }
    parsed.places = ids
  }
  return parsed
}
