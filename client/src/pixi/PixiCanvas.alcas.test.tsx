import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { Drawing, MapData, Region, Token, Wall } from '../types/map'
import { lightRadiusHandlePosition } from './drawEditHandles'
import { PixiCanvas } from './PixiCanvas'

/**
 * AS ALÇAS DA SELEÇÃO ÚNICA no pointerdown do Selecionar, com o PixiCanvas
 * montado (Fase 3 da arrumação, pedaço 2): canto do retângulo, raio do círculo,
 * ponto e meio da curva, ponta da linha, ponta da parede solta e canto da
 * ficha. A luz fica de fora: o halo dela pede canvas 2d, que o jsdom não tem.
 * Cada linha da tabela é aperto na alça → arrasto → soltar, e o resultado no
 * mapa foi gravado contra o código de antes de o ramo sair do `useEffect`
 * gigante.
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.camadaTravada.test.tsx`.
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
const CIRCULO: Drawing = { id: 'circulo', kind: 'circle', cx: 800, cy: 300, radius: 100, color: '#ffffff', width: 2, filled: false, fillAlpha: 0 }
const CURVA: Drawing = {
  id: 'curva',
  kind: 'curve',
  points: [
    { x: 100, y: 600 },
    { x: 300, y: 600 },
    { x: 500, y: 600 },
  ],
  color: '#ffffff',
  width: 2,
}
const LINHA: Drawing = { id: 'linha', kind: 'line', x1: 600, y1: 600, x2: 900, y2: 600, color: '#ffffff', width: 2 }
const PAREDE: Wall = { id: 'parede', x1: 1200, y1: 200, x2: 1500, y2: 200, blocksLight: true, blocksMove: true, door: null }
const FICHA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 480, y: 1000, size: 1, image: null }

function quadrado(id: string, minX: number, minY: number, maxX: number, maxY: number): Region {
  return {
    id,
    points: [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ],
    tag: '',
    fillColor: '#a8776a',
    fillPattern: 'solid',
    data: {},
  }
}
/** Sala retangular: só os 4 cantos esticam. */
const SALA: Region = { ...quadrado('sala', 1700, 700, 1956, 956), room: { shape: 'rect', name: 'Sala' } }
/** Região livre: vértice e meio de lado. */
const REGIAO: Region = quadrado('regiao', 1300, 700, 1600, 1000)

function mapaBase(): MapData {
  return {
    ...createEmptyMap('m_canvas_alcas', 'Alças', 40, 20, GRADE),
    drawings: [RETANGULO, CIRCULO, CURVA, LINHA],
    walls: [PAREDE],
    tokens: [FICHA],
    regions: [SALA, REGIAO],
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

type Escolhido = { kind: 'drawing' | 'wall' | 'token' | 'region'; id: string }

async function abreComEscolhido(escolhido: Escolhido): Promise<void> {
  useMapStore.setState({
    map: mapaBase(),
    selection: [escolhido],
    selectedPinId: null,
    past: [],
    future: [],
    activeTool: 'select',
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

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }): void {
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

/** Aperta em `de`, anda em dois passos até `para` e solta lá. */
function arrasta(de: { x: number; y: number }, para: { x: number; y: number }): void {
  ponteiro('pointerdown', de)
  ponteiro('pointermove', { x: (de.x + para.x) / 2, y: (de.y + para.y) / 2 })
  ponteiro('pointermove', para)
  ponteiro('pointerup', para)
}

function desenho(id: string): Drawing | undefined {
  return useMapStore.getState().map.drawings.find((d) => d.id === id)
}

describe('alças da seleção única (caracterização antes de sair do pointerdown)', () => {
  it('canto do retângulo muda o tamanho', async () => {
    await abreComEscolhido({ kind: 'drawing', id: RETANGULO.id })
    arrasta({ x: 456, y: 328 }, { x: 520, y: 392 })
    expect(desenho(RETANGULO.id)).toMatchInlineSnapshot(`
      {
        "color": "#ffffff",
        "fillAlpha": 0,
        "filled": false,
        "h": 191.99999999999994,
        "id": "retangulo",
        "kind": "rect",
        "w": 320,
        "width": 2,
        "x": 200,
        "y": 200,
      }
    `)
    expect(useMapStore.getState().past).toHaveLength(1)
  })

  it('alça de raio do círculo muda o raio', async () => {
    await abreComEscolhido({ kind: 'drawing', id: CIRCULO.id })
    const alca = lightRadiusHandlePosition({ x: 800, y: 300, radius: 100 })
    arrasta(alca, { x: alca.x + 60, y: alca.y })
    expect(desenho(CIRCULO.id)).toMatchInlineSnapshot(`
      {
        "color": "#ffffff",
        "cx": 800,
        "cy": 300,
        "fillAlpha": 0,
        "filled": false,
        "id": "circulo",
        "kind": "circle",
        "radius": 160,
        "width": 2,
      }
    `)
  })

  it('ponto da curva anda; o meio de um trecho cria ponto novo e já o arrasta', async () => {
    await abreComEscolhido({ kind: 'drawing', id: CURVA.id })
    arrasta({ x: 300, y: 600 }, { x: 300, y: 700 })
    arrasta({ x: 200, y: 650 }, { x: 200, y: 560 })
    expect(desenho(CURVA.id)).toMatchInlineSnapshot(`
      {
        "color": "#ffffff",
        "id": "curva",
        "kind": "curve",
        "points": [
          {
            "x": 100,
            "y": 600,
          },
          {
            "x": 200,
            "y": 560,
          },
          {
            "x": 300,
            "y": 700,
          },
          {
            "x": 500,
            "y": 600,
          },
        ],
        "width": 2,
      }
    `)
    expect(useMapStore.getState().past).toHaveLength(2)
  })

  it('ponta da linha anda', async () => {
    await abreComEscolhido({ kind: 'drawing', id: LINHA.id })
    arrasta({ x: 900, y: 600 }, { x: 900, y: 700 })
    expect(desenho(LINHA.id)).toMatchInlineSnapshot(`
      {
        "color": "#ffffff",
        "id": "linha",
        "kind": "line",
        "width": 2,
        "x1": 600,
        "x2": 900,
        "y1": 600,
        "y2": 700,
      }
    `)
  })

  it('ponta da parede solta anda', async () => {
    await abreComEscolhido({ kind: 'wall', id: PAREDE.id })
    arrasta({ x: 1500, y: 200 }, { x: 1500, y: 328 })
    expect(useMapStore.getState().map.walls[0]).toMatchInlineSnapshot(`
      {
        "blocksLight": true,
        "blocksMove": true,
        "door": null,
        "id": "parede",
        "x1": 1200,
        "x2": 1500,
        "y1": 200,
        "y2": 328,
      }
    `)
  })

  it('canto da ficha muda o tamanho', async () => {
    await abreComEscolhido({ kind: 'token', id: FICHA.id })
    arrasta({ x: 512, y: 1032 }, { x: 576, y: 1096 })
    expect(useMapStore.getState().map.tokens[0]).toMatchInlineSnapshot(`
      {
        "characterId": null,
        "id": "ana",
        "image": null,
        "name": "Ana",
        "size": 3,
        "x": 480,
        "y": 1000,
      }
    `)
  })

  it('canto da sala retangular estica a sala', async () => {
    await abreComEscolhido({ kind: 'region', id: SALA.id })
    arrasta({ x: 1956, y: 956 }, { x: 2020, y: 1020 })
    expect(useMapStore.getState().map.regions[0]?.points).toMatchInlineSnapshot(`
      [
        {
          "x": 1700,
          "y": 700,
        },
        {
          "x": 2020.0000000000005,
          "y": 700,
        },
        {
          "x": 2020.0000000000005,
          "y": 1019.9999999999999,
        },
        {
          "x": 1700,
          "y": 1019.9999999999999,
        },
      ]
    `)
  })

  it('vértice da região livre anda; o meio de um lado cria vértice novo e já o arrasta', async () => {
    await abreComEscolhido({ kind: 'region', id: REGIAO.id })
    arrasta({ x: 1300, y: 700 }, { x: 1252, y: 652 })
    arrasta({ x: 1600, y: 850 }, { x: 1660, y: 850 })
    expect(useMapStore.getState().map.regions[1]?.points).toMatchInlineSnapshot(`
      [
        {
          "x": 1252,
          "y": 652,
        },
        {
          "x": 1600,
          "y": 700,
        },
        {
          "x": 1660,
          "y": 850,
        },
        {
          "x": 1600,
          "y": 1000,
        },
        {
          "x": 1300,
          "y": 1000,
        },
      ]
    `)
    expect(useMapStore.getState().past).toHaveLength(2)
  })
})
