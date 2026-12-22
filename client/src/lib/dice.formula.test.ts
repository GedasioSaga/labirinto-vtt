/**
 * FÓRMULA COM VÁRIOS DADOS (22/12/2026, item 41): "2d6+1d4+3" escrita à mão vira um pedido só, o mestre rola os grupos na
 * ordem e a conta fecha com o texto que a mesa lê.
 */
import { describe, expect, it } from 'vitest'
import { DICE_COUNT_MAX, contaDosDados, formatDiceExpression, ladosDeCadaDado, lerFormulaDeDados, parseDiceRequest, rollDice, somarDadoNaFormula, type DiceRequest } from './dice'

/** O pedido que a fórmula dá; lança com o motivo se ela não é aceita. */
function pedidoDe(texto: string): DiceRequest {
  const lida = lerFormulaDeDados(texto)
  if (!lida.ok) throw new Error(`"${texto}" recusada: ${lida.erro}`)
  return lida.pedido
}

function erroDe(texto: string): string {
  const lida = lerFormulaDeDados(texto)
  return lida.ok ? 'aceita' : lida.erro
}

describe('dice: a fórmula com vários dados', () => {
  it('"2d6+1d4+3" rola os três dados, soma tudo e volta escrita igual', () => {
    const pedido = pedidoDe('2d6+1d4+3')
    // O pedido passa pela mesma porta da rede: o que a tela monta é o que o mestre aceita.
    expect(parseDiceRequest(pedido)).toEqual(pedido)
    const faces = [6, 5, 4]
    const lados: number[] = []
    const rolagem = rollDice(pedido, (sides) => {
      lados.push(sides)
      return faces.shift() ?? 1
    })
    expect(lados).toEqual([6, 6, 4])
    expect(rolagem).toEqual({ results: [6, 5, 4], total: 18 })
    expect(formatDiceExpression(pedido)).toBe('2d6+1d4+3')
    expect(ladosDeCadaDado(pedido)).toEqual([6, 6, 4])
    expect(contaDosDados(pedido)).toBe(3)

    // Do jeito que se escreve com pressa: espaço, letra grande, dado sem número, o menos do teclado e o da tela, o d%.
    expect(formatDiceExpression(pedidoDe(' 2D6 + d4 - 1d8 + 5 - 2 '))).toBe('2d6+1d4−1d8+3')
    expect(formatDiceExpression(pedidoDe('d%−2'))).toBe('1d100−2')
    // O dado que soma vem na frente: a conta é a mesma.
    expect(formatDiceExpression(pedidoDe('3-1d4+2d6'))).toBe('2d6−1d4+3')

    // Cada recusa diz o que houve, para a tela explicar no lugar.
    expect(erroDe(`15d6+${DICE_COUNT_MAX - 14}d4`)).toBe('quantidade')
    expect(erroDe('0d6')).toBe('quantidade')
    expect(erroDe('2d7')).toBe('dado')
    expect(erroDe('2d6+100')).toBe('modificador')
    expect(erroDe('d4+d6+d8+d10+d12+d20+d100')).toBe('termos')
    expect(erroDe('5')).toBe('sem_dado')
    expect(erroDe('-1d4')).toBe('sem_dado')
    expect(erroDe('  ')).toBe('vazia')
    for (const torta of ['2d6 1d4', '2d6+', 'fogo', '2d', '1.5d6', '2d6++3']) expect(erroDe(torta)).toBe('torta')

    // Os botões de dado montam a fórmula por clique, e o mesmo dado aumenta o grupo dele.
    const porClique = [6, 6, 4] as const // as const: os lados do clique são os da mesa, não números soltos
    expect(porClique.reduce((texto: string, lados) => somarDadoNaFormula(texto, lados), '')).toBe('2d6+1d4')
    expect(somarDadoNaFormula('2d6+3', 4)).toBe('2d6+1d4+3')
  })
})
