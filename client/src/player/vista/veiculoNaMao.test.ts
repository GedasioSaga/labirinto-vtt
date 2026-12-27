/**
 * O VEÍCULO DE DISCO NA MÃO (F1, 27/12/2026): o barco que é uma ficha redonda acompanha o arrasto de quem dirige, quadro a
 * quadro, com quem vai nele e a porta dele, sem virar. Ficha comum: ninguém além dela sai do lugar.
 */
import { Container, Graphics } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { buildPin, createEmptyMap } from '../../lib/mapFactory'
import type { MapData, Pin, Token } from '../../types/map'
import { createTokenGlides } from '../tokenGlide'
import { createTokenTurns } from '../tokenTurn'
import { devolverOVeiculo, levarOVeiculo } from './veiculoNaMao'

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })

function cena(aBordo: Token['aBordo']) {
  const porta: Pin = { ...buildPin('porta', { x: 200, y: 200 }, 'viagem'), doVeiculo: { minhas: ['lia'] } }
  const map: MapData = {
    ...createEmptyMap('m', 'Pesca', 20, 20, 50),
    tokens: [ficha('barco', 200, 200, { rotation: 90 }), ficha('lia', 220, 180, { aBordo }), ficha('bia', 150, 230), ficha('rute', 400, 400)],
    pins: aBordo === undefined ? [] : [porta],
  }
  const tokenViews = new Map(map.tokens.map((t) => {
    const wrapper = new Container()
    wrapper.position.set(t.x, t.y)
    return [t.id, { wrapper, corpo: null, ring: new Graphics() }]
  }))
  let portas: readonly Pin[] = []
  let pinturas = 0
  const scene = {
    tokenViews,
    tokenGlides: createTokenGlides(),
    tokenTurns: createTokenTurns(),
    portasDosVeiculos: new Container(),
    pinosPorNo: { de: () => ({ draw: (_no: Container, pins: readonly Pin[]) => { portas = pins; pinturas += 1 } }) },
    pinsSizeScale: 1,
    pinsSizeFloor: 0,
  }
  const lugares = () => [...tokenViews.values()].map(({ wrapper }) => [wrapper.position.x, wrapper.position.y])
  return { map, scene, lugares, portas: () => portas.map(({ x, y }) => [x, y]), pinturas: () => pinturas }
}

describe('o veículo de disco na mão', () => {
  it('cada quadro põe o barco e quem vai nele no mesmo afastamento da ficha dela; o gesto que não andou devolve todos', () => {
    const { map, scene, lugares, portas, pinturas } = cena({ motorista: true, leva: ['barco', 'bia'] })
    for (const [x, y] of [[230, 185], [300, 240], [300, 240]] as const) levarOVeiculo(scene, map, 'lia', { x, y }, 16)
    // A ficha dela quem leva é o arrasto; aqui só anda o resto.
    expect(lugares()).toEqual([[280, 260], [220, 180], [230, 290], [400, 400]])
    expect(portas()).toEqual([[280, 260]])
    expect(pinturas(), 'mão parada não repinta a porta').toBe(2)
    devolverOVeiculo(scene, map, 'lia')
    expect(lugares()).toEqual([[200, 200], [220, 180], [150, 230], [400, 400]])
    expect(portas()).toEqual([[200, 200]])
  })

  it.each([
    { nome: 'ficha a pé', aBordo: undefined },
    { nome: 'passageira', aBordo: { motorista: false } },
    { nome: 'quem dirige com o mestre de antes, que não diz quem vai junto', aBordo: { motorista: true } },
  ])('$nome: nada mais sai do lugar', ({ aBordo }) => {
    const { map, scene, lugares, pinturas } = cena(aBordo)
    const antes = lugares()
    levarOVeiculo(scene, map, 'lia', { x: 300, y: 240 }, 16)
    devolverOVeiculo(scene, map, 'lia')
    expect(lugares()).toEqual(antes)
    expect(pinturas()).toBe(0)
  })
})
