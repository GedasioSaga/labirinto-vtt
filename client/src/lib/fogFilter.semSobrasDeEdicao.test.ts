/**
 * O QUE É DO EDITOR FICA NO MESTRE (0.6.39): parede, porta, Sala e escada saem sem as sobras do editor. Antes a parede
 * dizia de que desenho nasceu, a Sala dizia que o nome dela foi escondido, e o cadeado do editor ia em todas.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from './mapFactory'
import { filterMapForPlayer } from './fogFilter'
import type { MapData, Region, Stair, Token, Wall } from '../types/map'

const HEROI: Token = { id: 'heroi', characterId: null, name: 'Heroi', x: 400, y: 400, size: 1, image: null }

function recorte(patch: Partial<MapData>): MapData {
  const map: MapData = { ...createEmptyMap('m', 'M', 20, 20, 50), tokens: [HEROI], ...patch }
  return filterMapForPlayer(map, 'p1', { p1: ['heroi'] }, 600).map
}

describe('parede, porta, Sala e escada saem sem as sobras do editor', () => {
  const parede: Wall = { id: 'parede', x1: 300, y1: 350, x2: 500, y2: 350, blocksLight: true, blocksMove: true, door: null, wallKind: 'interior', thickness: 'thick', lineStyle: 'straight', color: '#abcdef', material: 'taipa' }
  const porta: Wall = { id: 'porta', x1: 300, y1: 450, x2: 350, y2: 450, blocksLight: true, blocksMove: true, door: { open: false, locked: false, kind: 'normal' } }

  it('a parede e a porta não dizem de que desenho nasceram nem que estão travadas', () => {
    const { walls } = recorte({ walls: [{ ...parede, desenhoId: 'circulo', locked: true, hidden: false }, { ...porta, desenhoId: 'circulo', locked: true }] })
    expect(walls).toEqual([parede, porta])
  })

  it('a Sala de nome escondido sai igual à Sala sem nome', () => {
    const sala = (name: string, nameHiddenFromPlayers: boolean): Region => ({
      id: 'sala',
      points: [{ x: 300, y: 300 }, { x: 500, y: 300 }, { x: 500, y: 500 }, { x: 300, y: 500 }],
      tag: '',
      fillColor: '#333333',
      fillPattern: 'solid',
      data: {},
      room: { shape: 'rect', name, nameHiddenFromPlayers },
    })
    const escondida = recorte({ regions: [sala('Covil do vampiro', true)] }).regions
    expect(escondida).toHaveLength(1)
    expect(escondida).toEqual(recorte({ regions: [sala('', false)] }).regions)
  })

  it('a escada travada sai igual à destravada', () => {
    const escada: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 380, y1: 420, x2: 420, y2: 420 }], stepWidth: 40, material: 'pedra' }
    expect(recorte({ stairs: [{ ...escada, locked: true, hidden: false, secret: false }] }).stairs).toEqual([escada])
  })
})
