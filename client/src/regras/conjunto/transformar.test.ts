/** Girar e crescer várias peças juntas: cada uma continua no mesmo lugar em relação às outras, o que não gira fica de pé, e quatro giros voltam ao começo. */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { criarMovel } from '../../lib/mobilia'
import type { SelectionItem } from '../../lib/selectionModel'
import type { MapData, RegionPoint } from '../../types/map'
import { caixaDoConjunto, comOConjunto, meioDoGiro } from './transformar'

const G = 64
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const parede = (id: string, [x1, y1, x2, y2]: readonly [number, number, number, number], regionId?: string): MapData['walls'][number] =>
  ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null, ...(regionId === undefined ? {} : { regionId }) })
/** Uma sala de 4 x 3 com um móvel, um muro solto ao lado, uma ficha, e longe dali um vaso que ninguém escolheu. */
const MAPA: MapData = {
  ...createEmptyMap('m', 'm', 40, 40, G),
  regions: [{ id: 'sala', points: [casa(10, 10), casa(14, 10), casa(14, 13), casa(10, 13)], tag: '', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { name: 'Quarto', shape: 'rect' } }],
  walls: [parede('a', [10, 10, 14, 10], 'sala'), parede('b', [14, 10, 14, 13], 'sala'), parede('c', [14, 13, 10, 13], 'sala'), parede('d', [10, 13, 10, 10], 'sala'), parede('muro', [16, 10, 16, 13])],
  props: [criarMovel('cadeira', casa(11, 11), G, 'cadeira'), criarMovel('cadeira', casa(30, 30), G, 'longe')],
  lights: [{ id: 'luz', ...casa(12, 11), radius: 3 * G, color: '#ffffff', intensity: 1 }],
}
const ESCOLHIDOS: readonly SelectionItem[] = [{ kind: 'region', id: 'sala' }, { kind: 'wall', id: 'muro' }, { kind: 'prop', id: 'cadeira' }, { kind: 'light', id: 'luz' }]
const caixa = (map: MapData): NonNullable<ReturnType<typeof caixaDoConjunto>> => caixaDoConjunto(map, ESCOLHIDOS) ?? expect.fail('sem caixa')
const virado = (map: MapData, graus: number): MapData => comOConjunto(map, ESCOLHIDOS, { parado: meioDoGiro(caixa(map), graus, G), graus, escala: 1 })
const muro = (map: MapData): readonly number[] => {
  const w = map.walls.find((p) => p.id === 'muro') ?? expect.fail('sem muro')
  return [w.x1, w.y1, w.x2, w.y2].map((v) => v / G)
}
/** De quem está na ponta do muro, onde fica cada coisa: é isto que não pode mudar quando o conjunto gira e cresce. Em ordem, porque a sala reta conta os cantos a partir do de cima à esquerda. */
const distancias = (map: MapData, vezes = 1): number[] => {
  const [mx, my] = muro(map)
  const pontos = [...(map.regions[0].points), ...map.props.slice(0, 1), ...map.lights]
  return pontos.map((p) => Math.round(Math.hypot(p.x / G - mx, p.y / G - my) * vezes * 1000) / 1000).sort((a, b) => a - b)
}

describe('girar e crescer várias peças juntas', () => {
  it('um quarto de volta fica na grade, quatro voltam ao começo, e crescer guarda as proporções', () => {
    const um = virado(MAPA, 90)
    expect(distancias(um)).toEqual(distancias(MAPA))
    expect(muro(um).every(Number.isInteger), 'o muro continua nas linhas da grade').toBe(true)
    expect(um.props.find((p) => p.id === 'cadeira')?.rotation, 'o móvel vira junto').toBe(((MAPA.props[0].rotation ?? 0) + 90) % 360)
    expect(um.props.find((p) => p.id === 'longe'), 'o que não foi escolhido não muda').toBe(MAPA.props[1])
    const quatro = virado(virado(virado(um, 90), 90), 90)
    expect([muro(quatro), caixa(quatro), quatro.regions[0].room?.rotation]).toEqual([muro(MAPA), caixa(MAPA), undefined])

    const { minX, minY } = caixa(MAPA)
    const dobro = comOConjunto(MAPA, ESCOLHIDOS, { parado: { x: minX, y: minY }, graus: 0, escala: 2 })
    expect(distancias(dobro)).toEqual(distancias(MAPA, 2))
    expect([dobro.props[0].width, dobro.props[0].height, dobro.lights[0].radius]).toEqual([MAPA.props[0].width * 2, MAPA.props[0].height * 2, MAPA.lights[0].radius * 2])

    // Trancada, a peça fica onde está; a ficha anda até o lugar dela e fica de pé, do mesmo tamanho.
    const preso: MapData = { ...MAPA, props: MAPA.props.map((p) => (p.id === 'cadeira' ? { ...p, locked: true } : p)) }
    expect(virado(preso, 90).props[0]).toBe(preso.props[0])
  })
})
