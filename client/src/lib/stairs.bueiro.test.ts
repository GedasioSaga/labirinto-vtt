import { describe, expect, it } from 'vitest'
import type { MapData, Region, Stair } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { ehEscadaDeBueiro } from './stairs'

/**
 * ESCADA DE BUEIRO (mecânica 3a, 14/12/2026) NO RECORTE: o bueiro segue a
 * regra da escada de hoje. Em sala secreta ele não chega ao jogador (nem o id);
 * com a mesma sala aberta, chega inteiro, ainda bueiro.
 */

const RAIO = 600
const POSSE = { p1: ['bruno'] }
const ID_DO_BUEIRO = 'bueiro_da_cisterna'

const BUEIRO: Stair = {
  id: ID_DO_BUEIRO,
  shape: 'straight',
  direction: 'down',
  feitio: 'bueiro',
  segments: [{ x1: 350, y1: 220, x2: 350, y2: 284 }],
  stepWidth: 64,
}

function cisterna(secreta: boolean): Region {
  return {
    id: 'r-cisterna',
    points: [
      { x: 250, y: 150 },
      { x: 450, y: 150 },
      { x: 450, y: 350 },
      { x: 250, y: 350 },
    ],
    tag: '',
    fillColor: '#2b2b2b',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: 'Cisterna' },
    ...(secreta ? { secret: true } : {}),
  }
}

function mapa(secreta: boolean): MapData {
  return {
    ...createEmptyMap('m-esgoto', 'Esgoto', 1000, 1000, 50),
    tokens: [{ id: 'bruno', characterId: null, name: 'Bruno', x: 175, y: 250, size: 1, image: null }],
    stairs: [BUEIRO],
    regions: [cisterna(secreta)],
  }
}

describe('escada de bueiro: recorte', () => {
  it('bueiro em sala secreta não chega ao jogador; com a sala aberta, chega como bueiro', () => {
    const aberta = filterMapForPlayer(mapa(false), 'p1', POSSE, RAIO)
    expect(aberta.map.stairs.map((s) => [s.id, s.shape, ehEscadaDeBueiro(s)])).toEqual([[ID_DO_BUEIRO, 'straight', true]])

    const secreta = filterMapForPlayer(mapa(true), 'p1', POSSE, RAIO)
    expect(secreta.map.stairs).toEqual([])
    expect(JSON.stringify(secreta)).not.toContain(ID_DO_BUEIRO)
  })
})
