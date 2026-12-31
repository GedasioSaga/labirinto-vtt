/** A parede sem Sala e a sala secreta fechada: o que vai para a tela da jogadora de cada planta (`soltaNaSecreta.ts`). */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, Wall } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { comAsAparadas, soltasDaSecreta } from './soltaNaSecreta'

const G = 50
type Reta = readonly [x1: number, y1: number, x2: number, y2: number]
const parede = (id: string, [x1, y1, x2, y2]: Reta, extra: Partial<Wall> = {}): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksMove: true, blocksLight: true, door: null, ...extra })
const sala = (id: string, x0: number, y0: number, x1: number, y1: number, extra: Partial<Region> = {}): Region => ({
  id, points: [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x * G, y: y * G })), tag: '', fillColor: '#777777', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id }, ...extra,
})
const PORTA: Wall['door'] = { open: false, locked: false, kind: 'normal' }

/** A sala secreta vai de (10, 10) a (16, 16). */
const SECRETA = sala('secreta', 10, 10, 16, 16, { secret: true })
const NORTE = parede('norte', [10, 10, 16, 10])
const LESTE = parede('leste', [16, 10, 16, 16])
const SUL = parede('sul', [16, 16, 10, 16])
const OESTE = parede('oeste', [10, 16, 10, 10])
/** O cômodo dela, à esquerda, com três paredes: a quarta é o lado oeste da secreta. */
const DELA = [parede('dela-n', [4, 10, 10, 10]), parede('dela-o', [4, 10, 4, 16]), parede('dela-s', [4, 16, 10, 16])]

/** Cada parede que fica, com as pontas em casas. */
function ficam(walls: Wall[], dela: Region[] = []): Record<string, string> {
  const map: MapData = { ...createEmptyMap('m', 'Mapa', 40, 30, G), walls, regions: [SECRETA, ...dela] }
  const soltas = soltasDaSecreta(map, [SECRETA], dela)
  const casas = (n: number): number => Math.round((n / G) * 2) / 2
  return Object.fromEntries(comAsAparadas(walls, soltas).filter((w) => !soltas.somem.has(w.id)).map((w) => [w.id, `${casas(w.x1)},${casas(w.y1)} a ${casas(w.x2)},${casas(w.y2)}${w.door === null ? '' : ' com porta'}`]))
}

describe('a parede solta e a sala secreta fechada', () => {
  it('em nove plantas, fica a que é de um lugar dela, sai a que só fecha a sala, e a comprida vai até a beira', () => {
    const lado = { 'dela-n': '4,10 a 10,10', 'dela-o': '4,10 a 4,16', 'dela-s': '4,16 a 10,16' }
    expect({
      'só a sala': ficam([NORTE, LESTE, SUL, OESTE]),
      'com porta': ficam([NORTE, LESTE, SUL, parede('o1', [10, 16, 10, 14]), parede('porta', [10, 14, 10, 13], { door: PORTA }), parede('o2', [10, 13, 10, 10])]),
      'encostada num cômodo dela': ficam([NORTE, LESTE, SUL, OESTE, ...DELA]),
      'encostada numa Sala dela': ficam([NORTE, LESTE, SUL, OESTE], [sala('dela', 4, 10, 10, 16)]),
      'comprida que passa rente': ficam([parede('comprida', [4, 10, 22, 10]), LESTE, SUL, OESTE]),
      'comprida que acaba lá': ficam([parede('comprida', [4, 13, 13, 13]), NORTE, LESTE, SUL, OESTE]),
      'atravessa': ficam([parede('reta', [4, 13, 22, 13]), NORTE, LESTE, SUL, OESTE]),
      'inteira lá dentro': ficam([parede('divisoria', [11, 13, 15, 13])]),
      'longe': ficam([parede('longe', [24, 4, 30, 4])]),
    }).toEqual({
      'só a sala': {},
      'com porta': {},
      'encostada num cômodo dela': { oeste: '10,16 a 10,10', ...lado },
      'encostada numa Sala dela': { oeste: '10,16 a 10,10' },
      'comprida que passa rente': { comprida: '4,10 a 22,10' },
      'comprida que acaba lá': { comprida: '4,13 a 10,13' },
      'atravessa': { reta: '4,13 a 22,13' },
      'inteira lá dentro': {},
      'longe': { longe: '24,4 a 30,4' },
    })
  })
})
