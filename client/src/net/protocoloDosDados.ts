/**
 * ROLAGEM COM FÓRMULA E ROLAGEM RESERVADA (22/12/2026, item 41): o pedido de vários dados juntos, ou só para o mestre.
 * Tipo próprio, e não um campo a mais no `dice.roll`: o mestre antigo recusa o que não conhece, em vez de rolar pela
 * metade ou de mostrar a todos. A página usa o `dice.roll` quando não há `mais` nem `soMestre`.
 */
import { parseDiceRequest, type DiceRequest } from '../lib/dice'

export interface DiceRolarMessage extends DiceRequest {
  type: 'dice.rolar'
  /** Só quem rolou e o mestre veem. */
  soMestre?: true
}

/**
 * Só o pedido passa: resultado, total e nome que viessem ficam para trás. `soMestre` torto recusa tudo: rolar em público
 * o que a jogadora quis esconder é pior que não rolar.
 */
export function parseDiceRolar(value: Record<string, unknown>): DiceRolarMessage | null {
  const request = parseDiceRequest(value)
  if (request === null || (value.soMestre !== undefined && value.soMestre !== true)) return null
  return { type: 'dice.rolar', ...request, ...(value.soMestre === true ? { soMestre: true } : {}) }
}
