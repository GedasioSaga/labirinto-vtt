import { beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { pedacosDaParede, quantoCurva } from '../regras/paredeCurva/noMapa'
import { useMapStore } from '../stores/mapStore'
import type { Wall } from '../types/map'
import { createParedeCurvaGesture } from './paredeCurvaGesture'
import type { Point } from './world'

const parede = (id: string, y: number): Wall => ({ id, x1: 100, y1: y, x2: 500, y2: y, blocksLight: true, blocksMove: true, door: null })
const curva = (): number | null => quantoCurva(pedacosDaParede(useMapStore.getState().map.walls, 'w'))
const passos = (): number => useMapStore.getState().past.length

function comParedes(quantas: number): void {
  const walls = [parede('w', 300), ...Array.from({ length: quantas - 1 }, (_, i) => parede(`outra-${i}`, 1000 + i * 10))]
  useMapStore.setState({ map: { ...createEmptyMap('m', 'Mapa', 40, 200, 64), walls }, past: [], future: [] })
}

describe('a alça de curvar', () => {
  const previas: (readonly Point[] | null)[] = []
  const gesto = createParedeCurvaGesture((linha) => previas.push(linha))
  beforeEach(() => previas.splice(0))

  it('curva a parede ao vivo, encaixa na reta, grava um passo só e o Esc devolve tudo', () => {
    comParedes(2)
    const antes = passos()
    expect(gesto.begin('w', { x: 300, y: 300 }, 1)).toBe(true)
    gesto.move({ x: 300, y: 360 }, false)
    expect(curva()).toBe(30)
    gesto.move({ x: 300, y: 305 }, false)
    expect(curva()).toBe(0)
    gesto.move({ x: 300, y: 400 }, false)
    gesto.finish()
    expect([curva(), passos() - antes, previas.length]).toEqual([50, 1, 0])
    gesto.begin('w', { x: 300, y: 400 }, 1)
    gesto.move({ x: 300, y: 200 }, false)
    gesto.cancel()
    expect([curva(), passos() - antes]).toEqual([50, 1])
    // O clique sem mexer não vira passo.
    gesto.begin('w', { x: 300, y: 400 }, 1)
    gesto.finish()
    expect(passos() - antes).toBe(1)
  })

  it('no mapa cheio de paredes a prévia é uma linha, e o mapa só muda ao soltar', () => {
    comParedes(301)
    const { map } = useMapStore.getState()
    gesto.begin('w', { x: 300, y: 300 }, 1)
    expect(gesto.move({ x: 300, y: 400 }, false)).toBe(50)
    expect(useMapStore.getState().map).toBe(map)
    expect(previas.at(-1)?.length).toBeGreaterThan(8)
    gesto.cancel()
    expect([useMapStore.getState().map === map, previas.at(-1)]).toEqual([true, null])
    gesto.begin('w', { x: 300, y: 300 }, 1)
    gesto.move({ x: 300, y: 400 }, false)
    gesto.finish()
    expect([curva(), previas.at(-1)]).toEqual([50, null])
  })
})
