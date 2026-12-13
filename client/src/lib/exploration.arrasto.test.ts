/**
 * A MEMÓRIA DO JOGADOR A CADA PASSO DA FICHA (0.6.39): marcar a visão e
 * perguntar "já viu?" liam o anel inteiro a cada linha de células e a cada
 * ponto. Com as faixas (`faixasDoPoligono.ts`) leem só as arestas daquela
 * altura, e a memória tem de sair igual, bit a bit.
 *
 * O custo é contado em leituras de vértice, não em ms.
 */
import { describe, expect, it } from 'vitest'
import type { RegionPoint } from '../types/map'
import { cacheDoRecorte } from './cacheDoRecorte'
import { createExploration, encodeExploration, type Exploration, isPointExplored, markRings, talvezExploradoNaCaixa } from './exploration'

function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

const MAPA = { width: 100, height: 100, grid: 40 }
const volta = (n: number, cx: number, cy: number, raio: number, quebra: number, sorte: () => number): RegionPoint[] =>
  Array.from({ length: n }, (_, i) => {
    const r = raio * (1 - quebra + quebra * sorte())
    return { x: cx + Math.cos((i / n) * Math.PI * 2) * r, y: cy + Math.sin((i / n) * Math.PI * 2) * r }
  })

function semFaixas<T>(f: () => T): T {
  cacheDoRecorte.ligado = false
  try {
    return f()
  } finally {
    cacheDoRecorte.ligado = true
  }
}

/** Uma caminhada de anéis tortos, com área vetada, e um anel reto na linha das células. */
function andar(mapa: typeof MAPA): Exploration {
  const sorte = sorteio(9)
  const exp = createExploration(mapa)
  for (let k = 0; k < 14; k += 1) {
    markRings(exp, [volta(80 + k * 30, 20 + sorte() * 60, 20 + sorte() * 60, 5 + sorte() * 30, 0.5, sorte)], [[{ x: 40, y: 40 }, { x: 52, y: 40 }, { x: 52, y: 55 }, { x: 40, y: 55 }]])
  }
  markRings(exp, [Array.from({ length: 40 }, (_, i) => (i < 20 ? { x: 60 + i, y: 70 } : { x: 60 + (39 - i), y: 90 }))])
  return exp
}

describe('a memória marcada e perguntada pelas faixas é a de antes', () => {
  // `width`/`height` aqui são px de mundo: células de 10 px num mapa de 4.000.
  const grande = { width: 4000, height: 4000, grid: 40 }
  const caminhada = (): Exploration => {
    const sorte = sorteio(21)
    const exp = createExploration(grande)
    const veto = [volta(30, 2000, 2000, 260, 0.2, sorteio(3))]
    for (let k = 0; k < 14; k += 1) markRings(exp, [volta(100 + k * 60, 500 + sorte() * 3000, 500 + sorte() * 3000, 250 + sorte() * 500, 0.5, sorte)], veto)
    markRings(exp, [Array.from({ length: 40 }, (_, i) => (i < 20 ? { x: 100 + i * 20, y: 300 } : { x: 100 + (39 - i) * 20, y: 700 }))])
    return exp
  }

  it('os mesmos bits e os mesmos contornos, no mapa grande e no miúdo', () => {
    expect(encodeExploration(caminhada())).toEqual(semFaixas(() => encodeExploration(caminhada())))
    expect(encodeExploration(andar(MAPA))).toEqual(semFaixas(() => encodeExploration(andar(MAPA))))
    expect(caminhada().rings.length).toBeGreaterThan(5)
  })

  it('a mesma resposta ponto a ponto, e a caixa sem nada explorado nunca tem ponto explorado', () => {
    const exp = caminhada()
    const sorte = sorteio(4)
    let vazias = 0
    for (let k = 0; k < 1500; k += 1) {
      const minX = sorte() * 4600 - 300
      const minY = sorte() * 4600 - 300
      const [w, h] = [sorte() * 300, sorte() * 300]
      const pontos = [{ x: minX, y: minY }, { x: minX + w, y: minY + h }, ...Array.from({ length: 12 }, () => ({ x: minX + sorte() * w, y: minY + sorte() * h }))]
      const agora = pontos.map((p) => isPointExplored(exp, p))
      expect(agora).toEqual(semFaixas(() => pontos.map((p) => isPointExplored(exp, p))))
      if (!talvezExploradoNaCaixa(exp, minX, minY, minX + w, minY + h)) {
        vazias += 1
        expect(agora).not.toContain(true)
      }
    }
    expect(vazias).toBeGreaterThan(100)
    // Caixa que não é caixa: na dúvida, pergunte ponto a ponto.
    expect(talvezExploradoNaCaixa(exp, Number.NaN, 0, 10, 10)).toBe(true)
  })
})

describe('CUSTO da memória num passo da ficha', () => {
  it('marcar um anel de 3 mil vértices não relê o anel a cada linha de células', () => {
    let leituras = 0
    const contado = volta(3000, 2000, 2000, 1500, 0.02, sorteio(8)).map((p) => ({
      x: p.x,
      get y() {
        leituras += 1
        return p.y
      },
    }))
    const exp = createExploration({ width: 4000, height: 4000, grid: 40 })
    markRings(exp, [contado])
    expect(exp.bits.some((b) => b !== 0)).toBe(true)
    // Antes: 300 linhas x 3 alturas, o anel inteiro em cada uma. Agora: umas poucas passadas.
    expect(leituras / contado.length).toBeLessThan(60)
  })
})
