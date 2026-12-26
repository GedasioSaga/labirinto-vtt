/**
 * A MURETA DO CANHÃO (26/12/2026): na torre fechada todo tiro caía a uma casa do cano. A mureta da própria peça deixa a bala
 * sair; a parede de depois segura, e a porta secreta se comporta como a parede comum.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { DoorState, MapData, Prop, Wall } from '../types/map'
import type { CanhaoDoObjeto } from '../types/mapa/objetos'
import { bocaDoCanhao, frenteDaPeca, mirar, paradaDaBala, resolverCanhao, soltarTiro, type Ponto } from './canhao'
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

  it('o arco inteiro sai da própria torre, de grau em grau; do mesmo jeito, o que não é a mureta segura', () => {
    /** Os rumos, em graus do mapa, em que a bala não chega ao ponto da mira. */
    const presos = (peca: Prop, walls: Wall[], canhao: CanhaoDoObjeto = CANHAO): number[] => {
      const map: MapData = { ...createEmptyMap('m', 'M', 60, 60, G), walls, props: [peca] }
      const c = resolverCanhao(canhao)
      const origem = bocaDoCanhao(peca)
      const paredes = paredesDoTiro(map, peca)
      const frente = Math.round((frenteDaPeca(peca) * 180) / Math.PI)
      return Array.from({ length: c.abertura + 1 }, (_, i) => frente - c.abertura / 2 + i).filter((graus) => {
        const a = (graus * Math.PI) / 180
        const ate = { x: origem.x + Math.cos(a) * c.max * G, y: origem.y + Math.sin(a) * c.max * G }
        const parou = paradaDaBala(c, origem, ate, paredes, G)
        return parou.x !== ate.x || parou.y !== ate.y
      })
    }
    // A torre da mesa que mostrou o defeito: 7 x 7 casas, o canhão torto nela e o corredor saindo pela esquerda.
    const daMesa = (rotation: number): Prop => ({ ...PECA, mobilia: 'canhao', x: 22.4 * G, y: 15.6 * G, width: 4 * G, height: 2.6 * G, rotation })
    const lados = (de: number): Wall[] => [
      parede('n', 19 - de, 12 - de, 26 + de, 12 - de), parede('l', 26 + de, 12 - de, 26 + de, 19 + de), parede('s', 26 + de, 19 + de, 19 - de, 19 + de),
      parede('o1', 19 - de, 12 - de, 19 - de, 14.5), parede('o2', 19 - de, 17, 19 - de, 19 + de),
    ]
    for (let giro = -180; giro < 180; giro += 15) expect(presos(daMesa(giro), lados(0)), `a torre, giro ${giro}`).toEqual([])
    expect(presos(daMesa(-120), [...lados(0), ...lados(0.3)]), 'a parede dobrada').toEqual([])
    // A parede em pedaços, com uma porta aberta no meio, ainda é a mesma parede.
    const emPedacos = [parede('n1', 19, 12, 21, 12), parede('n2', 21, 12, 24, 12), parede('n3', 24, 12, 26, 12), parede('o1', 19, 12, 19, 14), parede('o2', 19, 14, 19, 15.4, { open: true }), parede('o3', 19, 15.4, 19, 19), parede('s', 19, 19, 26, 19), parede('l', 26, 12, 26, 19)]
    expect(presos(daMesa(-150), emPedacos), 'a parede em pedaços').toEqual([])
    const quePegaQuemCorre: Prop = { ...PECA, mobilia: 'canhaoAntiaereo', x: 22.5 * G, y: 15.5 * G, width: 2 * G, height: 2 * G }
    expect(presos(quePegaQuemCorre, lados(0), { ...CANHAO, modelo: 'antiaereo' }), 'a volta inteira do antiaéreo').toEqual([])

    // O controle: a 3,3 casas de frente a parede é de outro lugar, e a segunda parede segura em todos os rumos.
    const { x, y } = bocaDoCanhao(PECA)
    const deFrente = x / G + 3.3
    expect(presos(PECA, [parede('frente', deFrente, y / G - 20, deFrente, y / G + 20)])).toHaveLength(61)
    expect(presos(daMesa(-120), [...lados(0), ...lados(2)])).toHaveLength(61)
  })
})
