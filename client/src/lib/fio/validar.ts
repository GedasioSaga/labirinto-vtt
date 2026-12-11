/**
 * VALIDADORES DO FIO (Fase 2 da arrumação, item 2): um lugar só para as conferências básicas
 * que o mestre (`net/protocol.ts`, `net/protocoloDo*.ts`) e o jogador (`player/playerConnection.ts`)
 * faziam cada um com a sua cópia. Puro: sem React, store, Pixi nem rede.
 *
 * Tudo o que chega pela rede é `unknown` até passar por aqui (ou por um leitor que use isto).
 */

/** Objeto simples: não `null` e não lista. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Número de verdade: sem `NaN` nem infinito. */
export function ehNumeroFinito(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/** Texto com tamanho entre `min` e `max`, inclusive. */
export function ehTextoAte(value: unknown, min: number, max: number): value is string {
  return typeof value === 'string' && value.length >= min && value.length <= max
}

/** Lista só de textos (a vazia vale). */
export function ehListaDeTextos(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/** O texto cru da rede como objeto: JSON que não abre, ou que não é objeto, vira `null`. */
export function lerObjetoDoFio(raw: unknown): Record<string, unknown> | null {
  if (typeof raw !== 'string') return null
  let data: unknown
  try {
    data = JSON.parse(raw)
  } catch {
    return null
  }
  return isRecord(data) ? data : null
}
