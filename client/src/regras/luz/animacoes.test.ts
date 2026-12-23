import { describe, expect, it } from 'vitest'
import { BATIDAS_POR_SEGUNDO_MAX, ehAnimacaoNova, minimoDoRitmo, TIPOS_DE_RITMO, VELOCIDADES_DO_RITMO } from '../../lib/ritmoDaLuz'
import type { RitmoDaLuz } from '../../types/mapa/luzes'
import { claroNoPonto, quadroDaAnimacao } from './animacoes'

/** Um minuto de luz, de 10 em 10 ms, a partir de uma hora qualquer do mundo. */
const INICIO = 1_797_000_000_000
const PASSO_MS = 10
const QUADROS = 6000
const COR = 0xffba7b
/** O ponto do chão em que o brilho é medido: no meio do claro, e fora do eixo dos fachos. */
const ONDE = 0.5
const RUMO = 0.7
/** Vaivém menor que isto o olho não conta como clarão (a conta da epilepsia fotossensível usa 10%). */
const CONTA_COMO_CLARAO = 0.1

const novos = TIPOS_DE_RITMO.map(({ tipo }): RitmoDaLuz => ({ tipo })).filter(ehAnimacaoNova)

/** Uma batida de música por segundo, para a luz que a segue. */
const nivel = (t: number): number => Math.exp(-((t / 1000) % 1) * 5)

function curva(ritmo: RitmoDaLuz, parado = false): number[] {
  return Array.from({ length: QUADROS }, (_, i) => {
    const t = i * PASSO_MS
    return claroNoPonto(quadroDaAnimacao(ritmo, INICIO + t, 'luz-da-cripta', COR, parado, nivel(t)), ONDE, RUMO)
  })
}

/** Os instantes em que a luz clareia: sobe mais que `CONTA_COMO_CLARAO` depois de ter caído outro tanto. */
function claroes(claros: readonly number[]): number[] {
  const quando: number[] = []
  let vale = claros[0]
  let pico = claros[0]
  let subindo = false
  claros.forEach((claro, i) => {
    pico = Math.max(pico, claro)
    vale = Math.min(vale, claro)
    if (!subindo && claro - vale > CONTA_COMO_CLARAO) {
      quando.push(i * PASSO_MS)
      subindo = true
      pico = claro
    } else if (subindo && pico - claro > CONTA_COMO_CLARAO) {
      subindo = false
      vale = claro
    }
  })
  return quando
}

/** O máximo de claros em qualquer janela de um segundo. */
function maisClaroesNumSegundo(quando: readonly number[]): number {
  return quando.reduce((mais, inicio) => Math.max(mais, quando.filter((q) => q >= inicio && q < inicio + 1000).length), 0)
}

/** O quanto duas curvas andam juntas, de -1 a 1. */
function semelhanca(a: readonly number[], b: readonly number[]): number {
  const media = (x: readonly number[]): number => x.reduce((soma, v) => soma + v, 0) / x.length
  const [ma, mb] = [media(a), media(b)]
  const [va, vb] = [a, b].map((x, k) => Math.sqrt(x.reduce((soma, v) => soma + (v - [ma, mb][k]) ** 2, 0)))
  return a.reduce((soma, v, i) => soma + (v - ma) * (b[i] - mb), 0) / (va * vb)
}

describe('as animações novas da luz', () => {
  it('são 13, cada uma com a sua curva, dentro do brilho dela e sem passar do limite dos olhos', () => {
    expect(novos).toHaveLength(13)
    const curvas = novos.map((ritmo) => ({ tipo: ritmo.tipo, claros: curva(ritmo) }))
    for (const { tipo, claros } of curvas) {
      const menor = Math.min(...claros)
      const maior = Math.max(...claros)
      expect(maior, `${tipo}: nunca passa da luz cheia`).toBeLessThanOrEqual(1)
      expect(maior - menor, `${tipo}: muda de verdade`).toBeGreaterThan(CONTA_COMO_CLARAO)
    }
    for (const [i, a] of curvas.entries()) {
      for (const b of curvas.slice(i + 1)) expect(semelhanca(a.claros, b.claros), `${a.tipo} e ${b.tipo}`).toBeLessThan(0.9)
    }
    for (const ritmo of novos) {
      for (const { velocidade } of VELOCIDADES_DO_RITMO) {
        const inteiro = { ...ritmo, velocidade }
        const forcas = Array.from({ length: QUADROS }, (_, i) => quadroDaAnimacao(inteiro, INICIO + i * PASSO_MS, 'luz-da-cripta', COR, false, nivel(i * PASSO_MS)).forca)
        expect(Math.min(...forcas), `${ritmo.tipo} ${velocidade}: não desce do mínimo`).toBeGreaterThanOrEqual(minimoDoRitmo(inteiro) / 100)
        const quantos = maisClaroesNumSegundo(claroes(curva(inteiro)))
        expect(quantos, `${ritmo.tipo} ${velocidade}: claros por segundo`).toBeLessThanOrEqual(BATIDAS_POR_SEGUNDO_MAX)
      }
    }
  })

  it('com menos movimento ligado, ficam todas quietas: um brilho, um lugar e a cor da luz', () => {
    for (const ritmo of novos) {
      const quieta = quadroDaAnimacao(ritmo, INICIO, 'luz-da-cripta', COR, true, 0.2)
      for (const t of [90, 1300, 7777, 60_000]) expect(quadroDaAnimacao(ritmo, INICIO + t, 'luz-da-cripta', COR, true, 0.9), ritmo.tipo).toEqual(quieta)
      expect(quieta, ritmo.tipo).toMatchObject({ raio: 1, dx: 0, dy: 0, cor: null })
      expect(quieta.forca, `${ritmo.tipo}: acesa`).toBeGreaterThan(0.5)
    }
  })
})
