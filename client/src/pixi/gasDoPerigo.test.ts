import { describe, expect, it } from 'vitest'
import type { PlayerHazard } from '../lib/hazards'
import { corVivaDoGas, ehGas, olhosNaSala, OLHOS_NO_GAS } from './gasDoPerigo'

const SALA = [
  { x: 0, y: 0 },
  { x: 500, y: 0 },
  { x: 500, y: 400 },
  { x: 0, y: 400 },
]
const perigo = (kind: PlayerHazard['kind'], cor?: string): PlayerHazard => ({ kind, points: SALA, ...(cor === undefined ? {} : { cor }) })

describe('gás do perigo', () => {
  it('só a fumaça e o vapor COM cor viram gás; sem cor, e no fogo e na água, fica a cor chapada de sempre', () => {
    expect([perigo('fumaca', '#c98fa8'), perigo('vapor', '#8a4fc4')].map(ehGas)).toEqual([true, true])
    expect([perigo('fumaca'), perigo('vapor'), perigo('fogo', '#c98fa8'), perigo('agua', '#c98fa8'), perigo('fumaca', 'rosa')].map(ehGas)).toEqual([false, false, false, false, false])
    // A cor sai mais viva, e continua a mesma cor: no rosa, o vermelho manda e o verde é o menor.
    const [r, g, b] = corVivaDoGas('#c98fa8')
    expect(r).toBeGreaterThan(0xc9 / 255)
    expect(g).toBeLessThan(b)
  })

  it('o gás só se abre em volta do olho que está DENTRO da sala: a sala vista pela porta continua presa à visão', () => {
    const dentro = { x: 250, y: 200, raio: 100 }
    const fora = { x: 700, y: 200, raio: 900 }
    expect(olhosNaSala(perigo('fumaca', '#c98fa8'), [fora, dentro])).toEqual([dentro])
    expect(olhosNaSala(perigo('fumaca', '#c98fa8'), [fora])).toEqual([])
    expect(olhosNaSala(perigo('fumaca', '#c98fa8'), Array.from({ length: 9 }, () => dentro))).toHaveLength(OLHOS_NO_GAS)
  })
})
