/**
 * O VOLANTE (F1, 26/12/2026): na curva o carro ia de lado e de ré, porque a frente seguia a linha do começo do arrasto até a mão;
 * e atravessava a parede na mão para perder o caminho inteiro ao soltar. As mãos daqui são gestos de verdade, a 60 quadros por
 * segundo, e o caminho que sai delas é o que o mestre confere.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import type { MapData, RegionPoint, Wall } from '../../types/map'
import { objetoViraVeiculo } from './conversao'
import { cantosDoCorpo, temCorpo } from './corpo'
import { estradaDoVeiculo, type Pose } from './estrada'
import { ateOndeATrilhaVai } from './trilha'
import { dirigir, pegarOVolante, soltarOVolante, type Volante } from './volante'

const G = 64
const QUADRO_MS = 1000 / 60
type Casas = readonly (readonly [x: number, y: number])[]

const parede = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksMove: true, blocksLight: true, door: null, ...extra })

/** Um carro de 3 por 1,5 casas em `onde`, com a frente para a direita (o carro nasce deitado) ou para baixo. */
function patio([x, y]: readonly [number, number], walls: Wall[] = [], paraBaixo = false): MapData {
  return objetoViraVeiculo(
    { ...createEmptyMap('p', 'Pátio', 14, 14, G), walls, props: [{ id: 'carro', src: '', x: x * G, y: y * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'carroModerno', ...(paraBaixo ? { rotation: 90 } : {}) }], tokens: [] },
    'carro',
    'v',
  )
}

function oCarro(map: MapData) {
  const v = map.tokens.find((t) => t.id === 'v')
  if (v === undefined || !temCorpo(v)) throw new Error('sem veículo')
  return v
}

const graus = (a: number, b: number): number => Math.abs(((a - b + 540) % 360) - 180)

/** A mão corre pelos pontos a `vel` casas por segundo e solta no último. Quanto ele andou, e quanto disso foi de lado e de ré, em casas. */
function arrastar(map: MapData, mao: Casas, vel: number): { v: Volante; fim: Pose; andou: number; deLado: number; deRe: number; poses: Pose[] } {
  const carro = oCarro(map)
  const estrada = estradaDoVeiculo(map, carro)
  const v = pegarOVolante(carro)
  const poses: Pose[] = [{ ...v.pose }]
  let [andou, deLado, deRe] = [0, 0, 0]
  const quadro = (m: RegionPoint): void => {
    const de = v.pose
    dirigir(v, m, QUADRO_MS, G, estrada)
    const giro = (v.pose.rotation * Math.PI) / 180
    const [dx, dy] = [(v.pose.x - de.x) / G, (v.pose.y - de.y) / G]
    andou += Math.hypot(dx, dy)
    deLado += Math.abs(dx * Math.cos(giro) + dy * Math.sin(giro))
    deRe += Math.max(0, -(dx * Math.sin(giro) - dy * Math.cos(giro)))
    poses.push({ ...v.pose })
  }
  mao.slice(1).forEach(([x, y], i) => {
    const [x0, y0] = mao[i] ?? [x, y]
    const quadros = Math.max(1, Math.round((Math.hypot(x - x0, y - y0) / vel) * 60))
    for (let q = 1; q <= quadros; q += 1) quadro({ x: (x0 + ((x - x0) * q) / quadros) * G, y: (y0 + ((y - y0) * q) / quadros) * G })
  })
  const [x, y] = mao[mao.length - 1] ?? [0, 0]
  return { v, fim: soltarOVolante(v, { x: x * G, y: y * G }, G, estrada), andou, deLado, deRe, poses }
}

describe('o carro na mão de quem dirige', () => {
  it('na curva e na volta em U ele vai de frente, chega onde a mão soltou e fica com o rumo do fim do gesto', () => {
    const curva = arrastar(patio([3, 3]), [[3, 3], [8, 3], [9, 3.6], [9, 9]], 3.4)
    expect(Math.hypot(curva.fim.x - 9 * G, curva.fim.y - 9 * G)).toBeLessThanOrEqual(2)
    expect(graus(curva.fim.rotation, 180), 'olhando para baixo').toBeLessThan(4)
    expect(curva.deRe).toBe(0)
    expect(curva.deLado / curva.andou).toBeLessThan(0.1)

    const emU = arrastar(patio([3, 3], [], true), [[3, 3], [3, 7], [3.7, 8.2], [5.7, 8.2], [6.5, 7], [6.5, 3]], 3.2)
    expect(Math.hypot(emU.fim.x - 6.5 * G, emU.fim.y - 3 * G)).toBeLessThanOrEqual(2)
    expect(graus(emU.fim.rotation, 0), 'voltou olhando para cima').toBeLessThan(4)
    expect(emU.deRe).toBeLessThan(0.05)
    expect(emU.deLado / emU.andou).toBeLessThan(0.15)
  })

  it('a mão parada, tremendo, não gira o carro', () => {
    const tremor: Casas = Array.from({ length: 40 }, (_, i) => [6 + (i % 2) * 0.04, 5 + ((i % 3) - 1) * 0.05] as const)
    const { fim, poses } = arrastar(patio([3, 5]), [[3, 5], [6, 5], ...tremor], 2)
    expect(Math.max(...poses.map((p) => graus(p.rotation, 90)))).toBeLessThan(4)
    expect(graus(fim.rotation, 90)).toBeLessThan(4)
  })

  it('a parede o segura enquanto a mão passa dela; ele desliza ao longo, e fica onde parou', () => {
    const muro = parede('m', 7, 0, 7, 14)
    const reto = arrastar(patio([3, 5], [muro]), [[3, 5], [10, 5]], 4)
    const naParede = (p: Pose): number => Math.max(...cantosDoCorpo({ ...oCarro(patio([3, 5])), ...p }, G).map((c) => c.x / G))
    expect(Math.max(...reto.poses.map(naParede)), 'nunca do outro lado').toBeLessThan(7.15)
    expect(naParede(reto.fim), 'encostado').toBeGreaterThan(6.8)
    expect(reto.v.segurou).toBe('wall')

    const deslizou = arrastar(patio([3, 3], [muro]), [[3, 3], [9, 5], [9, 9]], 4)
    expect(Math.max(...deslizou.poses.map(naParede))).toBeLessThan(7.15)
    expect(deslizou.fim.y / G, 'desceu ao longo do muro').toBeGreaterThan(7.5)
    expect(graus(deslizou.fim.rotation, 180), 'de frente para onde deslizou, e não atravessado no muro').toBeLessThan(25)
    expect(deslizou.deLado / deslizou.andou).toBeLessThan(0.35)
  })
})

describe('a trilha no mestre', () => {
  const sempre = () => null

  it('anda de novo o que ela andou; a parede que só ele conhece segura o carro ali, com o rumo daquele ponto', () => {
    const { v, fim } = arrastar(patio([3, 3]), [[3, 3], [8, 3], [9, 3.6], [9, 9]], 3.4)
    const livre = patio([3, 3])
    expect(ateOndeATrilhaVai(livre, oCarro(livre), v.trilha, sempre)).toEqual({ ok: true, pose: fim, caminho: v.trilha.slice(1) })

    const segredo = patio([3, 3], [parede('s', 5, 7, 13, 7, { hidden: true })])
    const parou = ateOndeATrilhaVai(segredo, oCarro(segredo), v.trilha, sempre)
    if (parou?.ok !== true) throw new Error('esperava parar no meio do caminho')
    expect(parou.parou, 'e a tela dela diz por quê').toBe('wall')
    expect(v.trilha).toContainEqual(parou.pose)
    expect(parou.pose.y / G).toBeGreaterThan(4.5)
    expect(Math.max(...cantosDoCorpo({ ...oCarro(segredo), ...parou.pose }, G).map((c) => c.y / G))).toBeLessThan(7.15)
  })

  it('trilha forjada não pula a parede; a que salta, não sai do carro ou não anda não serve, e vale o passo reto', () => {
    const map = patio([3, 5], [parede('m', 7, 0, 7, 14)])
    const carro = oCarro(map)
    const daqui: Pose = { x: carro.x, y: carro.y, rotation: 90 }
    const deCasaEmCasa = Array.from({ length: 9 }, (_, i): Pose => ({ x: (3 + i) * G, y: 5 * G, rotation: 90 }))
    expect(ateOndeATrilhaVai(map, carro, deCasaEmCasa, sempre)).toEqual({ ok: true, pose: deCasaEmCasa[2], caminho: deCasaEmCasa.slice(1, 3), parou: 'wall' })
    expect(ateOndeATrilhaVai(map, carro, [daqui, { x: 11 * G, y: 5 * G, rotation: 90 }], sempre)).toBeNull()
    expect(ateOndeATrilhaVai(map, carro, [daqui, { x: 1e308, y: -1e308, rotation: 90 }], sempre)).toBeNull()
    expect(ateOndeATrilhaVai(map, carro, [{ ...daqui, x: 9 * G }, { x: 11 * G, y: 5 * G, rotation: 90 }], sempre)).toBeNull()
    expect(ateOndeATrilhaVai(map, carro, [daqui], sempre)).toBeNull()
  })
})
