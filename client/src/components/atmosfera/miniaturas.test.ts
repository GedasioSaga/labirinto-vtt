/**
 * A PLACA DE VÍDEO CAI COM O CARTÃO DA ATMOSFERA ABERTO (31/12/2026): as doze miniaturas viravam um retângulo branco com uma carinha no canto. Placa de
 * mentira: `WEBGL_lose_context` derruba e devolve, como no navegador.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { numerosNaTela } from '../../regras/atmosfera/receitas'
import { criarMiniaturas } from './miniaturas'

interface PlacaDeMentira { readonly tela: HTMLCanvasElement; readonly desenhos: () => number; readonly cair: () => boolean; readonly voltar: () => void }

/** Todas as placas pedidas, na ordem. */
let placas: PlacaDeMentira[] = []
let copias = 0
let paraVista: ((visivel: boolean) => void) | null = null

function placaDeMentira(tela: HTMLCanvasElement): object {
  let caida = false
  let desenhos = 0
  const cair = (): boolean => {
    caida = true
    const evento = new Event('webglcontextlost', { cancelable: true })
    tela.dispatchEvent(evento)
    return evento.defaultPrevented
  }
  placas.push({ tela, desenhos: () => desenhos, cair, voltar: () => { caida = false; tela.dispatchEvent(new Event('webglcontextrestored')) } })
  const feitas: Record<string, unknown> = {
    isContextLost: () => caida,
    getExtension: (nome: string) => (nome === 'WEBGL_lose_context' ? { loseContext: cair } : null),
    getProgramParameter: () => true,
    drawArrays: () => { desenhos += 1 },
  }
  return new Proxy(feitas, { get: (alvo, nome) => alvo[String(nome)] ?? (/^[A-Z_0-9]+$/.test(String(nome)) ? 1 : () => ({})) })
}

const papel = (): object => new Proxy({}, {
  get: (_, nome) => (nome === 'drawImage' ? () => { copias += 1 } : nome === 'canvas' ? document.createElement('canvas') : () => ({ addColorStop: () => {} })),
  set: () => true,
})

beforeEach(() => {
  vi.useFakeTimers()
  placas = []
  copias = 0
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation(function (this: HTMLCanvasElement, tipo: string) {
    return (tipo === 'webgl2' ? placaDeMentira(this) : papel()) as never // o tipo de volta muda com o texto do pedido; aqui a tela é de mentira
  })
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 0, 80, 60))
  vi.stubGlobal('ResizeObserver', class { observe(): void {} disconnect(): void {} })
  vi.stubGlobal('IntersectionObserver', class {
    constructor(avisar: (entradas: { isIntersecting: boolean }[]) => void) { paraVista = (visivel) => avisar([{ isIntersecting: visivel }]) }
    observe(): void {}
    disconnect(): void {}
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function abrir() {
  const caixa = document.createElement('div')
  const figura = document.createElement('span')
  caixa.append(figura)
  const vivas = criarMiniaturas(caixa, () => false)
  vivas?.definir([{ figura, n: numerosNaTela({ pronta: 'tempestadeRoxa' }), vento: [0.2, 0.1] }])
  paraVista?.(true)
  return { caixa, figura, vivas }
}

describe('as miniaturas quando a placa de vídeo cai', () => {
  it('a tela da placa nunca está na página; caiu, a figura fica e o desenho recomeça na volta', () => {
    const { caixa, figura } = abrir()
    vi.advanceTimersByTime(200)
    const [placa] = placas
    expect(caixa.querySelectorAll('canvas')).toHaveLength(1)
    expect(caixa.contains(placa.tela)).toBe(false)
    expect(placa.desenhos()).toBeGreaterThan(0)
    expect(copias).toBeGreaterThan(0)

    expect(placa.cair()).toBe(true)
    const antes = placa.desenhos()
    vi.advanceTimersByTime(1000)
    expect(placa.desenhos()).toBe(antes)
    expect(figura.dataset.viva).toBeDefined()

    placa.voltar()
    vi.advanceTimersByTime(3000)
    expect(placa.desenhos()).toBeGreaterThan(antes)
    expect(placas).toHaveLength(1)
  })

  it('sem volta em 2 segundos, tenta uma placa nova, no máximo duas vezes; fora da vista, solta a placa e a figura continua', () => {
    const { figura, vivas } = abrir()
    for (const esperadas of [2, 3, 3]) {
      placas[placas.length - 1].cair()
      vi.advanceTimersByTime(2100)
      expect(placas).toHaveLength(esperadas)
    }
    expect(figura.dataset.viva).toBeDefined()

    paraVista?.(false)
    paraVista?.(true)
    vi.advanceTimersByTime(200)
    expect(placas).toHaveLength(4)
    paraVista?.(false)
    vi.advanceTimersByTime(10_000)
    const paradas = placas[3].desenhos()
    vi.advanceTimersByTime(1000)
    expect(placas[3].desenhos()).toBe(paradas)
    expect(figura.dataset.viva).toBeDefined()

    // O cartão reaberto já nasce com o desenho guardado, antes de haver placa.
    vivas?.destruir()
    const outra = document.createElement('span')
    const caixa = document.createElement('div')
    caixa.append(outra)
    criarMiniaturas(caixa, () => false)?.definir([{ figura: outra, n: numerosNaTela({ pronta: 'tempestadeRoxa' }), vento: [0.2, 0.1] }])
    expect(outra.dataset.viva).toBeDefined()
  })
})
