/**
 * Caracterização do barranco antes da Fase 3 (arrumação de 12/2026): prende a
 * leitura do disco, o barranco vazio, as medidas e a geometria dos riscos e
 * das áreas como estavam em `lib/barranco.ts`, para a partida do arquivo não
 * mudar nada. Importa pela porta de entrada, `lib/barranco`.
 */
import { describe, expect, it } from 'vitest'
import type { MapData } from '../../types/map'
import {
  alturaDoRisco,
  barrancoEstaVazio,
  barrancoOuVazio,
  barrancoVazio,
  comBarranco,
  escalaDoBarranco,
  geosDoBarranco,
  lerBarranco,
  NIVEL_MAXIMO,
  pincelarArea,
  QUADRADO_DO_PROTOTIPO,
  riscarBarranco,
} from '../barranco'
import { createEmptyMap } from '../mapFactory'

const GRADE = 64

/** Resumo estável de uma lista de números: soma e soma ponderada, com 3 casas. */
function digital(valores: readonly number[]): string {
  let soma = 0
  let ponderada = 0
  valores.forEach((v, i) => {
    soma += v
    ponderada += v * ((i % 97) + 1)
  })
  return `${valores.length}:${soma.toFixed(3)}:${ponderada.toFixed(3)}`
}

describe('a leitura do barranco do disco', () => {
  it('lê o que é válido e tira o item torto', () => {
    const lido = lerBarranco({
      quadrado: 64,
      origem: { x: 10, y: 20 },
      riscos: [
        { id: 'r1', pontos: [{ x: 0, y: 0 }, { x: 100, y: 0 }], lado: 1, altura: 'alto', material: 'neve', piso: 1 },
        { id: 'r2', pontos: [{ x: 0, y: 0 }, { x: 'a', y: 0 }], lado: 1 },
        { id: 'r3', pontos: [{ x: 0, y: 0 }, { x: 5, y: 5 }], lado: -1, altura: 'medio', material: 'lava' },
        { id: '', pontos: [{ x: 0, y: 0 }, { x: 5, y: 5 }], lado: 1 },
      ],
      quadrados: [
        { x: 1, y: 2, alturas: ['baixo', 'alto'] },
        { x: 1, y: 2, alturas: ['medio'], material: 'grama' },
        { x: 3, y: 3, alturas: ['baixo', 'xx'] },
        { x: 4.5, y: 3, alturas: ['baixo'] },
        { x: 5, y: 5, alturas: ['baixo', 'baixo', 'baixo', 'baixo'] },
      ],
      rampas: [{ id: 'p1', x: 3, y: 4, piso: 2 }, { id: 'p2', x: Infinity, y: 4 }],
    })
    expect(lido).toEqual({
      quadrado: 64,
      origem: { x: 10, y: 20 },
      riscos: [
        { id: 'r1', pontos: [{ x: 0, y: 0 }, { x: 100, y: 0 }], lado: 1, altura: 'alto', material: 'neve', piso: 1 },
        { id: 'r3', pontos: [{ x: 0, y: 0 }, { x: 5, y: 5 }], lado: -1 },
      ],
      quadrados: [{ x: 1, y: 2, alturas: ['medio'], material: 'grama' }],
      rampas: [{ id: 'p1', x: 3, y: 4, piso: 2 }],
    })
  })

  it('sem nada válido, ou sem objeto, é undefined; sem medida os quadrados saem', () => {
    expect(lerBarranco(null)).toBeUndefined()
    expect(lerBarranco('x')).toBeUndefined()
    expect(lerBarranco({ riscos: [], quadrados: [], rampas: [] })).toBeUndefined()
    expect(lerBarranco({ quadrado: 0, quadrados: [{ x: 1, y: 1, alturas: ['baixo'] }] })).toBeUndefined()
    expect(lerBarranco({ quadrado: -1, quadrados: [{ x: 1, y: 1, alturas: ['baixo'] }], rampas: [{ id: 'p', x: 1, y: 1 }] })).toEqual({
      quadrado: QUADRADO_DO_PROTOTIPO,
      origem: { x: 0, y: 0 },
      riscos: [],
      quadrados: [],
      rampas: [{ id: 'p', x: 1, y: 1 }],
    })
  })
})

describe('o barranco vazio e o mapa com barranco', () => {
  it('vazio na grade do mapa; comBarranco tira o campo quando vazio', () => {
    const vazio = barrancoVazio({ grid: 50, gridOffset: { x: 3, y: 4 } })
    expect(vazio).toEqual({ quadrado: 50, origem: { x: 3, y: 4 }, riscos: [], quadrados: [], rampas: [] })
    expect(barrancoVazio({ grid: 0 })).toEqual({ quadrado: 64, origem: { x: 0, y: 0 }, riscos: [], quadrados: [], rampas: [] })
    expect(barrancoEstaVazio(undefined)).toBe(true)
    expect(barrancoEstaVazio(vazio)).toBe(true)
    const semCampo: MapData = createEmptyMap('m1', 'Mapa', 1000, 800, 50)
    const mapa: MapData = { ...semCampo, barranco: { ...vazio, rampas: [{ id: 'p', x: 1, y: 1 }] } }
    expect(barrancoOuVazio(mapa)).toBe(mapa.barranco)
    expect('barranco' in comBarranco(mapa, vazio)).toBe(false)
    expect(comBarranco(semCampo, vazio)).toBe(semCampo)
    expect(barrancoOuVazio(semCampo)).toEqual({ ...vazio, origem: semCampo.gridOffset ?? { x: 0, y: 0 } })
    const cheio = riscarBarranco(vazio, [{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 200, y: 0 }], 'medio', 0, 'r1')
    expect(comBarranco(semCampo, cheio).barranco).toBe(cheio)
  })

  it('medidas', () => {
    expect(escalaDoBarranco(64)).toBe(2)
    expect(escalaDoBarranco(0)).toBe(2)
    expect(escalaDoBarranco(48)).toBe(1.5)
    expect(alturaDoRisco({})).toBe('medio')
    expect(alturaDoRisco({ altura: 'alto' })).toBe('alto')
    expect(NIVEL_MAXIMO).toBe(3)
  })
})

describe('a geometria do barranco', () => {
  it('o risco e a área dão a mesma geometria de antes', () => {
    const vazio = barrancoVazio({ grid: GRADE })
    const risco = riscarBarranco(vazio, [{ x: 100, y: 300 }, { x: 220, y: 260 }, { x: 340, y: 330 }, { x: 500, y: 300 }], 'alto', 0, 'r1')
    const area = pincelarArea(risco, { x: 320, y: 520 }, 2.3, 0, false, 'medio', 0, null)
    const geos = geosDoBarranco(area, 0, GRADE)
    const resumo = geos.map((g) => `${g.tipo}|${g.id}|${g.nivel}|${digital(g.lip.flat())}`)
    expect(resumo).toMatchInlineSnapshot(`
      [
        "area|area:1:0|1|256:106496.000:4870720.000",
        "risco|r1|0|88:26349.844:1318374.343",
      ]
    `)
  })
})
