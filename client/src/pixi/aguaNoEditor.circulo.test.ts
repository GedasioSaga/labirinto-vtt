import { Graphics } from 'pixi.js'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import type { Agua, RegionPoint } from '../types/map'
import { criarGestoDaAgua, type GestoDaAgua } from './aguaNoEditor'

/**
 * CÍRCULO DE ÁGUA E RIO RETO (pedidos de 08/12/2026: "deveria ter como fazer
 * um círculo com água, fácil" e "apertar control faz o rio vir em linha
 * reta"), no mapa de 30 x 30 casas de 40 px.
 */
const G = 40
const casa = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
let gesto: GestoDaAgua
let avisos: string[]

const primeira = (): Agua => {
  const a = (useMapStore.getState().map.aguas ?? [])[0]
  if (a === undefined) throw new Error('sem água no mapa')
  return a
}
const caixa = (pts: readonly RegionPoint[]) => ({
  x0: Math.min(...pts.map((p) => p.x)),
  x1: Math.max(...pts.map((p) => p.x)),
  y0: Math.min(...pts.map((p) => p.y)),
  y1: Math.max(...pts.map((p) => p.y)),
})
/** Maior distância de um ponto à reta de `a` a `b` (px). */
const desvioDaReta = (pts: readonly RegionPoint[], a: RegionPoint, b: RegionPoint): number => {
  const len = Math.hypot(b.x - a.x, b.y - a.y)
  return Math.max(...pts.map((p) => Math.abs((b.x - a.x) * (a.y - p.y) - (a.x - p.x) * (b.y - a.y)) / len))
}

beforeEach(() => {
  useMapStore.getState().loadMap(createEmptyMap('m', 'M', 30, 30, G))
  useMapStore.setState({ activeTool: 'agua', camera: { x: 0, y: 0, scale: 1 } })
  useFerramentaDaAgua.setState({ tipo: 'lago', forma: 'circulo', largura: 2, escolhida: null, pincel: null })
  avisos = []
  gesto = criarGestoDaAgua({ rascunho: new Graphics(), avisar: (t) => avisos.push(t) })
})

afterEach(() => gesto.destruir())

describe('forma Círculo', () => {
  it('lago oval de canto a canto, redondo com Shift; rio de centro para fora vira anel fechado; pequeno demais avisa', () => {
    gesto.comecar(casa(2, 2), false)
    gesto.mover(casa(12, 6))
    gesto.soltar(casa(12, 6))
    const oval = primeira()
    expect(oval.tipo).toBe('lago')
    expect(oval.reto).toBeUndefined()
    const c = caixa(oval.pontos)
    expect(c.x1 - c.x0).toBeCloseTo(10 * G, 0)
    expect(c.y1 - c.y0).toBeCloseTo(4 * G, 0)

    // Com Shift, o lado maior vale para os dois: redondo.
    useMapStore.getState().loadMap(createEmptyMap('m', 'M', 30, 30, G))
    gesto.comecar(casa(2, 2), false)
    gesto.mover(casa(12, 6), { shift: true })
    gesto.soltar(casa(12, 6), { shift: true })
    const redondo = caixa(primeira().pontos)
    expect(redondo.x1 - redondo.x0).toBeCloseTo(redondo.y1 - redondo.y0, 0)

    // Rio: do centro (15,15) até 5 casas: o anel fecha (último = primeiro) e cada ponto está no raio.
    useMapStore.getState().loadMap(createEmptyMap('m', 'M', 30, 30, G))
    useFerramentaDaAgua.setState({ tipo: 'rio' })
    gesto.comecar(casa(15, 15), false)
    gesto.mover(casa(20, 15))
    gesto.soltar(casa(20, 15))
    const anel = primeira()
    expect(anel.tipo).toBe('rio')
    expect(anel.anel).toBe(true)
    expect(anel.pontos[anel.pontos.length - 1]).toEqual(anel.pontos[0])
    for (const p of anel.pontos) expect(Math.hypot(p.x - 15 * G, p.y - 15 * G)).toBeCloseTo(5 * G, -1)

    // Anel menor que a largura do rio: avisa e não nasce nada novo.
    useMapStore.getState().loadMap(createEmptyMap('m', 'M', 30, 30, G))
    gesto.comecar(casa(15, 15), false)
    gesto.mover(casa(16, 15))
    gesto.soltar(casa(16, 15))
    expect(useMapStore.getState().map.aguas ?? []).toHaveLength(0)
    expect(avisos.at(-1)).toContain('anel')
  })
})

describe('rio reto com Ctrl', () => {
  it('do ponto onde o Ctrl foi apertado até o cursor, o traço sai reto; sem Ctrl, segue a mão', () => {
    useFerramentaDaAgua.setState({ tipo: 'rio', forma: 'mao' })
    // À mão até (5,5), em curva; com Ctrl, o cursor dá uma volta torta mas o traço vai reto de (5,5) a (20,5).
    gesto.comecar(casa(2, 2), false)
    for (const p of [casa(3, 4), casa(5, 5)]) gesto.mover(p)
    for (const p of [casa(9, 12), casa(14, 1), casa(18, 9)]) gesto.mover(p, { ctrl: true })
    gesto.soltar(casa(20, 5), { ctrl: true })
    const rio = primeira()
    const depoisDoCtrl = rio.pontos.filter((p) => p.x > 5 * G + 1)
    expect(depoisDoCtrl.length).toBeGreaterThan(3)
    expect(desvioDaReta(depoisDoCtrl, casa(5, 5), casa(20, 5))).toBeLessThan(1)
    expect(rio.pontos[rio.pontos.length - 1]).toEqual(casa(20, 5))
    // O começo à mão continua lá.
    expect(rio.pontos[0]).toEqual(casa(2, 2))
  })
})

describe('bolinhas do anel de rio (09/12/2026)', () => {
  it('a 1ª e a última viram uma bolinha só no encontro, e arrastá-la leva as duas pontas: o anel continua fechado', () => {
    useFerramentaDaAgua.setState({ tipo: 'rio', forma: 'circulo' })
    gesto.comecar(casa(15, 15), false)
    gesto.mover(casa(20, 15))
    gesto.soltar(casa(20, 15))
    const anel = primeira()
    expect(anel.anel).toBe(true)
    useFerramentaDaAgua.setState({ escolhida: anel.id })
    // O 1º ponto do anel nasce no ângulo 0: 5 casas à direita do centro, no encontro das duas pontas.
    expect(anel.pontos[0]).toEqual(casa(20, 15))
    gesto.comecar(casa(20, 15), false)
    gesto.mover(casa(22, 15))
    gesto.soltar(casa(22, 15))
    const depois = primeira()
    expect(depois.anel).toBe(true)
    expect(depois.pontos).toHaveLength(anel.pontos.length)
    expect(depois.pontos[0]).toEqual(casa(22, 15))
    expect(depois.pontos[depois.pontos.length - 1], 'a última ponta vai junto: o anel não abre').toEqual(depois.pontos[0])
  })
})

describe('Ctrl apertado ou solto sem mexer o mouse (09/12/2026)', () => {
  it('soltar e apertar o Ctrl parado prende um canto novo ali: a reta seguinte sai dele, sem apagar a anterior', () => {
    useFerramentaDaAgua.setState({ tipo: 'rio', forma: 'mao' })
    gesto.comecar(casa(2, 5), false)
    gesto.mover(casa(5, 5))
    gesto.mover(casa(10, 5), { ctrl: true })
    // Parado em (10,5): solta e aperta o Ctrl de novo, e só então vira para baixo.
    gesto.teclas({ ctrl: false })
    gesto.teclas({ ctrl: true })
    gesto.mover(casa(10, 12), { ctrl: true })
    gesto.soltar(casa(10, 12), { ctrl: true })
    const rio = primeira()
    const pertoDoCanto = rio.pontos.some((p) => Math.hypot(p.x - 10 * G, p.y - 5 * G) < 1)
    expect(pertoDoCanto, 'o canto em (10,5) fica: a 2ª reta sai dele').toBe(true)
    expect(desvioDaReta(rio.pontos.filter((p) => p.y > 5 * G + 1), casa(10, 5), casa(10, 12))).toBeLessThan(1)
  })
})
