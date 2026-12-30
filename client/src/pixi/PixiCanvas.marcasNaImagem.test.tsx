import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { FillGradient, Matrix, Texture, type Container } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import type { ImageExportOptions, MapImageExporter } from '../lib/mapImageExport'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * AS MARCAS DO EDITOR NA "EXPORTAR IMAGEM" (30/12/2026): a bolinha da luz é do mestre. O claro da luz sai nas duas imagens; a
 * bolinha, só com "Incluir objetos só do mestre".
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.gasNaImagem.test.tsx`.
 */

const tela = vi.hoisted(() => {
  const palcos: Container[] = []
  const noPng: { marcas: boolean; claro: boolean }[] = []
  /** As marcas moram num nó só da faixa das luzes; os outros são os claros. */
  const luzes = (palco: Container): { marcas: boolean; claro: boolean } => {
    const marcas = palco.getChildByLabel('marcasDasLuzes', true)
    if (marcas === null || marcas.parent === null) throw new Error('o palco não tem a faixa das luzes')
    return { marcas: marcas.visible, claro: marcas.parent.children.some((no) => no !== marcas && no.visible) }
  }
  return { palcos, noPng, luzes }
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
    readonly renderer = Object.assign(new pixi.EventEmitter(), {
      resolution: 1,
      extract: {
        base64: async (opcoes: { target: Container }) => {
          tela.noPng.push(tela.luzes(opcoes.target))
          return 'data:image/png;base64,AAAA'
        },
      },
    })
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

function mapa(): MapData {
  return { ...createEmptyMap('m_marcas_na_imagem', 'Marcas na imagem', 20, 12, 50), lights: [{ id: 'tocha', x: 300, y: 200, radius: 200, color: '#ff9933', intensity: 0.8 }] }
}

let raiz: HTMLDivElement
let root: Root
let exportador: MapImageExporter | null = null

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
  // O jsdom não tem canvas para pintar o degradê do claro.
  vi.spyOn(FillGradient.prototype, 'buildGradient').mockImplementation(function (this: FillGradient) {
    this.texture = Texture.WHITE
    this.transform = new Matrix()
  })
  vi.spyOn(FillGradient.prototype, 'destroy').mockImplementation(() => undefined)
  exportador = null
  useMapStore.setState({ map: mapa(), selection: [], past: [], future: [], activeTool: 'select', pisoAtivo: 0, camera: { x: 0, y: 0, scale: 1 } })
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

async function exportar(opcoes: ImageExportOptions): Promise<{ marcas: boolean; claro: boolean } | undefined> {
  const exportarAgora = exportador
  if (exportarAgora === null) throw new Error('o canvas não entregou o exportador')
  await act(async () => {
    await exportarAgora(opcoes)
  })
  return tela.noPng.at(-1)
}

describe('as marcas do editor na "Exportar imagem"', () => {
  it('a bolinha da luz fica no editor e na imagem do mestre; a dos jogadores leva só o claro', async () => {
    const aoMudar = vi.fn((fn: MapImageExporter | null) => {
      exportador = fn
    })
    await act(async () => {
      root.render(<PixiCanvas onImageExporterChange={aoMudar} />)
    })
    await vi.waitFor(() => expect(aoMudar).toHaveBeenCalled())
    const palco = tela.palcos[tela.palcos.length - 1]
    expect(tela.luzes(palco)).toEqual({ marcas: true, claro: true })
    expect(await exportar({ grid: false, masterOnly: false })).toEqual({ marcas: false, claro: true })
    expect(tela.luzes(palco)).toEqual({ marcas: true, claro: true })
    expect(await exportar({ grid: false, masterOnly: true })).toEqual({ marcas: true, claro: true })
  })
})
