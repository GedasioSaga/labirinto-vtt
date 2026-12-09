import { afterEach, describe, expect, it, vi } from 'vitest'
import { Ticker, UPDATE_PRIORITY, type Application } from 'pixi.js'
import { criarDesenhoSobPedido } from './desenhoSobPedido'

/**
 * Bug do dono na 0.6.32 ("do nada ficou assim"): um desenho que lança no meio deixava a metade
 * do quadro na tela. O erro saía do `Ticker.update`, e o `Ticker._tick` do Pixi não pedia o
 * próximo quadro: o relógio parava. Aqui o relógio de verdade, com o `requestAnimationFrame` à mão.
 */
function appFalso(render: () => void): { app: Application; ticker: Ticker } {
  const ticker = new Ticker()
  ticker.autoStart = false
  const runner = () => ({ add: vi.fn(), remove: vi.fn() })
  const app = {
    ticker,
    stage: { renderGroup: null },
    render,
    renderer: { runners: { postrender: runner(), resolutionChange: runner() }, on: vi.fn(), off: vi.fn(), view: { renderTarget: {} } },
  } as unknown as Application
  // O TickerPlugin põe o desenho de todo quadro assim; o desenho sob pedido o troca pelo dele.
  ticker.add(app.render, app, UPDATE_PRIORITY.LOW)
  return { app, ticker }
}

describe('desenho sob pedido: o quadro que lança no meio', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('o relógio continua pedindo quadros e o desenho seguinte acontece', () => {
    const pedidos: FrameRequestCallback[] = []
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      pedidos.push(cb)
      return pedidos.length
    })
    vi.stubGlobal('cancelAnimationFrame', () => {})
    let vez = 0
    const { app, ticker } = appFalso(() => {
      vez += 1
      if (vez === 1) throw new TypeError("Cannot read properties of null (reading 'addressModeU')")
    })
    const falhas: unknown[] = []
    const desenho = criarDesenhoSobPedido(app, 500, (erro) => falhas.push(erro))
    ticker.start()
    // Quadro 1: o desenho lança. O tique não pode lançar e tem de pedir o próximo quadro.
    const primeiro = pedidos.shift()
    expect(primeiro).toBeDefined()
    expect(() => primeiro?.(performance.now() + 16)).not.toThrow()
    expect(pedidos).toHaveLength(1)
    expect(falhas).toHaveLength(1)
    // Quadro 2: quem consertou pede o quadro, e ele sai inteiro.
    desenho.pedir()
    pedidos.shift()?.(performance.now() + 32)
    expect(vez).toBe(2)
    expect(desenho.medidas).toMatchObject({ desenhados: 2, falhas: 1 })
    ticker.destroy()
  })
})
