import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { Prop } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * O QUE ESTÁ EM CIMA DO MÓVEL (22/12/2026, item 15) no gesto do mestre: arrastar a mesa leva a vela, apagar a mesa apaga a
 * vela, e a seleção mostrada segue sendo só a mesa. A regra (`regras/interior/oQueEstaEmCima.ts`) é da frente D e aqui é de
 * mentira: a prova é a fiação. O palco sem GPU é o de `PixiCanvas.guias.test.tsx`.
 */
vi.mock('../regras/interior/oQueEstaEmCima', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../regras/interior/oQueEstaEmCima')>()),
  comOsDeCima: (_map: unknown, ids: readonly string[]) => (ids.includes('mesa') ? [...ids, 'vela'] : ids),
}))

const tela = vi.hoisted(() => {
  const apps: { stage: Container }[] = []
  return { apps }
})

vi.mock('./aberturaDoEditor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./aberturaDoEditor')>()),
  esperarAGpuSossegar: async (): Promise<void> => {},
}))

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, 1200, 800)
    readonly renderer = Object.assign(new pixi.EventEmitter(), { resolution: 1 })
    readonly ticker = new pixi.Ticker()
    readonly canvas = document.createElement('canvas')
    constructor() {
      tela.apps.push({ stage: this.stage })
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

const CAMERA = { x: 0, y: 0, scale: 1 }
const objeto = (id: string, x: number, y: number, lado: number): Prop => ({ id, src: '', x, y, width: lado, height: lado, linkedMapPath: null, mobilia: 'caixa' })
const exportador = vi.fn()
let raiz: HTMLDivElement
let root: Root

beforeEach(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  )
  tela.apps.length = 0
  exportador.mockClear()
  useMapStore.setState({
    map: { ...createEmptyMap('m_em_cima', 'Em cima', 40, 20, 64), props: [objeto('mesa', 300, 300, 160), objeto('vela', 340, 340, 20), objeto('banco', 600, 300, 60)] },
    selection: [],
    past: [],
    future: [],
    activeTool: 'select',
    snapTargets: { token: false, wall: false, prop: false },
    camera: CAMERA,
  })
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
  act(() => root.render(<PixiCanvas onImageExporterChange={exportador} cameraRequest={{ camera: CAMERA }} />))
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
  vi.unstubAllGlobals()
})

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', x: number, y: number): void {
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = 0
  e.buttons = tipo === 'pointerup' ? 0 : 1
  // O Ctrl solta as guias: a mesa anda o que o ponteiro andou.
  e.ctrlKey = tipo !== 'pointerdown'
  e.global.set(x, y)
  act(() => {
    tela.apps.at(-1)?.stage.emit(tipo, e)
  })
}

const onde = () => Object.fromEntries(useMapStore.getState().map.props.map((p) => [p.id, [p.x, p.y]]))

it('arrastar a mesa leva a vela o mesmo tanto, num Ctrl+Z só, e a seleção segue sendo só a mesa', () => {
  ponteiro('pointerdown', 250, 250)
  ponteiro('pointermove', 290, 275)
  ponteiro('pointermove', 330, 300)
  ponteiro('pointerup', 330, 300)
  expect(onde()).toEqual({ mesa: [380, 350], vela: [420, 390], banco: [600, 300] })
  expect(useMapStore.getState().selection.map((item) => item.id)).toEqual(['mesa'])
  act(() => useMapStore.getState().undo())
  expect(onde()).toEqual({ mesa: [300, 300], vela: [340, 340], banco: [600, 300] })
})

it('apagar a mesa apaga a vela junto, num Ctrl+Z só', () => {
  act(() => {
    useMapStore.setState({ selection: [{ kind: 'prop', id: 'mesa' }] })
    useMapStore.getState().removeSelected()
  })
  expect(Object.keys(onde())).toEqual(['banco'])
  act(() => useMapStore.getState().undo())
  expect(Object.keys(onde())).toEqual(['mesa', 'vela', 'banco'])
})
