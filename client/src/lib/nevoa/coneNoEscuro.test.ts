import { describe, expect, it } from 'vitest'
import type { Light, MapData, RegionPoint, Token, Wall } from '../../types/map'
import { pointInRing } from '../floorContour'
import { filterMapForPlayer } from '../fogFilter'
import { fichaNaLuz } from '../luzNaFicha'
import { createEmptyMap } from '../mapFactory'

/**
 * O CONE NO ESCURO (22/12/2026, item 11): o que a luz com cone não acende não sai no pacote da jogadora. Grade 40, sem
 * chão. Ana em (100,100), um farolete em (600,100) aceso para LESTE; o rato fica do lado escuro dele, e o guarda na luz.
 */
const RAIO = 400
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null })
const farolete = (extra: Partial<Light> = {}): Light => ({ id: 'farolete', x: 600, y: 100, radius: 200, color: '#ffcc66', intensity: 1, forma: { cone: 60, giro: 0 }, ...extra })
const parede = (id: string, x: number): Wall => ({ id, x1: x, y1: 0, x2: x, y2: 600, blocksLight: true, blocksMove: true, door: null })

function beco(extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap('m-beco', 'Beco', 1000, 600, 40), dark: true, lights: [farolete()], tokens: [ficha('ana', 100, 100), ficha('rato', 480, 100), ficha('guarda', 720, 100)], ...extra }
}
const recorte = (map: MapData) => filterMapForPlayer(map, 'p1', { p1: ['ana'] }, RAIO)
const ve = (vision: RegionPoint[][], p: RegionPoint): boolean => vision.some((anel) => anel.length >= 3 && pointInRing(p, anel))

describe('cena escura com a luz em cone', () => {
  it('quem está atrás do cone fica fora do pacote; quem está na frente entra, com a luz e a forma dela', () => {
    const vista = recorte(beco())
    expect(vista.map.tokens.map((t) => t.id).sort()).toEqual(['ana', 'guarda'])
    expect(JSON.stringify(vista)).not.toContain('rato')
    expect(ve(vista.vision, { x: 480, y: 100 })).toBe(false)
    expect(ve(vista.vision, { x: 600, y: 240 })).toBe(false)
    expect(ve(vista.vision, { x: 720, y: 100 })).toBe(true)
    // O centro da luz fica na ponta do cone: ela ainda tem de chegar, senão a jogadora vê o guarda sem a luz dele.
    expect(vista.map.lights).toEqual([expect.objectContaining({ id: 'farolete', forma: { cone: 60, giro: 0 } })])
    // A regra "na luz" lê o mesmo cone.
    expect([fichaNaLuz(beco(), 'rato', null), fichaNaLuz(beco(), 'guarda', null)]).toEqual([false, true])
  })

  it('o farolete encostado do lado de dentro de uma parede, aceso para ela, não aparece do outro lado', () => {
    const vista = recorte(beco({ walls: [parede('fundo', 599)], lights: [farolete({ forma: { cone: 60, giro: 180 } })] }))
    expect(JSON.stringify(vista)).not.toContain('farolete')
  })
})
