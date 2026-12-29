import { describe, expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import type { Fresta } from '../lib/frestasDoMapa'
import { procurarFrestas } from '../lib/frestasDoMapa'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, Token, Wall } from '../types/map'
import { useMapStore } from './mapStore'

/**
 * FECHAR AS FRESTAS DESTE MAPA (28/12/2026): o mapa desenhado antes de a ferramenta Parede encostar sozinha deixava luz e
 * visão passarem pelos cantos. A casa é de 64 px, então a régua é de 21,3 px.
 */

const GRADE = 64
const s = () => useMapStore.getState()

function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra }
}

/** Quatro paredes que param a 9 px de cada canto de (128, 128) a (512, 512), de duas cores e uma de outro tipo. */
const CANTOS: Wall[] = [
  parede('norte', 137, 128, 503, 128, { color: '#aa3333' }),
  parede('leste', 512, 137, 512, 503),
  parede('sul', 503, 512, 137, 512, { color: '#3333aa' }),
  parede('oeste', 128, 503, 128, 137, { wallKind: 'interior', thickness: 'thin' }),
]

const SALA: Region = {
  id: 'sala',
  points: [{ x: 640, y: 128 }, { x: 896, y: 128 }, { x: 896, y: 384 }, { x: 640, y: 384 }],
  tag: '',
  fillColor: '#a8776a',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Sala' },
}
const DA_SALA: Wall[] = SALA.points.map((p, i) => {
  const q = SALA.points[(i + 1) % SALA.points.length] ?? p
  return parede(`sala-${i}`, p.x, p.y, q.x, q.y, { regionId: SALA.id, regionEdgeIndex: i })
})

const RESTO: Wall[] = [
  // Para a 10 px da parede de baixo da Sala: ela é que cresce, a Sala não sai do lugar.
  parede('divisoria', 768, 640, 768, 394),
  // Vão de meia casa: é passagem.
  parede('vao-a', 1000, 128, 1100, 128),
  parede('vao-b', 1132, 128, 1300, 128),
  // Porta estreita entre duas paredes que tocam nela.
  parede('porta-a', 1000, 300, 1100, 300),
  parede('porta', 1100, 300, 1116, 300, { door: { open: true, locked: false, kind: 'normal' } }),
  parede('porta-b', 1116, 300, 1300, 300),
  // Parede dupla a 16 px.
  parede('dupla-a', 1000, 500, 1300, 500),
  parede('dupla-b', 1000, 516, 1300, 516),
  // O 1º piso não encosta no térreo.
  parede('do-terreo', 1000, 700, 1200, 700),
  parede('do-primeiro', 1205, 705, 1205, 900, { piso: 1 }),
  // A parede à vista para a 9 px da invisível: fica como está.
  parede('a-vista', 1400, 300, 1400, 491),
  parede('invisivel', 1330, 500, 1500, 500, { hidden: true }),
  // Dois cantos já fechados, a 12 px um do outro: a luz passa entre eles, e nenhuma ponta dali está solta para crescer.
  parede('canto-a', 1400, 800, 1600, 800),
  parede('canto-b', 1600, 800, 1600, 1000),
  parede('canto-c', 1612, 800, 1800, 800),
  parede('canto-d', 1612, 800, 1612, 650),
  // Duas casas lado a lado, a 16 px: o beco entre elas é de propósito.
  parede('casa-a', 200, 800, 400, 800),
  parede('casa-b', 400, 800, 400, 1000),
  parede('casa-c', 416, 800, 600, 800),
  parede('casa-d', 416, 800, 416, 1000),
]

const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })

function mapa(): MapData {
  return {
    ...createEmptyMap('m', 'M', 30, 20, GRADE),
    regions: [SALA],
    walls: [...CANTOS, ...DA_SALA, ...RESTO],
    // Na diagonal do canto de cima à esquerda: uma do lado de fora, a outra dentro da sala.
    tokens: [ficha('dela', 64, 64), ficha('la-dentro', 192, 192)],
  }
}

const porId = (map: MapData): Map<string, Wall> => new Map(map.walls.map((w) => [w.id, w]))
const dela = (map: MapData): MapData => filterMapForPlayer(map, 'p', { p: ['dela'] }, 40 * GRADE).map
const noCanto = (x: number, y: number) => (f: Fresta): boolean => Math.hypot(f.onde.x - x, f.onde.y - y) < 1

describe('fechar as frestas do mapa', () => {
  it('acha os 4 cantos e a divisória, deixa o que é de propósito, fecha num passo só e a luz e a visão param no canto', () => {
    const antes = mapa()
    s().loadMap(antes)
    const { frestas, ficam } = procurarFrestas(s().map)
    expect(frestas.map((f) => [f.onde.x, f.onde.y].map(Math.round))).toEqual([[128, 128], [512, 128], [768, 384], [128, 512], [512, 512]])
    expect(ficam.map((f) => [f.onde.x, f.onde.y].map(Math.round))).toEqual([[1400, 491], [1600, 800]])
    expect(dela(s().map).tokens.map((t) => t.id)).toContain('la-dentro')

    // Pulada: só aquele canto fica aberto.
    const pulada = frestas.filter(noCanto(128, 128))
    expect(pulada).toHaveLength(1)
    expect(s().fecharFrestas(pulada)).toBe(4)
    expect(procurarFrestas(s().map).frestas.map((f) => [f.onde.x, f.onde.y].map(Math.round))).toEqual([[128, 128]])
    s().undo()
    expect(s().map.walls).toEqual(antes.walls)

    const passos = s().past.length
    expect(s().fecharFrestas([])).toBe(5)
    expect(s().past.length).toBe(passos + 1)
    const esperado = new Map<string, Partial<Wall>>([
      ['norte', { x1: 128, x2: 512 }],
      ['leste', { y1: 128, y2: 512 }],
      ['sul', { x1: 512, x2: 128 }],
      ['oeste', { y1: 512, y2: 128 }],
      ['divisoria', { y2: 384 }],
    ])
    expect(s().map.walls).toEqual(antes.walls.map((w) => ({ ...w, ...esperado.get(w.id) })))

    // A jogadora não vê mais lá dentro pela diagonal, e o recorte dela não ganhou parede nenhuma.
    const vista = dela(s().map)
    expect(vista.tokens.map((t) => t.id)).not.toContain('la-dentro')
    const deAntes = porId(dela(antes))
    expect(vista.walls.filter((w) => !deAntes.has(w.id)).map((w) => w.id)).toEqual([])

    // Nada a fechar não gasta passo do Ctrl+Z.
    expect(s().fecharFrestas([])).toBe(0)
    expect(s().past.length).toBe(passos + 1)
    s().undo()
    expect(s().map.walls).toEqual(antes.walls)
  })
})
