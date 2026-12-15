import { beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import * as mapFactory from '../lib/mapFactory'
import type { Agua, Prop, Token, Wall } from '../types/map'

/**
 * A ÁGUA QUE VOLTA EMPURRA (decisão do dono de 14/12/2026 23:03, PEDIDOS.md "Comporta que corta a água"). Grade 50,
 * o rio em pé de (550, 20) a (550, 580), 2 casas de largura (meia largura 50 px), correndo para baixo; a comporta
 * fechada em (550, 300). Rio abaixo dela (y > 300) é o leito seco.
 */

const s = () => useMapStore.getState()
const GRADE = 50
const RIO: Agua = { id: 'rio', tipo: 'rio', cor: '#4b87a8', largura: 2, barra: true, pontos: [{ x: 550, y: 20 }, { x: 550, y: 580 }] }
const COMPORTA: Prop = { id: 'comporta', src: '', x: 550, y: 300, width: 100, height: 50, linkedMapPath: null, mobilia: 'comporta', cortaAgua: { segundos: 3 } }
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
const onde = (id: string) => {
  const t = s().map.tokens.find((k) => k.id === id)
  return t === undefined ? null : { x: t.x, y: t.y }
}

describe('comporta: a água que volta empurra a ficha', () => {
  beforeEach(() => {
    const base = mapFactory.createEmptyMap('m', 'M', 20, 12, GRADE)
    s().loadMap({ ...base, offFloor: 'free', aguas: [RIO], props: [COMPORTA], tokens: [ficha('lara', 525, 425), ficha('bia', 575, 450), ficha('acima', 550, 150), ficha('margem', 425, 425)] })
  })

  it('abrir leva quem está no leito seco à margem mais perto; o Ctrl+Z devolve ao ponto exato', () => {
    s().trocarComporta('comporta', 'aberta')
    // Meia largura do rio (50) mais meia casa (25), do meio do rio para o lado em que a ficha estava.
    expect(onde('lara')).toEqual({ x: 475, y: 425 })
    expect(onde('bia')).toEqual({ x: 625, y: 450 })
    // Quem já estava na água de cima da comporta e quem estava na margem não se mexem.
    expect(onde('acima')).toEqual({ x: 550, y: 150 })
    expect(onde('margem')).toEqual({ x: 425, y: 425 })
    s().undo()
    expect(s().map.props[0].mobiliaVersao).toBeUndefined()
    expect(onde('lara')).toEqual({ x: 525, y: 425 })
    expect(onde('bia')).toEqual({ x: 575, y: 450 })
  })

  it('a margem é lugar livre: parede à esquerda manda para a direita; parede dos dois lados, a ficha fica', () => {
    const base = s().map
    s().loadMap({ ...base, walls: [parede('esq', 490, 0, 490, 600)] })
    s().trocarComporta('comporta', 'aberta')
    expect(onde('lara')).toEqual({ x: 625, y: 425 })
    s().loadMap({ ...base, walls: [parede('esq', 490, 0, 490, 600), parede('dir', 610, 0, 610, 600)] })
    s().trocarComporta('comporta', 'aberta')
    expect(onde('lara')).toEqual({ x: 525, y: 425 })
  })

  it('duas fichas lado a lado no leito vão para pontos diferentes, e o Ctrl+Z devolve as duas', () => {
    // Rio de 3 casas (meia largura 75): a da casa de 500 e a do meio exato (550).
    const largo: Agua = { ...RIO, largura: 3 }
    s().loadMap({ ...s().map, aguas: [largo], tokens: [ficha('a', 500, 425), ficha('b', 550, 425)] })
    s().trocarComporta('comporta', 'aberta')
    const a = onde('a')
    const b = onde('b')
    expect(a).toEqual({ x: 450, y: 425 })
    expect(b).toEqual({ x: 650, y: 425 })
    s().undo()
    expect(onde('a')).toEqual({ x: 500, y: 425 })
    expect(onde('b')).toEqual({ x: 550, y: 425 })
  })

  it('a ficha parada EM CIMA da comporta ao abrir vai para a margem ao lado da peça, e o Ctrl+Z a devolve', () => {
    s().loadMap({ ...s().map, tokens: [ficha('lara', 550, 300)] })
    s().trocarComporta('comporta', 'aberta')
    // No meio exato do rio, o lado que olha para o meio do mapa (x = 500): fora do rio e fora da peça (x de 500 a 600).
    expect(onde('lara')).toEqual({ x: 475, y: 300 })
    s().undo()
    expect(s().map.props[0].mobiliaVersao).toBeUndefined()
    expect(onde('lara')).toEqual({ x: 550, y: 300 })
  })

  it('desligar o "Corta a água" da comporta fechada também devolve a água, e empurra no mesmo passo', () => {
    const antes = s().past.length
    s().setPropCortaAgua('comporta', { segundos: 3, desligado: true })
    expect(onde('lara')).toEqual({ x: 475, y: 425 })
    expect(s().past.length - antes).toBe(1)
    s().undo()
    expect(onde('lara')).toEqual({ x: 525, y: 425 })
  })
})
