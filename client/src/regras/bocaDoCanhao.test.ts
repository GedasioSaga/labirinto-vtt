/**
 * DE ONDE A BALA SAI (25/12/2026). A folha das 13 bocas é `docs/design/goal-22-12/provas/canhao-bocas.jpg`; aqui, a conta:
 * a boca acompanha o giro e o esticado, sobe na tela na vista 3/4 e o canhão pintado de frente mira para onde aponta.
 */
import { describe, expect, it } from 'vitest'
import type { Prop } from '../types/map'
import { bocaDoCanhao, bocaNoDesenho, frenteDaPeca } from './bocaDoCanhao'
import { ehPecaDeCanhao, mirar, resolverCanhao } from './canhao'

const G = 50
const peca = (mobilia: Prop['mobilia'], casasW: number, casasH: number, rotation?: number): Prop => ({ id: 'p', src: '', x: 20 * G, y: 20 * G, width: casasW * G, height: casasH * G, rotation, linkedMapPath: null, mobilia })
const emCasas = (p: { x: number; y: number }) => ({ x: Number((p.x / G - 20).toFixed(2)), y: Number((p.y / G - 20).toFixed(2)) })

describe('a boca do canhão', () => {
  it('no morteiro sai do meio da peça, gira e estica com ela, e sobe na vista 3/4', () => {
    expect(ehPecaDeCanhao('morteiroDeCerco')).toBe(true)
    expect(emCasas(bocaDoCanhao(peca('morteiroDeCerco', 2, 2)))).toEqual({ x: 0.42, y: 0 })
    expect(emCasas(bocaDoCanhao(peca('morteiroDeCerco', 4, 4, 90)))).toEqual({ x: 0, y: 0.84 })
    expect(emCasas(bocaNoDesenho(peca('morteiroDeCerco', 2, 2), false))).toEqual({ x: 0.42, y: 0 })
    expect(emCasas(bocaNoDesenho(peca('morteiroDeCerco', 2, 2, 180), true))).toEqual({ x: -0.42, y: -1.5 })
    // O objeto qualquer que o mestre fez de canhão: a ponta, como sempre foi.
    expect(emCasas(bocaDoCanhao(peca(undefined, 2, 1)))).toEqual({ x: 0.95, y: 0 })
    // Do arquivo pode vir qualquer nome.
    const estranha: Prop = { ...peca(undefined, 2, 1), ...JSON.parse('{"mobilia":"constructor"}') }
    expect(emCasas(bocaNoDesenho(estranha, true))).toEqual({ x: 0.95, y: 0 })
  })

  it('o colossal pintado de frente mira para o alto, à esquerda, e recusa o lado de trás', () => {
    const p = peca('canhaoColossalDeFrente', 12, 12)
    const canhao = resolverCanhao({ modelo: 'gigante', lado: 'grupo', quem: 'todos' })
    const origem = bocaDoCanhao(p)
    expect(emCasas(origem)).toEqual({ x: -3.7, y: -3.6 })
    const a = (dx: number, dy: number) => mirar(canhao, origem, frenteDaPeca(p), { x: origem.x + dx * G, y: origem.y + dy * G }, G).recusa
    expect(a(-9, -9)).toBeNull()
    expect(a(12, 0)).toBe('Não vira tanto')
  })
})
