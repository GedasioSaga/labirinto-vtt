/** A FÓRMULA de vários dados (22/12/2026, item 41): o pedido, a conta e o texto. */
import { expect, it } from 'vitest'
import { formatDiceExpression, parseDiceRequest, rollDice } from './dice'

it('a fórmula com vários dados rola cada grupo na ordem, soma com o sinal e se lê como foi escrita; o pedido torto é recusado inteiro', () => {
  const pedido = parseDiceRequest({ count: 2, sides: 6, modifier: 3, mais: [{ count: 1, sides: 4 }, { count: 1, sides: 8, menos: true }] })
  expect(pedido).toEqual({ count: 2, sides: 6, modifier: 3, mais: [{ count: 1, sides: 4 }, { count: 1, sides: 8, menos: true }] })
  if (pedido === null) return
  const lados: number[] = []
  const rolada = rollDice(pedido, (sides) => {
    lados.push(sides)
    return sides - 1
  })
  expect(lados).toEqual([6, 6, 4, 8])
  expect(rolada).toEqual({ results: [5, 5, 3, 7], total: 5 + 5 + 3 - 7 + 3 })
  expect(formatDiceExpression(pedido)).toBe('2d6+1d4−1d8+3')
  // Vazio é o pedido de antes, sem a chave; torto, dado que não existe e dados demais na soma não rolam.
  expect(parseDiceRequest({ count: 1, sides: 20, modifier: 0, mais: [] })).toEqual({ count: 1, sides: 20, modifier: 0 })
  for (const mais of ['1d4', [{ count: 1, sides: 7 }], [{ count: 19, sides: 4 }], [{ count: 1, sides: 4, menos: 'sim' }]]) {
    expect(parseDiceRequest({ count: 2, sides: 6, modifier: 0, mais })).toBeNull()
  }
})
