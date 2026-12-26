/**
 * A MURETA DO CANHÃO (26/12/2026): na torre fechada todo tiro caía a uma casa do cano. A mureta da própria peça deixa a bala
 * sair; a parede de depois segura, e a porta secreta se comporta como a parede comum.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { DoorState, MapData, Prop, Wall } from '../types/map'
import type { CanhaoDoObjeto } from '../types/mapa/objetos'
import { bocaDoCanhao, mirar, resolverCanhao, soltarTiro, type Ponto } from './canhao'
import { paredesDoTiro, portasArrombadas } from './paradaDoTiro'

const G = 50
const CANHAO: CanhaoDoObjeto = { modelo: 'muralha', lado: 'grupo', quem: 'todos' }
const PECA: Prop = { id: 'p', src: '', x: 5.5 * G, y: 5 * G, width: 3 * G, height: 1.5 * G, rotation: 0, linkedMapPath: null, mobilia: 'canhaoDeMuralha', canhao: CANHAO }
const parede = (id: string, x1: number, y1: number, x2: number, y2: number, porta: Partial<DoorState> | null = null): Wall => ({
  id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: porta === null ? null : { open: false, locked: false, kind: 'normal', ...porta },
})
/** Quatro paredes em volta da peça; a do leste, na frente do cano, pode ter porta. */
const comodo = (oeste: number, norte: number, leste: number, sul: number, porta: Partial<DoorState> | null = null): Wall[] => [
  parede('n', oeste, norte, leste, norte), parede('s', oeste, sul, leste, sul), parede('o', oeste, norte, oeste, sul), parede('l', leste, norte, leste, sul, porta),
]

function atirar(walls: Wall[], alvo: Ponto = { x: 16, y: 5 }) {
  const map: MapData = { ...createEmptyMap('m', 'M', 24, 10, G), walls, props: [PECA] }
  const c = resolverCanhao(CANHAO)
  const origem = bocaDoCanhao(PECA)
  const { quedas, rumos } = soltarTiro(c, origem, mirar(c, origem, 0, { x: alvo.x * G, y: alvo.y * G }, G), 1, () => 0, G, paredesDoTiro(map, PECA))
  const q = quedas[0] ?? origem
  return { x: Math.round((q.x / G) * 100) / 100, y: Math.round((q.y / G) * 100) / 100, portas: portasArrombadas(c, { peca: 'p', origem, quedas, rumos }, map) }
}

describe('a mureta do canhão', () => {
  it('na torre a bala sai pela parede da peça; a de depois, a da casa grande e a da muralha atravessada seguram; secreta é parede', () => {
    const noAlvo = { x: 16, y: 5, portas: [] }
    expect(atirar(comodo(3, 2.5, 8.5, 7.5)), 'torre').toEqual(noAlvo)
    expect(atirar(comodo(3, 2.5, 8.5, 7.5, { secret: true })), 'torre com porta secreta').toEqual(noAlvo)
    expect(atirar([...comodo(3, 2.5, 8.5, 7.5), parede('dobro', 8.7, 2, 8.7, 8)]), 'duas salas coladas').toEqual(noAlvo)
    expect(atirar([...comodo(3, 2.5, 8.5, 7.5), parede('longe', 12, 0, 12, 10)]), 'torre e a casa vizinha').toEqual({ x: 11.85, y: 5, portas: [] })
    expect(atirar([...comodo(3, 2.5, 8.5, 7.5), parede('longe', 12, 0, 12, 10, { secret: true })]), 'a secreta de depois').toEqual({ x: 11.85, y: 5, portas: [] })
    expect(atirar(comodo(3, 2.5, 14, 7.5)), 'casa grande').toEqual({ x: 13.85, y: 5, portas: [] })
    expect(atirar([parede('muralha', 6, 0, 6, 10), parede('perto', 9, 0, 9, 10)]), 'muralha atravessada').toEqual({ x: 8.85, y: 5, portas: [] })
    expect(atirar(comodo(3, 2.5, 8.5, 7.5, {})), 'a porta fechada da torre').toEqual({ x: 8.35, y: 5, portas: ['l'] })
    // A quina: a mira passa bem em cima do canto (8,5; 4,3) da torre.
    const boca = bocaDoCanhao(PECA)
    const passo = { x: 8.5 - boca.x / G, y: 4.3 - boca.y / G }
    const longe = { x: boca.x / G + passo.x * 5, y: boca.y / G + passo.y * 5 }
    expect(atirar(comodo(3, 4.3, 8.5, 7.5), longe).x, 'quina').toBeCloseTo(longe.x, 1)
  })
})
