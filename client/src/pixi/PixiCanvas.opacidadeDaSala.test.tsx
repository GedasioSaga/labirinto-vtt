import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { useMapStore } from '../stores/mapStore'
import type { CamadaId, FloorPiece, MapData, Region, Wall } from '../types/map'
import { buildFloorMask } from './floorMask'
import { PixiCanvas } from './PixiCanvas'

/**
 * SALA E CHÃO A 0% SOMEM COM A GRADE (13/12/2026). A grade é faixa fixa: o
 * alfa da pilha não a alcança, e o traço forte dela é recortado pela silhueta
 * do piso (`redrawGridMask`). A silhueta só perguntava pelo olho, então a sala
 * a 0% sumia e deixava a grade forte no lugar dela. Aqui o slider do painel
 * (`definirOpacidadeDaCamada`) mexe na store com o PixiCanvas montado, e o que
 * se lê é o que entrou na silhueta (`buildFloorMask`, espiado, com o corpo real).
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.teclado.test.tsx`.
 */

vi.mock('./floorMask', async (importOriginal) => {
  const real = await importOriginal<typeof import('./floorMask')>()
  return { ...real, buildFloorMask: vi.fn(real.buildFloorMask) }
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
    readonly ticker = { add: () => {}, remove: () => {} }
    readonly canvas = document.createElement('canvas')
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

const SALA: Region = {
  id: 'sala',
  points: [
    { x: 128, y: 128 },
    { x: 512, y: 128 },
    { x: 512, y: 448 },
    { x: 128, y: 448 },
  ],
  tag: '',
  fillColor: '#a8776a',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Sala' },
}

/** Região só é piso com parede apontando para ela (`floorRegions`). */
const PAREDES: Wall[] = SALA.points.map((p, i) => {
  const q = SALA.points[(i + 1) % SALA.points.length]
  return { id: `p${i}`, x1: p.x, y1: p.y, x2: q.x, y2: q.y, blocksLight: true, blocksMove: true, door: null, regionId: SALA.id, regionEdgeIndex: i }
})

const CHAO: FloorPiece = { id: 'f1', shape: { kind: 'rect', cx: 800, cy: 320, w: 192, h: 128 }, op: 'add', modifiers: {} }

function mapa(opacidadeDasCamadas: MapData['opacidadeDasCamadas']): MapData {
  return {
    ...createEmptyMap('m_opacidade', 'Opacidade', 20, 12, GRADE),
    regions: [SALA],
    walls: PAREDES,
    floor: [CHAO],
    versaoDasCamadas: 2,
    opacidadeDasCamadas,
  }
}

const silhueta = vi.mocked(buildFloorMask)

let raiz: HTMLDivElement
let root: Root

async function monta(opacidades: MapData['opacidadeDasCamadas']): Promise<void> {
  useMapStore.setState({ map: mapa(opacidades), selection: [], past: [], future: [], activeTool: 'select', camera: { x: 0, y: 0, scale: 1 } })
  const exportador = vi.fn()
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
}

function arrastarOpacidade(camada: CamadaId, valor: number): void {
  act(() => useMapStore.getState().definirOpacidadeDaCamada(camada, valor))
}

/** O que entrou na última silhueta: as salas pelo id, as peças de chão pela conta de polígonos, e se sobrou piso. */
function ultimaSilhueta(): { salas: string[]; chao: number; temPiso: boolean } {
  const chamada = silhueta.mock.lastCall
  const resultado = silhueta.mock.results.at(-1)
  if (chamada === undefined || resultado === undefined) throw new Error('a silhueta do piso nunca foi montada')
  const [, regioes, , poligonos] = chamada
  return { salas: regioes.map((r) => r.id), chao: poligonos.length, temPiso: resultado.value === true }
}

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
  silhueta.mockClear()
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
  vi.unstubAllGlobals()
})

describe('opacidade de Salas e de Chão e a silhueta da grade', () => {
  it('Salas a 0% saem da silhueta da grade na hora, e voltam a 1%', async () => {
    await monta({ salas: 0.5 })
    expect(ultimaSilhueta()).toEqual({ salas: ['sala'], chao: 1, temPiso: true })
    arrastarOpacidade('salas', 0)
    expect(ultimaSilhueta()).toEqual({ salas: [], chao: 1, temPiso: true })
    arrastarOpacidade('salas', 0.01)
    expect(ultimaSilhueta()).toEqual({ salas: ['sala'], chao: 1, temPiso: true })
  })

  it('Chão a 0% sai da silhueta, com as salas no lugar; os dois a 0% não deixam piso nenhum', async () => {
    await monta({ chao: 0.5 })
    arrastarOpacidade('chao', 0)
    expect(ultimaSilhueta()).toEqual({ salas: ['sala'], chao: 0, temPiso: true })
    arrastarOpacidade('salas', 0)
    expect(ultimaSilhueta()).toEqual({ salas: [], chao: 0, temPiso: false })
  })

  it('mapa que abre com Salas a 0% já nasce sem a sala na silhueta', async () => {
    await monta({ salas: 0 })
    expect(ultimaSilhueta().salas).toEqual([])
  })

  it('arrastar de 70% a 40% não refaz a silhueta nenhuma vez', async () => {
    await monta({ salas: 0.7, chao: 0.7 })
    silhueta.mockClear()
    for (let centesimos = 69; centesimos >= 40; centesimos -= 1) {
      arrastarOpacidade('salas', centesimos / 100)
      arrastarOpacidade('chao', centesimos / 100)
    }
    expect(silhueta).not.toHaveBeenCalled()
  })
})
