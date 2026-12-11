import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { Drawing, MapData, Wall } from '../types/map'
import type { DrawingTool } from '../types/tools'
import { PixiCanvas } from './PixiCanvas'

/**
 * SOLTAR FORA DO CANVAS (`pointerupoutside`), com o PixiCanvas montado (Fase 3
 * da arrumação): o gesto em curso fecha num Ctrl+Z só e o rascunho em curso
 * some. Os números foram gravados contra o código de antes de o ouvinte sair
 * do `useEffect` gigante.
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.alcas.test.tsx`.
 */

const tela = vi.hoisted(() => {
  const palcos: Container[] = []
  return { palcos, largura: 1200, altura: 800 }
})

vi.mock('./aberturaDoEditor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./aberturaDoEditor')>()),
  esperarAGpuSossegar: async (): Promise<void> => {},
}))

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, tela.largura, tela.altura)
    readonly renderer = Object.assign(new pixi.EventEmitter(), { resolution: 1 })
    readonly ticker = { add: () => {}, remove: () => {} }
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

const GRADE = 64

const RETANGULO: Drawing = { id: 'retangulo', kind: 'rect', x: 200, y: 200, w: 256, h: 128, color: '#ffffff', width: 2, filled: false, fillAlpha: 0 }
const PAREDE: Wall = { id: 'parede', x1: 1200, y1: 200, x2: 1500, y2: 200, blocksLight: true, blocksMove: true, door: null }

function mapaBase(): MapData {
  return {
    ...createEmptyMap('m_canvas_soltar_fora', 'Soltar fora', 40, 20, GRADE),
    drawings: [RETANGULO],
    walls: [PAREDE],
  }
}

let raiz: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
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

async function abre(ferramenta: DrawingTool, selecao: { kind: 'drawing'; id: string }[]): Promise<void> {
  useMapStore.setState({
    map: mapaBase(),
    selection: selecao,
    selectedPinId: null,
    past: [],
    future: [],
    activeTool: ferramenta,
    snapTargets: { token: false, wall: false, prop: false },
    camera: { x: 0, y: 0, scale: 1 },
  })
  useToastStore.setState({ toasts: [] })
  const exportador = vi.fn()
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
}

function palco(): Container {
  const p = tela.palcos.at(-1)
  if (p === undefined) throw new Error('o PixiCanvas não criou o Application')
  return p
}

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup' | 'pointerupoutside', mundo: { x: number; y: number }): void {
  const camera = useMapStore.getState().camera
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = 0
  e.global.set(camera.x + mundo.x * camera.scale, camera.y + mundo.y * camera.scale)
  act(() => {
    palco().emit(tipo, e)
  })
}

function retangulo(): Drawing | undefined {
  return useMapStore.getState().map.drawings.find((d) => d.id === RETANGULO.id)
}

describe('soltar fora do canvas (caracterização antes de o pointerupoutside sair)', () => {
  it('a alça do retângulo solta fora fecha um Ctrl+Z e o mouse seguinte não estica mais', async () => {
    await abre('select', [{ kind: 'drawing', id: RETANGULO.id }])
    ponteiro('pointerdown', { x: 456, y: 328 })
    ponteiro('pointermove', { x: 488, y: 360 })
    ponteiro('pointermove', { x: 520, y: 392 })
    ponteiro('pointerupoutside', { x: 520, y: 392 })
    const depois = retangulo()
    expect(depois).toMatchObject({ x: 200, y: 200, w: 320 })
    expect(useMapStore.getState().past).toHaveLength(1)
    ponteiro('pointermove', { x: 700, y: 600 })
    expect(retangulo()).toEqual(depois)
    useMapStore.getState().undo()
    expect(retangulo()).toEqual(RETANGULO)
  })

  it('o rascunho de parede solto fora some, e o próximo traço começa do zero', async () => {
    await abre('wall', [])
    ponteiro('pointerdown', { x: 100, y: 100 })
    ponteiro('pointermove', { x: 300, y: 100 })
    ponteiro('pointerupoutside', { x: 300, y: 100 })
    expect(useMapStore.getState().map.walls).toEqual([PAREDE])
    expect(useMapStore.getState().past).toHaveLength(0)
    ponteiro('pointerdown', { x: 500, y: 500 })
    ponteiro('pointermove', { x: 700, y: 500 })
    ponteiro('pointerup', { x: 700, y: 500 })
    expect(useMapStore.getState().map.walls.map((w) => [w.x1, w.y1, w.x2, w.y2])).toMatchInlineSnapshot(`
      [
        [
          1200,
          200,
          1500,
          200,
        ],
        [
          500,
          499.9999999999999,
          700,
          499.9999999999999,
        ],
      ]
    `)
  })
})
