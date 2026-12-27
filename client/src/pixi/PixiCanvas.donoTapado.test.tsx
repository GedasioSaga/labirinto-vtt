import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { novoDesafio } from '../lib/desafios'
import { criarMovel } from '../lib/mobilia'
import { useLivroDoMestreStore } from '../stores/livroDoMestreStore'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Pin, Token } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * O DONO VEM PRIMEIRO (`lib/donoTapado.ts`, 27/12/2026): a porta presa no bote pequeno e o selo do jogo no meio do
 * objeto tapam o dono. O primeiro clique escolhe o dono; o segundo, no mesmo lugar, abre o que está preso nele.
 * Mesmo arranjo sem GPU de `PixiCanvas.objetos.test.tsx`.
 */

const tela = vi.hoisted(() => {
  const palcos: Container[] = []
  return { palcos, largura: 1200, altura: 800 }
})

/**
 * Sem GPU não há quadro para esperar: a espera da abertura do editor (`esperarAGpuSossegar`, e71ef058d, 01/12/2026)
 * resolve pelos quadros do jsdom ou, com a máquina carregada, só no teto de 2 s; o `monta` não espera o `init` e a
 * ficha ainda não está no palco. Aqui ela resolve na hora, como antes de e71ef058d; o resto do módulo é o real.
 */
vi.mock('./aberturaDoEditor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./aberturaDoEditor')>()),
  esperarAGpuSossegar: async (): Promise<void> => {},
}))

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, tela.largura, tela.altura)
    // O canvas escuta o `resize` do renderer para redesenhar grade e fundo.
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
const MEIO = { x: 600, y: 400 }
const LONGE = { x: 1000, y: 600 }

function mapa(mais: Partial<MapData>): MapData {
  return { ...createEmptyMap('m_dono', 'Dono', 40, 20, GRADE), ...mais }
}

/** Ponto de mundo → px do contêiner, pela câmera que o canvas aplicou no enquadramento de abertura. */
function naTela(mundo: { x: number; y: number }): { x: number; y: number } {
  const camera = useMapStore.getState().camera
  return { x: camera.x + mundo.x * camera.scale, y: camera.y + mundo.y * camera.scale }
}

let raiz: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // O jsdom não tem ResizeObserver, e o canvas acompanha o tamanho do contêiner com ele.
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe(): void {}
      unobserve(): void {}
      disconnect(): void {}
    },
  )
  tela.palcos.length = 0
  useMapStore.setState({
    map: mapa({}),
    selection: [],
    past: [],
    future: [],
    activeTool: 'select',
    selectedPinId: null,
    snapTargets: { token: false, wall: false, prop: false },
    camera: { x: 0, y: 0, scale: 1 },
  })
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

/** Monta o canvas e espera o `setup` assíncrono chegar até o fim (o canvas anexado ao contêiner). */
async function monta(): Promise<void> {
  const exportador = vi.fn()
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  // `onImageExporterChange` é das últimas coisas do setup: com ele chamado, os ouvintes estão todos ligados.
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
  // O enquadramento de abertura mexeu na câmera: tela e mundo não coincidem.
  expect(useMapStore.getState().camera).not.toEqual({ x: 0, y: 0, scale: 1 })
}

function palco(): Container {
  const p = tela.palcos.at(-1)
  if (p === undefined) throw new Error('o PixiCanvas não criou o Application')
  return p
}

function clica(mundo: { x: number; y: number }): void {
  const p = naTela(mundo)
  const evento = (): FederatedPointerEvent => {
    const e = new FederatedPointerEvent(new EventBoundary())
    e.pointerType = 'mouse'
    e.pointerId = 1
    e.isPrimary = true
    e.button = 0
    e.global.set(p.x, p.y)
    return e
  }
  act(() => void palco().emit('pointerdown', evento()))
  act(() => void palco().emit('pointerup', evento()))
}

const estado = () => ({ escolhido: useMapStore.getState().selection.map(({ id }) => id), pino: useMapStore.getState().selectedPinId, pagina: useLivroDoMestreStore.getState().pagina })
const barco = (size: number): Token => ({ id: 'barco', characterId: null, name: 'Barco', ...MEIO, size, image: null, veiculo: { lugares: 2, entrada: 'porta' } })
const porta = (dx: number): Pin => ({ id: 'porta', x: MEIO.x + dx, y: MEIO.y + 22, kind: 'viagem', description: 'Entrada', image: null, passagem: 'livre', destino: null, presoA: 'barco' })

describe('PixiCanvas: o que tapa o dono cede o primeiro clique', () => {
  it('o selo do jogo no meio do objeto: o 1º clique escolhe o objeto, o 2º abre a página Jogos', async () => {
    useLivroDoMestreStore.getState().abrirPagina('ficha')
    useMapStore.setState({ map: mapa({ props: [criarMovel('cofre', MEIO, GRADE, 'maquina')], desafios: [novoDesafio('jogo', 'puzzle', { tipo: 'objeto', propId: 'maquina' })] }) })
    await monta()
    clica(MEIO)
    expect(estado()).toEqual({ escolhido: ['maquina'], pino: null, pagina: 'ficha' })
    clica(MEIO)
    expect(estado().pagina).toBe('jogos')
  })

  it('a porta no bote de 1 casa cede ao bote; a da beira do navio grande abre de primeira', async () => {
    useMapStore.setState({ map: mapa({ tokens: [barco(1)], pins: [porta(4)] }) })
    await monta()
    clica(MEIO)
    expect(estado()).toMatchObject({ escolhido: ['barco'], pino: null })
    clica(MEIO)
    expect(estado().pino).toBe('porta')

    act(() => useMapStore.setState({ map: mapa({ tokens: [barco(5)], pins: [porta(130)] }), selection: [], selectedPinId: null }))
    clica(LONGE)
    clica({ x: MEIO.x + 130, y: MEIO.y + 18 })
    expect(estado().pino).toBe('porta')
  })
})
