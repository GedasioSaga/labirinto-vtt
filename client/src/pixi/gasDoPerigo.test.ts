import { describe, expect, it } from 'vitest'
import type { PlayerHazard } from '../lib/hazards'
import { gravarBits } from '../regras/gas'
import type { GasDaCena } from '../types/mapa/gas'
import { corVivaDoGas, derivasDaFumaca, ehGas, malhasDoGas, olhosNaSala, olhosNoGasPintado, OLHOS_NO_GAS, TAMANHO_DA_DERIVA_DA_FUMACA } from './gasDoPerigo'

/** Um gás verde de 3 casas em linha (colunas 2 a 4, linha 1) e um roxo de 1 casa, na grade de 10x5 casas de 50 px. */
function gasDeProva(): GasDaCena {
  const bits = (casas: number[]): string => {
    const b = new Uint8Array(Math.ceil(50 / 8))
    for (const i of casas) b[i >> 3] = (b[i >> 3] ?? 0) | (1 << (i & 7))
    return gravarBits(b)
  }
  return {
    casa: 50,
    colunas: 10,
    linhas: 5,
    gases: [
      { id: 'v', cor: '#6fa452', casas: [{ bits: bits([12, 13, 14]) }] },
      { id: 'r', cor: '#8a4fc4', casas: [{ bits: bits([40]) }] },
    ],
  }
}

const SALA = [
  { x: 0, y: 0 },
  { x: 500, y: 0 },
  { x: 500, y: 400 },
  { x: 0, y: 400 },
]
const perigo = (kind: PlayerHazard['kind'], cor?: string): PlayerHazard => ({ kind, points: SALA, ...(cor === undefined ? {} : { cor }) })

describe('gás do perigo', () => {
  it('só a fumaça e o vapor COM cor viram gás; sem cor, e no fogo e na água, fica a cor chapada de sempre', () => {
    expect([perigo('fumaca', '#c98fa8'), perigo('vapor', '#8a4fc4')].map(ehGas)).toEqual([true, true])
    expect([perigo('fumaca'), perigo('vapor'), perigo('fogo', '#c98fa8'), perigo('agua', '#c98fa8'), perigo('fumaca', 'rosa')].map(ehGas)).toEqual([false, false, false, false, false])
    // A cor sai mais viva, e continua a mesma cor: no rosa, o vermelho manda e o verde é o menor.
    const [r, g, b] = corVivaDoGas('#c98fa8')
    expect(r).toBeGreaterThan(0xc9 / 255)
    expect(g).toBeLessThan(b)
  })

  it('o gás só se abre em volta do olho que está DENTRO da sala: a sala vista pela porta continua presa à visão', () => {
    const dentro = { x: 250, y: 200, raio: 100 }
    const fora = { x: 700, y: 200, raio: 900 }
    expect(olhosNaSala(perigo('fumaca', '#c98fa8'), [fora, dentro])).toEqual([dentro])
    expect(olhosNaSala(perigo('fumaca', '#c98fa8'), [fora])).toEqual([])
    expect(olhosNaSala(perigo('fumaca', '#c98fa8'), Array.from({ length: 9 }, () => dentro))).toHaveLength(OLHOS_NO_GAS)
  })

  it('o gás pintado é UM retângulo por gás (a caixa da máscara) e o olho de 2 casas só abre na ficha numa casa dele', () => {
    // O orçamento de objetos (19/12/2026): era 1 malha por gás com 2 triângulos por FAIXA de casas; agora é
    // 1 malha por gás com 1 retângulo só (a caixa) e 1 textura de máscara. O verde (3 faixas de 1) e o roxo: 2 malhas.
    const malhas = malhasDoGas(gasDeProva(), 0)
    expect(malhas.map((m) => m.cor)).toEqual(['#6fa452', '#8a4fc4'])
    const verde = malhas[0]?.mascara()
    expect(verde === null || verde === undefined ? null : [verde.coluna, verde.linha, verde.largura, verde.altura]).toEqual([-1, -2, 9, 7])
    // A máscara é feita uma vez só por malha (a mesma chave reaproveita a mesma).
    expect(malhas[0]?.mascara()).toBe(verde)
    if (verde === null || verde === undefined) return
    // A ficha na casa (3, 1) do verde abre o olho com 2 casas de alcance; a da casa (0, 0), fora do gás, não.
    const dentro = { x: 175, y: 75, raio: 999 }
    const fora = { x: 25, y: 25, raio: 999 }
    expect(olhosNoGasPintado(verde, 50, [fora, dentro])).toEqual([{ x: 175, y: 75, raio: 100 }])
    expect(olhosNoGasPintado(verde, 50, Array.from({ length: 9 }, () => dentro))).toHaveLength(OLHOS_NO_GAS)
  })

  it('a deriva da fumaça sai em frações do ladrilho, igual no mesmo instante, e o relógio de parede não perde a precisão', () => {
    const a = new Float32Array(TAMANHO_DA_DERIVA_DA_FUMACA)
    const b = new Float32Array(TAMANHO_DA_DERIVA_DA_FUMACA)
    const agora = 1_766_160_000.25
    derivasDaFumaca(agora, a)
    derivasDaFumaca(agora, b)
    expect(a).toEqual(b)
    expect(a.slice(0, 18).every((v) => v >= 0 && v < 1)).toBe(true)
    // Um décimo de segundo depois, a deriva × 1 andou 0,12 × 0,1 / 9 = 0,00133 do ladrilho (no vento normalizado, 0,8 em x).
    derivasDaFumaca(agora + 0.1, b)
    const andou = (b[0] ?? 0) - (a[0] ?? 0)
    expect(andou < 0 ? andou + 1 : andou).toBeCloseTo((0.12 * 0.1 * 0.8) / 9, 5)
  })
})
