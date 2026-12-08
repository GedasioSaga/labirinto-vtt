/**
 * OBJETO COMPRIDO ATRAVESSANDO A PAREDE, no recorte do jogador (bug do dono de 08/12/2026: "era para aparecer o
 * cano mano"). O cano de 5 x 1 casas sai do escuro de fora, passa pela parede e entra na sala onde a Ana está. Com
 * o CENTRO fora da sala, o recorte só olhava o centro (`objetoAVista` em `lib/fogFilter.ts`) e o cano inteiro
 * sumia da tela do jogador, inclusive a ponta que está dentro da sala, à vista. A guarda do outro lado continua:
 * objeto que nenhuma amostra deixa ver (todo atrás da parede) não chega.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Token, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const GRADE = 50
const RAIO = 700
const POSSE = { ana: ['ficha-ana'] }
/** A sala da Ana: x de 400 a 800, y de 100 a 500; parede oeste em x = 400 e o escuro de fora à esquerda. */
const PAREDE_OESTE = 400

function parede(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
}

const FICHA: Token = { id: 'ficha-ana', characterId: null, name: 'Ana', x: 600, y: 300, size: 1, image: null }

/** O cano deitado, 5 casas por 1, com o centro em `cx`. */
function cano(cx: number): Prop {
  return { id: 'o-cano', src: '', x: cx, y: 300, width: 5 * GRADE, height: GRADE, linkedMapPath: null, mobilia: 'cano' }
}

function mapa(prop: Prop): MapData {
  return {
    ...createEmptyMap('m-esgoto', 'Esgoto', 20, 12, GRADE),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 600, cy: 300, w: 400, h: 400 }, op: 'add', modifiers: {} }],
    walls: [
      parede('w-o', PAREDE_OESTE, 100, PAREDE_OESTE, 500),
      parede('w-n', PAREDE_OESTE, 100, 800, 100),
      parede('w-l', 800, 100, 800, 500),
      parede('w-s', 800, 500, PAREDE_OESTE, 500),
    ],
    tokens: [FICHA],
    props: [prop],
  }
}

function idsVistos(prop: Prop): string[] {
  return filterMapForPlayer(mapa(prop), 'ana', POSSE, RAIO).map.props.map((p) => p.id)
}

describe('cano atravessando a parede, no recorte do jogador', () => {
  it.each([
    ['centro dentro da sala', 500],
    ['centro em cima da parede', PAREDE_OESTE],
  ])('%s: chega', (_nome, cx) => {
    expect(idsVistos(cano(cx))).toContain('o-cano')
  })

  it.each([
    ['centro 30 px fora, a ponta dentro da sala', PAREDE_OESTE - 30],
    ['centro 60 px fora, a ponta dentro da sala', PAREDE_OESTE - 60],
  ])('%s: chega (a ponta à vista basta)', (_nome, cx) => {
    expect(idsVistos(cano(cx))).toContain('o-cano')
  })

  it('todo do lado de fora da parede (nenhuma amostra à vista): não chega', () => {
    expect(idsVistos(cano(PAREDE_OESTE - 3 * GRADE))).not.toContain('o-cano')
  })
})
