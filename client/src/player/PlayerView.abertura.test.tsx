/**
 * ABRIR SEM TRAVAR (bug 101, 22/12/2026): o Pixi iniciava com a placa ainda pintando a tela nova da mesa, e a primeira
 * pergunta dele ao WebGL (o contexto de teste, `getMaxFragmentPrecision`) parava a página 200 a 245 ms, na mesma tarefa
 * da montagem da cena. Agora ele espera os quadros voltarem ao ritmo (`vista/aberturaDaVista.ts`).
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { RegionPoint } from '../types/map'
import { DEFAULT_PLAYER_SETTINGS } from './PlayerPanel'
import { PlayerView } from './PlayerView'

const pixiDeMentira = vi.hoisted(() => ({ inicios: 0 }))
vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, 800, 600)
    readonly renderer = { resolution: 1, background: { alpha: 1 } }
    readonly ticker = { add: () => undefined, remove: () => undefined }
    readonly canvas = document.createElement('canvas')
    async init(): Promise<void> {
      pixiDeMentira.inicios += 1
    }
    resize(): void {}
    destroy(): void {
      this.canvas.remove()
    }
  }
  return { ...pixi, Application: ApplicationSemGpu }
})

const VISAO: RegionPoint[][] = [[{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 400 }, { x: 0, y: 400 }]]
const MAPA = createEmptyMap('m-sala', '', 10, 10, 40)
const SEM_FICHAS: string[] = []

describe('PlayerView: abrir o mapa sem travar', () => {
  let raiz: HTMLDivElement
  let root: Root
  let pedidos: FrameRequestCallback[] = []

  /** Um quadro da tela, no instante `t`. */
  async function quadro(t: number): Promise<void> {
    await act(async () => {
      const agora = pedidos
      pedidos = []
      for (const pedido of agora) pedido(t)
    })
  }

  beforeEach(() => {
    pixiDeMentira.inicios = 0
    pedidos = []
    vi.stubGlobal('WebGL2RenderingContext', class {})
    vi.stubGlobal('requestAnimationFrame', (pedido: FrameRequestCallback) => pedidos.push(pedido))
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      },
    )
    raiz = document.createElement('div')
    document.body.appendChild(raiz)
    root = createRoot(raiz)
  })

  afterEach(() => {
    act(() => root.unmount())
    raiz.remove()
    vi.unstubAllGlobals()
  })

  it('com a placa ocupada (um quadro a cada 300 ms) o Pixi não inicia; três quadros no ritmo depois, inicia e o mapa aparece', async () => {
    await act(async () => {
      root.render(<PlayerView map={MAPA} vision={VISAO} ownTokens={SEM_FICHAS} settings={DEFAULT_PLAYER_SETTINGS} focusTokenId={null} focusSeq={0} onMove={() => {}} />)
    })
    for (const t of [0, 300, 600]) await quadro(t)
    expect(pixiDeMentira.inicios).toBe(0)
    for (const t of [616, 633, 650]) await quadro(t)
    await vi.waitFor(() => expect(raiz.querySelectorAll('canvas')).toHaveLength(1))
    expect(pixiDeMentira.inicios).toBe(1)
  })
})
