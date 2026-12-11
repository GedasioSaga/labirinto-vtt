import { afterEach, describe, expect, it, vi } from 'vitest'
import { Container, Graphics, Ticker } from 'pixi.js'
import { AWAY_TOKEN_ALPHA, createTokensRenderer, TOKEN_LABEL_FONT_SIZE, TOKEN_LIFT_SCALE, TURN_RING_LABEL, type TokensMotion } from './tokensRenderer'
import { TURN_RING_BEAT_EVERY_MS } from './constants'
import type { Token } from '../types/map'

vi.mock('@tauri-apps/api/core', () => ({
  convertFileSrc: (path: string) => `mocked://${path}`,
}))

/**
 * Caracterização (Fase 3, 11/12/2026): o anel da vez (a chegada quando a vez
 * troca e a batida enquanto ela fica), quadro a quadro, e as constantes
 * públicas do renderer, gravados no código de antes do corte do
 * `tokensRenderer.ts` em `fichas/`.
 */

const GRID = 50

afterEach(() => {
  vi.useRealTimers()
})

function ficha(id: string, x: number): Token {
  return { id, characterId: null, name: id, x, y: 100, size: 1, image: null }
}

function relogio() {
  const ticker = new Ticker()
  let agora = 1000
  const motion: TokensMotion = { ticker, reducedMotion: () => false, now: () => agora }
  return {
    motion,
    quadro(ms: number) {
      agora += ms
      ticker.update(agora)
    },
  }
}

function anelDaVez(container: Container, indice: number): Graphics | null {
  const wrapper = container.children[indice]
  if (!(wrapper instanceof Container)) throw new Error('sem wrapper')
  const anel = wrapper.children.find((c) => c.label === TURN_RING_LABEL)
  if (anel === undefined) return null
  if (!(anel instanceof Graphics)) throw new Error('o anel não é Graphics')
  return anel
}

const pose = (anel: Graphics | null): string => (anel === null ? 'sem anel' : `${anel.scale.x.toFixed(4)} ${anel.alpha.toFixed(4)}`)

describe('tokensRenderer: o anel da vez de antes do corte', () => {
  it('as constantes públicas não mudam', () => {
    expect([AWAY_TOKEN_ALPHA, TOKEN_LABEL_FONT_SIZE, TOKEN_LIFT_SCALE, TURN_RING_LABEL]).toEqual([0.55, 12, 1.06, 'vez'])
  })

  it('a vez chega de fora na troca, assenta e depois bate', () => {
    vi.useFakeTimers()
    const { motion, quadro } = relogio()
    const container = new Container()
    const renderer = createTokensRenderer(motion)
    const fichas = [ficha('a', 100), ficha('b', 200)]
    const desenhar = (vez: string | null) => renderer.draw(container, fichas, GRID, null, undefined, undefined, undefined, undefined, undefined, undefined, vez)
    const linhas: string[] = []
    desenhar('a')
    linhas.push(`primeira: a ${pose(anelDaVez(container, 0))} | b ${pose(anelDaVez(container, 1))}`)
    desenhar('b')
    linhas.push(`troca: a ${pose(anelDaVez(container, 0))} | b ${pose(anelDaVez(container, 1))}`)
    for (let i = 1; i <= 8; i += 1) {
      quadro(40)
      linhas.push(`chegada ${i}: b ${pose(anelDaVez(container, 1))}`)
    }
    vi.advanceTimersByTime(TURN_RING_BEAT_EVERY_MS)
    for (let i = 1; i <= 8; i += 1) {
      quadro(40)
      linhas.push(`batida ${i}: b ${pose(anelDaVez(container, 1))}`)
    }
    desenhar(null)
    linhas.push(`sem vez: a ${pose(anelDaVez(container, 0))} | b ${pose(anelDaVez(container, 1))}`)
    renderer.cancelarAnimacoes()
    expect(linhas).toMatchInlineSnapshot(`
      [
        "primeira: a 1.0000 1.0000 | b sem anel",
        "troca: a sem anel | b 1.2500 0.0000",
        "chegada 1: b 1.1118 0.5528",
        "chegada 2: b 1.0371 0.8516",
        "chegada 3: b 1.0064 0.9746",
        "chegada 4: b 1.0001 0.9998",
        "chegada 5: b 1.0000 1.0000",
        "chegada 6: b 1.0000 1.0000",
        "chegada 7: b 1.0000 1.0000",
        "chegada 8: b 1.0000 1.0000",
        "batida 1: b 1.0249 0.9064",
        "batida 2: b 1.0488 0.8170",
        "batida 3: b 1.0705 0.7355",
        "batida 4: b 1.0892 0.6656",
        "batida 5: b 1.1039 0.6103",
        "batida 6: b 1.1141 0.5720",
        "batida 7: b 1.1193 0.5525",
        "batida 8: b 1.1193 0.5525",
        "sem vez: a sem anel | b sem anel",
      ]
    `)
  })
})
