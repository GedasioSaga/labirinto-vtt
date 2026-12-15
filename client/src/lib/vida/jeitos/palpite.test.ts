/**
 * O PALPITE (R2.2): o lugar que o programa sugere para cada jeito fica a até 20 casas, numa sala válida (nunca a
 * secreta dos outros nem atrás de porta trancada), e o móvel ocupado na mesma hora fica para o próximo.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Token, Wall } from '../../../types/map'
import { JEITOS_DA_FICHA, type OndeDoDia } from '../../../types/mapa/diaDaFicha'
import type { TipoMobilia } from '../../mobilia/tipos'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { ficha, parede, porta, sala } from '../../perigoPlanta.fixture'
import { PALPITE_CASAS, RONDA_DE_FABRICA } from '../../../regras/vida/jeitos'
import { salaOnde } from '../sala'
import { palpiteDoDia } from './palpite'

const GRID = 50

/**
 * Praça 0-1000 x 0-600; Cofre SECRETO 1000-1300 x 0-300 (porta aberta para a praça); Depósito 1000-1300 x 300-600
 * atrás de porta TRANCADA; Galpão 0-1000 x 600-2000 (porta aberta para a praça). Cofre e depósito têm cama, balcão e
 * bancada, sempre mais perto que os da praça para quem está na beira leste: o palpite nunca pode escolher os de lá.
 */
const PAREDES: Wall[] = [
  parede('topo', 0, 0, 1300, 0),
  parede('oeste', 0, 0, 0, 2000),
  parede('leste-alto', 1300, 0, 1300, 600),
  parede('x1000-a', 1000, 0, 1000, 100),
  parede('porta-do-cofre', 1000, 100, 1000, 150, porta(true)),
  parede('x1000-b', 1000, 150, 1000, 400),
  parede('porta-do-deposito', 1000, 400, 1000, 450, { ...porta(false), locked: true }),
  parede('x1000-c', 1000, 450, 1000, 2000),
  parede('cofre-deposito', 1000, 300, 1300, 300),
  parede('y600-a', 0, 600, 450, 600),
  parede('porta-do-galpao', 450, 600, 500, 600, porta(true)),
  parede('y600-b', 500, 600, 1300, 600),
  parede('fundo', 0, 2000, 1000, 2000),
]

const movel = (id: string, mobilia: TipoMobilia, x: number, y: number): Prop => ({ id, src: '', x, y, width: 100, height: 50, linkedMapPath: null, mobilia })

const MOVEIS: Prop[] = [
  movel('p-balcao', 'balcao', 300, 150),
  movel('p-catre', 'catre', 800, 450),
  movel('p-banco', 'bancoCorrido', 500, 520),
  movel('p-bancada', 'bancadaDeFerramentas', 200, 900),
  movel('cofre-catre', 'catre', 1150, 200),
  movel('cofre-balcao', 'balcao', 1200, 80),
  movel('deposito-catre', 'catre', 1150, 450),
  movel('deposito-bancada', 'bancadaDeFerramentas', 1200, 540),
  // Longe demais de toda a praça (mais de 20 casas).
  movel('galpao-fundo-catre', 'catre', 500, 1940),
]

function vila(tokens: Token[]): MapData {
  return {
    ...createEmptyMap('m', 'Vila', 26, 40, GRID),
    walls: PAREDES,
    regions: [sala('praca', 'Praça', 0, 0, 1000, 600), sala('cofre', 'Cofre', 1000, 0, 1300, 300, { secret: true }), sala('deposito', 'Depósito', 1000, 300, 1300, 600), sala('galpao', 'Galpão', 0, 600, 1000, 2000)],
    props: MOVEIS,
    tokens,
  }
}

/** Onde a linha leva a ficha (o ponto do móvel, cada ponto da ronda, o centro do "perto"); a sala inteira não tem ponto. */
function pontosDe(onde: OndeDoDia): Array<{ x: number; y: number }> {
  if (onde.t === 'ronda') return onde.pontos
  if (onde.t === 'sala') return []
  return [{ x: onde.x, y: onde.y }]
}

describe('o palpite do dia (R2.2)', () => {
  it('robô: cada jeito, de 24 lugares sorteados, só escolhe lugar a até 20 casas, em sala válida e com caminho', () => {
    const sorte = mulberry32(20)
    let moveis = 0
    let rondas = 0
    for (let i = 0; i < 24; i += 1) {
      // Metade na praça (perto do cofre e do depósito), metade no galpão.
      const naPraca = i % 2 === 0
      const x = naPraca ? 600 + sorte() * 350 : 100 + sorte() * 800
      const y = naPraca ? 60 + sorte() * 480 : 650 + sorte() * 1300
      const token = ficha('npc', Math.round(x), Math.round(y))
      const map = vila([token])
      const salaDela = salaOnde(map, token, 0)
      for (const jeito of JEITOS_DA_FICHA) {
        const { dia } = palpiteDoDia(map, token, jeito)
        for (const hora of ['dia', 'tarde', 'noite'] as const) {
          const { faz, onde } = dia[hora]
          const caso = `${jeito} em (${token.x}, ${token.y}), ${hora}: ${faz} ${JSON.stringify(onde)}`
          if (onde.t === 'sala') expect(onde.id, caso).toBe(salaDela)
          if (onde.t === 'movel') {
            moveis += 1
            const prop = MOVEIS.find((p) => p.id === onde.id)
            expect(prop, caso).toBeDefined()
            if (prop !== undefined) expect(Math.hypot(prop.x - token.x, prop.y - token.y), caso).toBeLessThanOrEqual(PALPITE_CASAS * GRID)
          }
          if (onde.t === 'ronda') {
            rondas += 1
            expect(onde.pontos.length, caso).toBeGreaterThanOrEqual(2)
            for (const p of onde.pontos) expect(Math.hypot(p.x - token.x, p.y - token.y), caso).toBeLessThanOrEqual(RONDA_DE_FABRICA.raioCasas * GRID + GRID)
          }
          for (const p of pontosDe(onde)) {
            const onde2 = salaOnde(map, p, 0)
            // Sala válida: a da praça ou a do galpão; nunca o cofre secreto nem o depósito trancado.
            expect(['praca', 'galpao'], caso).toContain(onde2)
            if (onde.t === 'ronda') expect(onde2, caso).toBe(salaDela)
          }
        }
      }
    }
    // O robô viu os dois casos de verdade: móveis achados e rondas feitas.
    expect(moveis).toBeGreaterThan(20)
    expect(rondas).toBeGreaterThan(20)
  })

  it('o vendedor atende no balcão e dorme no catre; o segundo, com os dois ocupados, fica onde está e diz o que faltou', () => {
    const primeiro = ficha('vendedor-1', 400, 300)
    const um = palpiteDoDia(vila([primeiro]), primeiro, 'vendedor')
    expect(um.dia.dia.onde).toMatchObject({ t: 'movel', id: 'p-balcao' })
    expect(um.dia.noite.onde).toMatchObject({ t: 'movel', id: 'p-catre' })
    expect(um.faltou).toEqual([])
    const segundo = ficha('vendedor-2', 450, 300)
    const comOPrimeiro = vila([{ ...primeiro, vida: { jeito: 'vendedor', dia: um.dia } }, segundo])
    const dois = palpiteDoDia(comOPrimeiro, segundo, 'vendedor')
    expect(dois.dia.dia.onde).toEqual({ t: 'ponto', x: 450, y: 300 })
    expect(dois.dia.noite.onde).toEqual({ t: 'ponto', x: 450, y: 300 })
    expect(dois.faltou).toEqual(['atende', 'dorme'])
  })
})
