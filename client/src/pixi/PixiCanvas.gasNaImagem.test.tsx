import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Container } from 'pixi.js'
import { contextoDeCamadas } from '../lib/camadas/consulta'
import { createEmptyMap } from '../lib/mapFactory'
import type { ImageExportOptions, MapImageExporter } from '../lib/mapImageExport'
import { useMapStore } from '../stores/mapStore'
import type { MapData } from '../types/map'
import { ALFA_DO_GAS_NO_EDITOR } from './pilhaDeCamadas'
import { PixiCanvas } from './PixiCanvas'

/**
 * O GÁS NA "EXPORTAR IMAGEM" (20/12/2026). Desde que o gás cobre os objetos, o editor o vê ralo
 * (`ALFA_DO_GAS_NO_EDITOR`, o alfa próprio das faixas `hazardsGraphics` e `gasPintadoDoMapa` na pilha). A imagem
 * dos jogadores é a tela deles: lá o gás vai inteiro, na opacidade da camada Salas; e o editor volta ao gás ralo
 * logo depois. Na imagem do mestre ("Incluir objetos só do mestre") o gás sai como o editor o mostra.
 * Lê-se o alfa dos dois nós do gás no instante do PNG (o `extract` falso) e depois da volta.
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.texturas.test.tsx`.
 */

const tela = vi.hoisted(() => {
  const palcos: Container[] = []
  /** O nó do gás da sala (`hazardsGraphics`) e o do gás pintado, pelo rótulo que a camada deles leva. */
  const rotulosDoGas: readonly string[] = ['perigosDasSalas', 'gasPintadoDoMapa']
  /** O alfa de cada nó do gás no instante de cada PNG, na ordem de `rotulosDoGas`. */
  const alfasNoPng: number[][] = []
  const alfasDoGas = (palco: Container): number[] =>
    rotulosDoGas.map((rotulo) => {
      const no = palco.getChildByLabel(rotulo, true)
      if (no === null) throw new Error(`o palco não tem o nó ${rotulo}`)
      return no.alpha
    })
  return { palcos, alfasNoPng, alfasDoGas }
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
          tela.alfasNoPng.push(tela.alfasDoGas(opcoes.target))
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

const OPACIDADE_DE_SALAS_PELA_METADE = 0.5

function mapa(): MapData {
  return { ...createEmptyMap('m_gas_na_imagem', 'Gás na imagem', 20, 12, 50), versaoDasCamadas: 2, opacidadeDasCamadas: {} }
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
  tela.palcos.length = 0
  tela.alfasNoPng.length = 0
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
})

async function monta(): Promise<void> {
  const aoMudar = vi.fn((fn: MapImageExporter | null) => {
    exportador = fn
  })
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={aoMudar} />)
  })
  await vi.waitFor(() => expect(aoMudar).toHaveBeenCalled())
}

function palco(): Container {
  const p = tela.palcos.at(-1)
  if (p === undefined) throw new Error('o PixiCanvas não criou o Application')
  return p
}

/** Exporta e devolve o alfa dos dois nós do gás no instante do PNG. */
async function exportar(opcoes: ImageExportOptions): Promise<number[]> {
  const exportarAgora = exportador
  if (exportarAgora === null) throw new Error('o canvas não entregou o exportador')
  await act(async () => {
    await exportarAgora(opcoes)
  })
  const alfas = tela.alfasNoPng.at(-1)
  if (alfas === undefined) throw new Error('a exportação não tirou o PNG')
  return alfas
}

/** A opacidade da camada Salas no mapa da store (a do painel). */
function opacidadeDeSalas(): number {
  return contextoDeCamadas(useMapStore.getState().map).alfa('salas')
}

describe('o gás na "Exportar imagem"', () => {
  it('a imagem dos jogadores leva o gás inteiro, na opacidade de Salas, e o editor volta ao gás ralo', async () => {
    await monta()
    const ralo = (): number[] => [ALFA_DO_GAS_NO_EDITOR * opacidadeDeSalas(), ALFA_DO_GAS_NO_EDITOR * opacidadeDeSalas()]
    expect(tela.alfasDoGas(palco())).toEqual(ralo())
    expect(await exportar({ grid: false, masterOnly: false })).toEqual([opacidadeDeSalas(), opacidadeDeSalas()])
    expect(tela.alfasDoGas(palco())).toEqual(ralo())
    // Salas pela metade no painel: a imagem dos jogadores leva a metade, o editor a metade do ralo.
    act(() => useMapStore.getState().definirOpacidadeDaCamada('salas', OPACIDADE_DE_SALAS_PELA_METADE))
    expect(tela.alfasDoGas(palco())).toEqual(ralo())
    expect(await exportar({ grid: false, masterOnly: false })).toEqual([OPACIDADE_DE_SALAS_PELA_METADE, OPACIDADE_DE_SALAS_PELA_METADE])
    expect(tela.alfasDoGas(palco())).toEqual(ralo())
  })

  it('a imagem do mestre ("Incluir objetos só do mestre") leva o gás como o editor o mostra', async () => {
    await monta()
    const ralo = [ALFA_DO_GAS_NO_EDITOR, ALFA_DO_GAS_NO_EDITOR]
    expect(await exportar({ grid: false, masterOnly: true })).toEqual(ralo)
    expect(tela.alfasDoGas(palco())).toEqual(ralo)
  })
})
