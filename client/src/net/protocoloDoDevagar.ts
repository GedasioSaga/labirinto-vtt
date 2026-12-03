import { isCoinAmount } from '../lib/troca'
import type { CoinsGiveMessage, ItemGiveMessage } from './protocol'

/**
 * O "DAR A…" E O "PAGAR A…" QUE CHEGAM DEPRESSA DEMAIS (Ficou da F3 dos itens, 03/12/2026;
 * docs/design/itens-rework/PLANO.md). O host lê um `item.give` (e um `coins.give`) por jogador a cada
 * `DOOR_TOGGLE_MIN_INTERVAL_MS` (net/hostSession.ts): cada um monta o recorte da névoa dele, e o toque
 * repetido não pode virar trabalho sem fim para o mestre. Antes, o 2º pedido dentro da janela morria
 * calado: a jogadora dava dois itens seguidos e o segundo ficava na grade dela, sem aviso.
 *
 * Agora o host devolve `dar.devagar` só a quem pediu, com o pedido como chegou e quanto falta. A conexão
 * (player/playerConnection.ts) manda o mesmo pedido de novo UMA vez, passado esse tempo, sem aviso; só se
 * o reenvio também voltar `dar.devagar` a tela diz "Espere um instante e tente de novo".
 *
 * Mora fora do `protocol.ts` (outra sessão mexe nele; o motivo novo no `item.give.rejected` pediria a
 * união `ItemGiveRejection` de lá). Aditiva: jogador antigo ignora o tipo que não conhece (o pedido some,
 * como antes); host antigo nunca a manda. Entrada vinda do host passa por `parseDarDevagar`.
 */

/** O pedido de volta, igual ao que o jogador mandou: a conexão o reenvia sem montar nada. */
export type PedidoDevagar = ItemGiveMessage | CoinsGiveMessage

export interface DarDevagarMessage {
  type: 'dar.devagar'
  pedido: PedidoDevagar
  /** Quanto falta para o host ler o próximo pedido do mesmo tipo deste jogador. */
  esperarMs: number
}

/** Teto dos ids que voltam (a mesma régua do `REQ_ID_MAX_LENGTH` do `protocol.ts`). */
const ID_MAX = 200
/** Teto da espera que a conexão aceita: o host nunca pede mais que a janela da porta; mais que isso é mensagem torta. */
export const DEVAGAR_ESPERA_MAX_MS = 5_000

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function ehId(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0 && value.length <= ID_MAX
}

function lerPedido(value: unknown): PedidoDevagar | null {
  if (!isRecord(value) || !ehId(value.toTokenId)) return null
  if (value.type === 'item.give') return ehId(value.itemId) ? { type: 'item.give', itemId: value.itemId, toTokenId: value.toTokenId } : null
  if (value.type === 'coins.give') return isCoinAmount(value.moedas) && value.moedas > 0 ? { type: 'coins.give', toTokenId: value.toTokenId, moedas: value.moedas } : null
  return null
}

/** A mensagem do host como o jogador a lê; fora de forma, `null` (fica como antes: o pedido some). */
export function parseDarDevagar(value: unknown): DarDevagarMessage | null {
  if (!isRecord(value) || value.type !== 'dar.devagar') return null
  const pedido = lerPedido(value.pedido)
  const esperarMs = value.esperarMs
  if (pedido === null || typeof esperarMs !== 'number' || !Number.isFinite(esperarMs) || esperarMs < 0 || esperarMs > DEVAGAR_ESPERA_MAX_MS) return null
  return { type: 'dar.devagar', pedido, esperarMs: Math.ceil(esperarMs) }
}
