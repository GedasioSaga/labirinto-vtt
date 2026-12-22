import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { PIN_HEAD_OFFSET } from '../lib/pins'
import type { MapData, Pin, RegionPoint, Token } from '../types/map'
import { DEFAULT_PLAYER_SETTINGS } from './PlayerPanel'
import { PlayerView } from './PlayerView'

/**
 * O BOTÃO DIREITO E O DO MEIO no mapa da jogadora: o Pixi avisa `pointerdown`
 * para qualquer botão do mouse. Procurar um menu com o direito, ou apertar a
 * roda, não anda, não abre porta nem pino e não pega a ficha: só arrasta a
 * câmera, como no mapa do mestre.
 *
 * Mesmo molde de `PlayerView.doisPinos.test.tsx`: só o que o jsdom não tem é
 * trocado, e o mouse entra pelo palco do Pixi na ordem do EventBoundary.
 */

const tela = vi.hoisted(() => ({
  palcos: [] as Container[],
  largura: 800,
  altura: 600,
}))

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, tela.largura, tela.altura)
    readonly renderer = { resolution: 1, background: { alpha: 1 } }
    readonly ticker = {
      add: (): void => {},
      remove: (): void => {},
    }
    readonly canvas = document.createElement('canvas')
    constructor() {
      tela.palcos.push(this.stage)
    }
    async init(): Promise<void> {}
    resize(): void {}
    destroy(): void {
      this.canvas.remove()
    }
  }
  class TextSemMedida extends pixi.Text {
    protected override updateBounds(): void {
      this._bounds.set(0, 0, 40, 14)
    }
  }
  return { ...pixi, Application: ApplicationSemGpu, Text: TextSemMedida }
})

type Ponto = { x: number; y: number }
type Props = Parameters<typeof PlayerView>[0]

const GRADE = 40
const ANA: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 500, y: 500, size: 1, image: null, color: '#3cff00' }
/** Longe da Ana: o clique ali não cai na ficha. */
const CHAO: Ponto = { x: 300, y: 300 }
const BILHETE: Pin = { id: 'bilhete', x: 700, y: 300, kind: 'exclamacao', description: 'Bilhete', image: null }

function quadrado(largura: number, altura: number): RegionPoint[][] {
  return [
    [
      { x: 0, y: 0 },
      { x: largura, y: 0 },
      { x: largura, y: altura },
      { x: 0, y: altura },
    ],
  ]
}

/** Salão de 25 x 25 quadrados, com a Ana e os pinos pedidos. */
function salao(pins: Pin[]): MapData {
  return { ...createEmptyMap('m-salao', '', 25, 25, GRADE), tokens: [ANA], pins }
}

function props(pins: Pin[], extra: Partial<Props>): Props {
  return {
    map: salao(pins),
    vision: quadrado(1000, 1000),
    ownTokens: [ANA.id],
    settings: DEFAULT_PLAYER_SETTINGS,
    focusTokenId: null,
    focusSeq: 0,
    onMove: () => {},
    ...extra,
  }
}

function palco(): Container {
  const p = tela.palcos.at(-1)
  if (p === undefined) throw new Error('a PlayerView não criou o Application')
  return p
}

/** O `world` do jogador: o primeiro filho do palco. */
function mundo(): Container {
  const world = palco().children[0]
  if (!(world instanceof Container)) throw new Error('a PlayerView não montou o mundo no palco')
  return world
}

/** Onde um ponto do mundo aparece na tela agora. */
function naTela(p: Ponto): Ponto {
  const w = mundo()
  return { x: w.x + p.x * w.scale.x, y: w.y + p.y * w.scale.y }
}

function mouse(p: Ponto, botao: number): FederatedPointerEvent {
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = botao
  e.global.set(p.x, p.y)
  return e
}

/** A ficha da Ana: o objeto que escuta o toque dentro do mundo. */
function fichaDaAna(): Container {
  const achar = (c: Container): Container | null => {
    if (c.listenerCount('pointerdown') > 0) return c
    for (const filho of c.children) {
      const achado = achar(filho)
      if (achado !== null) return achado
    }
    return null
  }
  const ficha = achar(mundo())
  if (ficha === null) throw new Error('a ficha da Ana não escuta o toque')
  return ficha
}

/** Aperta em `de`, arrasta até `ate` (se for outro ponto) e solta, com o botão pedido; `alvo` recebe antes do palco. */
function gesto(botao: number, de: Ponto, ate: Ponto = de, alvo?: Container): void {
  act(() => {
    const e = mouse(de, botao)
    palco().emit('pointerdowncapture', e)
    alvo?.emit('pointerdown', e)
    if (!e.propagationStopped) palco().emit('pointerdown', e)
  })
  if (ate !== de) act(() => void palco().emit('globalpointermove', mouse(ate, -1)))
  act(() => void palco().emit('pointerup', mouse(ate, botao)))
}

describe('PlayerView: botão direito e do meio do mouse', () => {
  let raiz: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    // O jsdom não tem ResizeObserver, e a PlayerView acompanha o tamanho do contêiner com ele.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      },
    )
    tela.palcos.length = 0
    raiz = document.createElement('div')
    document.body.appendChild(raiz)
    root = createRoot(raiz)
  })

  afterEach(() => {
    act(() => root.unmount())
    raiz.remove()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** Espera o `setup` assíncrono chegar ao fim: o último passo dele avisa os limites do zoom. */
  async function monta(p: Props): Promise<void> {
    const limites = vi.fn()
    await act(async () => {
      root.render(<PlayerView {...p} onZoomLimitsChange={limites} />)
    })
    await vi.waitFor(() => expect(limites).toHaveBeenCalledWith({ canZoomIn: true, canZoomOut: true }))
  }

  it('no chão e no pino não fazem nada; o esquerdo anda e abre', async () => {
    const onFloorClick = vi.fn()
    const onPinOpen = vi.fn()
    await monta(props([BILHETE], { onFloorClick, onPinOpen }))
    const chao = naTela(CHAO)
    const pino = naTela({ x: BILHETE.x, y: BILHETE.y - PIN_HEAD_OFFSET })

    for (const botao of [1, 2]) {
      gesto(botao, chao)
      gesto(botao, pino)
    }
    expect(onFloorClick).not.toHaveBeenCalled()
    expect(onPinOpen).not.toHaveBeenCalled()

    gesto(0, chao)
    gesto(0, pino)
    expect(onFloorClick).toHaveBeenCalledTimes(1)
    expect(onPinOpen).toHaveBeenCalledWith('bilhete')
  })

  it('arrastar com o direito, até por cima da própria ficha, move a câmera e não a ficha', async () => {
    const onMove = vi.fn()
    await monta(props([], { onMove }))
    const antes = { x: mundo().x, y: mundo().y }
    const ana = naTela(ANA)

    gesto(2, ana, { x: ana.x + 60, y: ana.y + 30 }, fichaDaAna())
    expect(onMove).not.toHaveBeenCalled()
    expect({ x: mundo().x, y: mundo().y }).toEqual({ x: antes.x + 60, y: antes.y + 30 })

    const agora = naTela(ANA)
    gesto(0, agora, { x: agora.x + 60, y: agora.y + 30 }, fichaDaAna())
    expect(onMove).toHaveBeenCalledTimes(1)
  })
})
