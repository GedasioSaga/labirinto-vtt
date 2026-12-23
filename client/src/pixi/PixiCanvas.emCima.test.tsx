import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { ROOM_ROTATE_HANDLE } from '../lib/roomRotation'
import { useMapStore } from '../stores/mapStore'
import type { Prop } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * O QUE ESTÁ EM CIMA DO MÓVEL (22/12/2026, item 15) nos gestos do mestre: arrastar (sozinha ou com o banco), empurrar com as
 * setas, girar, mudar o tamanho, alinhar, copiar, trocar de camada e apagar a mesa leva a vela dela, nunca o prato da mesa
 * ao lado, e a seleção mostrada segue sendo só a mesa.
 * A regra é `regras/interior/oQueEstaEmCima.ts`. O palco sem GPU é o de `PixiCanvas.guias.test.tsx`.
 */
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
const objeto = (id: string, x: number, y: number, lado: number, resto: Partial<Prop> = {}): Prop => ({ id, src: '', x, y, width: lado, height: lado, linkedMapPath: null, mobilia: 'caixa', ...resto })
const NO_LUGAR = { mesa: [300, 300], vela: [340, 340], banco: [600, 300], outra: [300, 460], prato: [300, 405] }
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
    map: { ...createEmptyMap('m_em_cima', 'Em cima', 40, 20, 64), props: [
        objeto('mesa', 300, 300, 160), objeto('vela', 340, 340, 20, { emCima: true }), objeto('banco', 600, 300, 60),
        objeto('outra', 300, 460, 120), objeto('prato', 300, 405, 20, { emCima: true }),
      ] },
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

/** Um Ctrl+Z só desfaz o gesto inteiro. */
const desfazerTudo = (): void => {
  expect(useMapStore.getState().past).toHaveLength(1)
  act(() => useMapStore.getState().undo())
  expect(onde()).toEqual(NO_LUGAR)
}
const escolher = (...ids: string[]): void => act(() => useMapStore.setState({ selection: ids.map((id) => ({ kind: 'prop' as const, id })) }))

it('arrastar a mesa leva a vela o mesmo tanto, num Ctrl+Z só, e a seleção segue sendo só a mesa', () => {
  ponteiro('pointerdown', 250, 250)
  ponteiro('pointermove', 290, 275)
  ponteiro('pointermove', 330, 300)
  ponteiro('pointerup', 330, 300)
  expect(onde()).toEqual({ ...NO_LUGAR, mesa: [380, 350], vela: [420, 390] })
  expect(useMapStore.getState().selection.map((item) => item.id)).toEqual(['mesa'])
  desfazerTudo()

  // Com o banco também escolhido: a mesa passa por cima do prato da outra e não o leva.
  escolher('mesa', 'banco')
  ponteiro('pointerdown', 450, 300)
  ponteiro('pointermove', 490, 325)
  ponteiro('pointermove', 530, 350)
  ponteiro('pointerup', 530, 350)
  expect(onde()).toEqual({ ...NO_LUGAR, mesa: [380, 350], vela: [420, 390], banco: [680, 350] })
  expect(useMapStore.getState().selection.map((item) => item.id)).toEqual(['mesa', 'banco'])
  desfazerTudo()

  // As setas.
  escolher('mesa')
  act(() => useMapStore.getState().moveSelectionBy(64, 0))
  expect(onde()).toEqual({ ...NO_LUGAR, mesa: [364, 300], vela: [404, 340] })
  desfazerTudo()
})

it('girar, mudar o tamanho, alinhar, copiar, trocar de camada e apagar a mesa levam a vela dela. Um Ctrl+Z cada', () => {
  const naAlca = (graus: number): [number, number] => {
    const raio = 80 + ROOM_ROTATE_HANDLE.offsetPx
    const a = (graus * Math.PI) / 180
    return [300 + raio * Math.sin(a), 300 - raio * Math.cos(a)]
  }
  const girada = { ...NO_LUGAR, vela: [260, 340] }
  const inteiros = () => Object.fromEntries(Object.entries(onde()).map(([id, xy]) => [id, xy.map(Math.round)]))
  escolher('mesa')
  ponteiro('pointerdown', ...naAlca(0))
  // No meio do giro a quina da mesa passa por cima do prato da outra.
  for (const graus of [45, 90]) ponteiro('pointermove', ...naAlca(graus))
  ponteiro('pointerup', ...naAlca(90))
  expect(inteiros()).toEqual(girada)
  expect(useMapStore.getState().map.props.map((p) => p.rotation ?? 0)).toEqual([90, 90, 0, 0, 0])
  desfazerTudo()

  act(() => useMapStore.getState().updateProp('mesa', { rotation: 90 }))
  expect(inteiros()).toEqual(girada)
  desfazerTudo()

  // Encolhida pela alça do canto, um quarto menor: a vela fica no mesmo lugar do tampo.
  escolher('mesa')
  ponteiro('pointerdown', 380, 380)
  for (const xy of [360, 340]) ponteiro('pointermove', xy, xy)
  ponteiro('pointerup', 340, 340)
  expect(onde()).toEqual({ ...NO_LUGAR, mesa: [280, 280], vela: [310, 310] })
  desfazerTudo()

  escolher('mesa', 'banco')
  act(() => useMapStore.getState().alignSelection('right'))
  expect(onde()).toEqual({ ...NO_LUGAR, mesa: [550, 300], vela: [590, 340] })
  desfazerTudo()

  // A cópia nasce com a cópia da vela, e a seleção nova é só a mesa.
  escolher('mesa')
  act(() => useMapStore.getState().duplicateSelected())
  expect(useMapStore.getState().map.props.slice(5).map((p) => [p.x, p.y])).toEqual([[364, 364], [404, 404]])
  expect(useMapStore.getState().selection.map((item) => item.id)).toEqual([useMapStore.getState().map.props[5].id])
  desfazerTudo()

  // Recortar e colar traz a vela de volta (o apagar já a levava).
  escolher('mesa')
  act(() => {
    useMapStore.getState().cutSelected()
    useMapStore.getState().pasteClipboardAt({ x: 300, y: 300 })
  })
  expect(useMapStore.getState().map.props.slice(3).map((p) => [p.x, p.y])).toEqual([[300, 300], [340, 340]])
  act(() => useMapStore.getState().undo())
  desfazerTudo()

  // Para a Decoração, a vela vai junto; a mesa travada não vai, e a vela fica com ela.
  const naDecoracao = () => useMapStore.getState().map.props.flatMap((p) => (p.layer === 'decoracao' ? [p.id] : []))
  act(() => useMapStore.getState().moverParaCamada([{ tipo: 'objeto', id: 'mesa' }], 'decoracao'))
  expect(naDecoracao()).toEqual(['mesa', 'vela'])
  desfazerTudo()
  const travar = (locked: boolean): void => act(() => useMapStore.setState((s) => ({ map: { ...s.map, props: s.map.props.map((p) => (p.id === 'mesa' ? { ...p, locked } : p)) } })))
  travar(true)
  act(() => useMapStore.getState().moverParaCamada([{ tipo: 'objeto', id: 'mesa' }], 'decoracao'))
  expect(naDecoracao()).toEqual([])
  travar(false)

  escolher('mesa')
  act(() => useMapStore.getState().removeSelected())
  expect(Object.keys(onde())).toEqual(['banco', 'outra', 'prato'])
  desfazerTudo()
})
