import { describe, expect, it } from 'vitest'
import { catalogoDosJogosDeMesa } from './catalogoDosJogosDeMesa'
import { damas, domino, xadrez } from './jogosDeMesa/index'

/**
 * F0 dos jogos de mesa (docs/design/jogos-de-mesa/PLANO.md §7): o motor do
 * estúdio copiado sem mudar nada roda dentro do app. Os testes do estúdio são
 * de `node:test` com caminho do estúdio, então aqui fica um teste de fumaça por
 * jogo: começa, faz um lance válido e, no dominó, a visão de um lugar não traz
 * a mão dos outros.
 */

describe('catálogo dos jogos de mesa', () => {
  it('tem xadrez, damas, dominó, uno, truco, blackjack, buraco e pôquer com os lugares certos', () => {
    const lugares = Object.fromEntries(Object.values(catalogoDosJogosDeMesa).map((m) => [m.id, m.lugares]))
    expect(lugares).toEqual({ xadrez: { min: 2, max: 2 }, damas: { min: 2, max: 2 }, domino: { min: 2, max: 4 }, uno: { min: 2, max: 8 }, truco: { min: 2, max: 4 }, blackjack: { min: 1, max: 7 }, buraco: { min: 2, max: 4 }, poquer: { min: 2, max: 9 } })
  })
})

describe('fumaça do motor copiado', () => {
  it('xadrez: começa com as brancas e aceita e2-e4', () => {
    const estado = xadrez.comecar(2, 1)
    expect(xadrez.vez(estado)).toBe(0)
    const lance = xadrez.lancesValidos(estado, 0).find((l) => l.de === 'e2' && l.para === 'e4')
    expect(lance).toBeDefined()
    if (lance === undefined) return
    const resposta = xadrez.jogar(estado, 0, lance)
    expect(resposta.ok).toBe(true)
    if (resposta.ok) expect(xadrez.vez(resposta.estado)).toBe(1)
  })

  it('damas: começa com as claras e o primeiro lance válido passa a vez', () => {
    const estado = damas.comecar(2, 1)
    const lances = damas.lancesValidos(estado, 0)
    expect(lances.length).toBeGreaterThan(0)
    const primeiro = lances[0]
    if (primeiro === undefined) return
    const resposta = damas.jogar(estado, 0, primeiro)
    expect(resposta.ok).toBe(true)
    if (resposta.ok) expect(damas.vez(resposta.estado)).toBe(1)
  })

  it('dominó a 4: cada lugar vê só a própria mão, quem assiste não vê mão nenhuma', () => {
    const estado = domino.comecar(4, 1234)
    for (let lugar = 0; lugar < 4; lugar++) {
      const visao = domino.visaoDoLugar(estado, lugar)
      expect(visao.minhaMao).toEqual(estado.maos[lugar])
      expect(visao.quantidadeNaMao).toEqual([7, 7, 7, 7])
      const texto = JSON.stringify(visao)
      const alheias = estado.maos.filter((_, outro) => outro !== lugar).flat()
      // As peças são únicas e a mesa está vazia: qualquer peça alheia no JSON seria vazamento.
      expect(alheias.filter((p) => texto.includes(`[${p[0]},${p[1]}]`))).toEqual([])
    }
    expect(domino.visaoDoLugar(estado, null).minhaMao).toBeNull()
    const vez = domino.vez(estado)
    expect(vez).not.toBeNull()
    if (vez === null) return
    const primeiro = domino.lancesValidos(estado, vez)[0]
    expect(primeiro).toBeDefined()
    if (primeiro === undefined) return
    expect(domino.jogar(estado, vez, primeiro).ok).toBe(true)
  })
})
