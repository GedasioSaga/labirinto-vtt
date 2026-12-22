import { describe, expect, it } from 'vitest'
import { buildRoomFromDraft } from './drawingFactory'
import { deserializeMap, serializeMap } from './mapFile'
import { addRoom, createEmptyMap, removeRegion } from './mapFactory'
import type { MapData, Wall } from '../types/map'

/**
 * ABRIR UM PRÉDIO DE DOIS PISOS: a conta que devolve a parede solta à Sala
 * (`linkLooseWallsToRooms`) é de x/y, e a casa do térreo tem o mesmo contorno
 * do andar de cima. Vínculo só existe dentro do mesmo piso.
 */
function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}

/** A Casa 0..640 no térreo; no 1º piso, uma sala 64..320 sem a parede de cima e paredes desenhadas soltas. */
function predio(): MapData {
  const casa = buildRoomFromDraft('casa', ['c0', 'c1', 'c2', 'c3'], { x: 0, y: 0 }, { x: 640, y: 640 })
  const sala = buildRoomFromDraft('sala-de-cima', ['s0', 's1', 's2', 's3'], { x: 64, y: 64 }, { x: 320, y: 320 })
  const terreo = addRoom(createEmptyMap('m', 'Prédio', 20, 20, 64), casa.region, casa.walls)
  const map = addRoom(terreo, { ...sala.region, piso: 1 }, sala.walls.filter((w) => w.id !== 's0').map((w) => ({ ...w, piso: 1 })))
  return {
    ...map,
    walls: [...map.walls, parede('norte', 0, 0, 640, 0, { piso: 1 }), parede('leste', 640, 0, 640, 640, { piso: 1 }), parede('trecho', 64, 64, 200, 64, { piso: 1 })],
  }
}

const abrir = (map: MapData): MapData => deserializeMap(serializeMap(map))
const donaDa = (map: MapData, id: string): string | undefined => map.walls.find((w) => w.id === id)?.regionId

describe('deserializeMap — a Sala de um piso não adota nem segura a parede de outro', () => {
  it('parede solta do 1º piso sobre o contorno da Casa do térreo continua solta, e apagar a Casa não a leva', () => {
    const aberto = abrir(predio())
    expect([donaDa(aberto, 'norte'), donaDa(aberto, 'leste')]).toEqual([undefined, undefined])
    // A Sala do MESMO piso continua adotando o trecho solto sobre a aresta dela.
    expect(donaDa(aberto, 'trecho')).toBe('sala-de-cima')
    expect(removeRegion(aberto, 'casa').walls.map((w) => w.id).sort()).toEqual(['leste', 'norte', 's1', 's2', 's3', 'trecho'])
  })

  it('mapa já gravado com o vínculo errado (parede e sala de cima presas à Casa do térreo) abre com os dois soltos', () => {
    const certo = predio()
    const gravado: MapData = {
      ...certo,
      regions: certo.regions.map((r) => (r.id === 'sala-de-cima' ? { ...r, parentId: 'casa' } : r)),
      walls: certo.walls.map((w) => (w.id === 'norte' ? { ...w, regionId: 'casa', regionEdgeIndex: 0 } : w)),
    }
    const aberto = abrir(gravado)
    expect(donaDa(aberto, 'norte')).toBeUndefined()
    expect(aberto.walls.find((w) => w.id === 'norte')).not.toHaveProperty('regionEdgeIndex')
    expect(aberto.regions.find((r) => r.id === 'sala-de-cima')).not.toHaveProperty('parentId')
    expect(donaDa(aberto, 'c0')).toBe('casa')
    expect(removeRegion(aberto, 'casa').regions.map((r) => r.id)).toEqual(['sala-de-cima'])
  })
})
