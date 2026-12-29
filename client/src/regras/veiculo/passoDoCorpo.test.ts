import { describe, expect, it } from 'vitest'
import { createEmptyMap, setTokenPosition } from '../../lib/mapFactory'
import { boardVehicle } from '../../lib/vehicle'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { objetoViraVeiculo } from './conversao'
import { cantosDoCorpo, pontoNoCorpo, temCorpo } from './corpo'
import { passoDoCorpo, puxarACorda, viradaNoLugar } from './passoDoCorpo'

const G = 64
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksMove: true, blocksLight: true, door: null })

/** Um pátio de 24 casas com muro em volta, um muro no meio e um vão de 3 casas nele. */
function patio(): MapData {
  const f = 24 * G
  const map: MapData = {
    ...createEmptyMap('p', 'Pátio', 24, 24, G),
    walls: [parede('n', 0, 0, f, 0), parede('l', f, 0, f, f), parede('s', f, f, 0, f), parede('o', 0, f, 0, 0), parede('m1', 12 * G, 0, 12 * G, 10 * G), parede('m2', 12 * G, 13 * G, 12 * G, f)],
    props: [{ id: 'carro', src: '', x: 5 * G, y: 5 * G, width: 3.5 * G, height: 1.7 * G, linkedMapPath: null, mobilia: 'carroModerno' }],
    tokens: ['ana', 'bia'].map((id) => ({ id, characterId: null, name: id, x: 5 * G, y: 5 * G, size: 1, image: null })),
  }
  return objetoViraVeiculo(map, 'carro', 'v')
}

/** O segmento entra no miolo do corpo (0,9 dele)? Amostrado a cada 4 px: grosso, mas independente da conta que se testa. */
function paredeNoCorpo(map: MapData): string | null {
  const v = map.tokens.find((t) => t.id === 'v')
  if (v === undefined || !temCorpo(v)) return 'sem veículo'
  const menor = { ...v, size: v.size * 0.9 }
  const dentro = (p: RegionPoint): boolean => pontoNoCorpo(menor, G, p)
  for (const w of map.walls) {
    const n = Math.ceil(Math.hypot(w.x2 - w.x1, w.y2 - w.y1) / 4)
    for (let i = 0; i <= n; i += 1) if (dentro({ x: w.x1 + ((w.x2 - w.x1) * i) / n, y: w.y1 + ((w.y2 - w.y1) * i) / n })) return w.id
  }
  return null
}

describe('o passo do veículo com corpo', () => {
  it('200 passos sorteados: nenhum acaba com uma parede dentro do corpo, e quem vai a bordo segue em cima dele', () => {
    let semente = 20261226
    const sorte = (): number => (semente = (semente * 48271) % 2147483647) / 2147483647
    let map = ['ana', 'bia'].reduce((m, id) => {
      const r = boardVehicle(m, 'v', id)
      return r.ok ? r.map : m
    }, patio())
    let andou = 0
    for (let i = 0; i < 200; i += 1) {
      const v = map.tokens.find((t) => t.id === 'v')
      if (v === undefined || !temCorpo(v)) throw new Error('o veículo sumiu')
      const angulo = sorte() * Math.PI * 2
      const casas = 0.5 + sorte() * 5
      const passo = passoDoCorpo(map, v, { x: v.x + Math.cos(angulo) * casas * G, y: v.y + Math.sin(angulo) * casas * G })
      if (passo === null) continue
      andou += 1
      map = setTokenPosition(map, 'v', passo.x, passo.y)
      const agora = map.tokens.find((t) => t.id === 'v')
      if (agora === undefined || !temCorpo(agora)) throw new Error('o veículo sumiu')
      expect(paredeNoCorpo(map), `passo ${i}`).toBeNull()
      expect(agora.rotation).toBe(passo.rotation)
      for (const id of ['ana', 'bia']) expect(map.tokens.some((t) => t.id === id && pontoNoCorpo(agora, G, t)), `${id} no passo ${i}`).toBe(true)
      for (const p of cantosDoCorpo(agora, G, 0.9)) expect(p.x >= 0 && p.y >= 0 && p.x <= 24 * G && p.y <= 24 * G).toBe(true)
    }
    expect(andou).toBeGreaterThan(80)
  })

  it('o ônibus arrastado duas casas, uma de cada vez, acaba virado para onde foi; o de uma casa só se ajeita', () => {
    const base: MapData = { ...createEmptyMap('p', 'Pátio', 40, 40, G), props: [{ id: 'onibus', src: '', x: 20 * G, y: 20 * G, width: 8 * G, height: 2 * G, linkedMapPath: null, mobilia: 'onibus' }] }
    const arrastar = (casas: number): number | undefined => {
      let map = objetoViraVeiculo(base, 'onibus', 'v')
      let corda: RegionPoint = { x: 20 * G, y: 20 * G }
      for (let i = 1; i <= casas; i += 1) {
        const v = map.tokens[0]
        if (!temCorpo(v)) throw new Error('sem veículo')
        const passo = passoDoCorpo(map, v, { x: 20 * G, y: (20 + i) * G }, { soOChao: true })
        if (passo === null) throw new Error('não coube')
        map = setTokenPosition(map, 'v', passo.x, passo.y)
        corda = puxarACorda(corda, passo, G)
      }
      const v = map.tokens[0]
      if (!temCorpo(v)) throw new Error('sem veículo')
      const rumo = viradaNoLugar(map, v, corda)
      return rumo === null ? v.rotation : setTokenPosition(map, 'v', v.x, v.y, rumo).tokens[0].rotation
    }
    expect(objetoViraVeiculo(base, 'onibus', 'v').tokens[0].rotation).toBe(90)
    expect([arrastar(2), arrastar(4)]).toEqual([180, 180])
    const ajeitado = arrastar(1) ?? 0
    expect(ajeitado).toBeGreaterThan(90)
    expect(ajeitado).toBeLessThan(150)
  })

  it('anda para baixo e a frente aponta para baixo; o vão estreito segura', () => {
    const map = patio()
    const v = map.tokens[0]
    if (v === undefined || !temCorpo(v)) throw new Error('sem veículo')
    expect(v.rotation).toBe(90)
    expect(passoDoCorpo(map, v, { x: v.x, y: v.y + 4 * G })).toMatchObject({ rotation: 180 })
    const fresta: MapData = { ...map, walls: [...map.walls, parede('f1', 0, 9 * G, 4.5 * G, 9 * G), parede('f2', 5.5 * G, 9 * G, 12 * G, 9 * G)] }
    expect(passoDoCorpo(fresta, v, { x: v.x, y: 12 * G })).toBeNull()
  })
})
