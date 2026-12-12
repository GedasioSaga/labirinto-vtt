/** O corte de texto no teto de cada campo, sem meia letra no fim (saíram do `protocol.ts`, Fase 3). */

import { SEAT_OPTION_NAME_MAX_LENGTH } from './mensagensDoMestre'
import { ALARM_MAX_LENGTH, NOTE_MAX_LENGTH, SECRET_CHECK_LABEL_MAX_LENGTH, TRAVEL_DENY_TEXT_MAX_LENGTH } from './limitesDoProtocolo'

/** O nome da ficha cortado no teto da lista, pela mesma regra do recado. */
export function clampSeatOptionName(name: string): string {
  return clampTextTo(name, SEAT_OPTION_NAME_MAX_LENGTH)
}

/**
 * Corta o recado no teto. Não deixa meia letra no fim: um emoji partido ao
 * meio (surrogate alto sozinho) viraria um losango de erro na tela do jogador.
 */
export function clampNoteText(text: string): string {
  return clampTextTo(text, NOTE_MAX_LENGTH)
}

/** O mesmo corte do recado, no teto do alarme (`ALARM_MAX_LENGTH`). */
export function clampAlarmText(text: string): string {
  return clampTextTo(text, ALARM_MAX_LENGTH)
}

/** O motivo do "Não, porque…" cortado no teto dele, pela mesma regra do recado. */
export function clampTravelDenyText(text: string): string {
  return clampTextTo(text, TRAVEL_DENY_TEXT_MAX_LENGTH)
}

function clampTextTo(text: string, max: number): string {
  if (text.length <= max) return text
  const cut = text.slice(0, max)
  const last = cut.charCodeAt(cut.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}

/**
 * Nome do teste secreto como sai para o jogador: aparado e cortado no teto,
 * sem meia letra no fim (mesma regra do recado).
 */
export function clampSecretCheckLabel(label: string): string {
  const trimmed = label.trim()
  if (trimmed.length <= SECRET_CHECK_LABEL_MAX_LENGTH) return trimmed
  const cut = trimmed.slice(0, SECRET_CHECK_LABEL_MAX_LENGTH)
  const last = cut.charCodeAt(cut.length - 1)
  return last >= 0xd800 && last <= 0xdbff ? cut.slice(0, -1) : cut
}
