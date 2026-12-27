/** O que contava o segredo antes da hora no pacote da jogadora (27/12/2026): a parede falsa e o jeito do nome escondido. */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, Token, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'
import { moveCrossesWall } from './collision'

const HEROI: Token = { id: 'heroi', characterId: null, name: 'Rute', x: 200, y: 200, size: 1, image: null }
const PAREDE: Wall = { id: 'p', x1: 400, y1: 0, x2: 400, y2: 500, blocksLight: true, blocksMove: true, door: null }
const SALA: Region = { id: 's', tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, points: [{ x: 100, y: 100 }, { x: 350, y: 100 }, { x: 350, y: 350 }, { x: 100, y: 350 }], room: { shape: 'rect', name: 'Cripta do Rei' } }

const pacote = (extra: Partial<MapData>) => filterMapForPlayer({ ...createEmptyMap('m', 'M', 20, 10, 50), tokens: [HEROI], ...extra }, 'p1', { p1: ['heroi'] }, 5000).map

describe('nada conta o segredo antes da hora', () => {
  it('a parede que "Deixa passar" chega igual à que barra; a de verdade, no mestre, segue deixando a ficha passar', () => {
    const falsa: Wall = { ...PAREDE, blocksMove: false }
    expect(pacote({ walls: [falsa] }).walls).toEqual(pacote({ walls: [PAREDE] }).walls)
    expect(pacote({ walls: [falsa] }).walls[0]?.blocksMove).toBe(true)
    expect(moveCrossesWall({ x: 200, y: 200 }, { x: 600, y: 200 }, falsa)).toBe(false)
  })

  it('a sala de nome escondido chega igual com e sem cor, tamanho, lugar e giro no nome', () => {
    const escondida = { ...SALA.room, shape: 'rect' as const, name: 'Cripta do Rei', nameHiddenFromPlayers: true }
    const enfeitada: Region = { ...SALA, room: { ...escondida, labelColor: '#ff0000', labelScale: 2, labelOffset: { x: 40, y: 0 }, labelPlate: false, labelVertical: true } }
    const chegou = JSON.stringify(pacote({ regions: [enfeitada] }).regions)
    expect(chegou).toBe(JSON.stringify(pacote({ regions: [{ ...SALA, room: escondida }] }).regions))
    expect(chegou).not.toContain('Cripta')
  })
})
