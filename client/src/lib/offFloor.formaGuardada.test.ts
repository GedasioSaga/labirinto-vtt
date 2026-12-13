/**
 * MEXER NUMA SALA NÃO REFAZ AS OUTRAS (F4 da 0.6.39, 13/12/2026): a lista do
 * "Fora do Chão: bloqueado" era montada com formas NOVAS a cada passo do
 * arrasto. O contorno e o índice do polígono são guardados pela forma, então
 * cada passo refazia o mapa inteiro. Quem não mudou tem de sair com o MESMO
 * objeto de forma.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, Drawing, FloorPiece, MapData, PinceladaDeTextura, Region } from '../types/map'
import { createEmptyMap } from './mapFactory'
import { chaoQueLimita } from './offFloor'

const CHAO: FloorPiece = { id: 'chao', shape: { kind: 'rect', cx: 250, cy: 500, w: 500, h: 1000 }, op: 'add', modifiers: {} }
const quadrado = (x: number, y: number, lado: number) => [{ x, y }, { x: x + lado, y }, { x: x + lado, y: y + lado }, { x, y: y + lado }]
const sala = (id: string, x: number, y: number): Region => ({ id, points: quadrado(x, y, 160), tag: '', fillColor: '#888', fillPattern: 'solid', data: {}, filled: true })
const DESENHO: Drawing = { id: 'd', kind: 'polygon', points: quadrado(600, 600, 120), color: '#888', width: 2, filled: true, fillAlpha: 1 }
const PINCEL: PinceladaDeTextura = { id: 't', tipo: 'pincel', textura: 'grama', forca: 1, raio: 50, pontos: [{ x: 700, y: 200 }, { x: 800, y: 260 }] }
const LAGO: Agua = { id: 'lago', tipo: 'lago', cor: 'mar', pontos: [{ x: 300, y: 700 }, { x: 420, y: 700 }, { x: 420, y: 820 }, { x: 300, y: 820 }] }
const RIO: Agua = { id: 'rio', tipo: 'rio', cor: 'mar', pontos: [{ x: 0, y: 900 }, { x: 500, y: 920 }, { x: 900, y: 880 }] }

const cena = (patch: Partial<MapData> = {}): MapData => ({
  ...createEmptyMap('m', 'M', 25, 25, 40),
  floor: [CHAO],
  regions: [sala('a', 520, 100), sala('b', 520, 300)],
  drawings: [DESENHO],
  texturas: [PINCEL],
  aguas: [LAGO, RIO],
  offFloor: 'blocked',
  ...patch,
})

describe('chaoQueLimita entre dois passos de um arrasto', () => {
  it('a sala que anda sai nova; a outra, o desenho, a tinta e as águas saem com a mesma forma', () => {
    const antes = cena()
    const depois = { ...antes, regions: [sala('a', 560, 100), antes.regions[1]], aguas: [...(antes.aguas ?? [])] }
    const formas = (m: MapData) => new Map(chaoQueLimita(m).map((p) => [p.id, p.shape]))
    const [a, b] = [formas(antes), formas(depois)]
    expect([...b.keys()]).toEqual([...a.keys()])
    expect(a.size).toBe(7)
    const mudaram = [...a.keys()].filter((id) => a.get(id) !== b.get(id))
    expect(mudaram).toEqual(['chao:forma:0'])
    expect(b.get('chao:forma:0')).toEqual({ kind: 'poly', points: quadrado(560, 100, 160) })
  })

  it('a pincelada nova troca a forma da tinta, e a grade nova troca a da água', () => {
    const antes = cena()
    const tinta = (m: MapData) => chaoQueLimita(m).find((p) => p.id === 'chao:tinta:0')?.shape
    const pintada = { ...antes, texturas: [PINCEL, { ...PINCEL, id: 't2', pontos: [{ x: 200, y: 200 }, { x: 800, y: 260 }] }] }
    expect(tinta(pintada)).not.toEqual(tinta(antes))
    const rio = (m: MapData) => chaoQueLimita(m).find((p) => p.id === 'agua:rio')?.shape
    expect(rio({ ...antes, grid: 50 })).not.toEqual(rio(antes))
    expect(rio(antes)).toEqual(rio(cena()))
  })
})
