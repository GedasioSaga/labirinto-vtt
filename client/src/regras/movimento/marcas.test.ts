/** A MARCA DO TERRENO DIFÍCIL no mapa do mestre: onde ela cai, e que a área comum não ganha nenhuma. */
import { describe, expect, it } from 'vitest'
import { pointInRing } from '../../lib/floorContour'
import type { Region, RegionPoint } from '../../types/map'
import { marcasDoTerrenoDificil, MARCAS_POR_AREA_MAX } from './marcas'

const G = 50
const caixa = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [{ x: x0 * G, y: y0 * G }, { x: x1 * G, y: y0 * G }, { x: x1 * G, y: y1 * G }, { x: x0 * G, y: y1 * G }]
const area = (id: string, points: RegionPoint[], custoDeAndar?: number): Region => ({ id, points, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, ...(custoDeAndar === undefined ? {} : { custoDeAndar }) })

describe('marcasDoTerrenoDificil', () => {
  it('só a área com custo ganha marca, e toda marca cai inteira dentro dela', () => {
    const lama = caixa(10, 0, 16, 6)
    const marcas = marcasDoTerrenoDificil([area('comum', caixa(0, 0, 6, 6)), area('lama', lama, 2)], G)
    expect(marcas.length).toBeGreaterThan(3)
    for (const ponta of marcas.flat()) expect(pointInRing(ponta, lama)).toBe(true)
  })

  it('a área de uma casa só também mostra uma', () => {
    expect(marcasDoTerrenoDificil([area('poça', caixa(3, 3, 4, 4), 1.5)], G)).toHaveLength(1)
  })

  it('o corredor de uma casa de largura é marcado de ponta a ponta', () => {
    expect(marcasDoTerrenoDificil([area('corredor', caixa(2, 0, 3, 8), 2)], G)).toHaveLength(4)
  })

  it('a área enorme espalha as marcas em vez de parar no meio', () => {
    const marcas = marcasDoTerrenoDificil([area('pântano', caixa(0, 0, 200, 200), 3)], G)
    expect(marcas.length).toBeLessThanOrEqual(MARCAS_POR_AREA_MAX)
    expect(Math.max(...marcas.flat().map((p) => p.y))).toBeGreaterThan(180 * G)
  })
})
