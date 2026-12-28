import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { buildFreehandDrawing } from '../lib/drawingFactory'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { FloorPiece, MapData, Pin, Prop, Region, Token, Trilho } from '../types/map'
import { malhaDosTrilhos } from '../regras/ferrovia/malha'
import type { DrawingTool } from '../types/tools'
import { PixiCanvas } from './PixiCanvas'

/**
 * O CADEADO DA CAMADA NO GESTO, com o PixiCanvas montado (fase 3, fatia 5):
 * o que a store não vê. A ferramenta Pino, o arrasto do pino e o Delete do
 * pino selecionado recusam camada travada com UM aviso, sem mudar o mapa nem
 * o Ctrl+Z, e o gesto não atravessa para a sala de baixo.
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.objetos.test.tsx`: só o
 * `Application` (pede WebGL) e a medida do texto (sem canvas 2d) são trocados.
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
const BOTAO_ESQUERDO = 0

/** Sala quadrada de (320, 320) a (640, 640). */
const SALA: Region = {
  id: 'sala',
  points: [
    { x: 320, y: 320 },
    { x: 640, y: 320 },
    { x: 640, y: 640 },
    { x: 320, y: 640 },
  ],
  tag: '',
  fillColor: '#a8776a',
  fillPattern: 'solid',
  data: {},
}

/** O pino no meio da sala: a sala está logo embaixo dele. */
const PINO: Pin = buildPin('pino', { x: 480, y: 480 }, 'exclamacao')

function mapaBase(extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap('m_canvas_trava', 'Trava', 40, 20, GRADE), regions: [SALA], ...extra }
}

/** Ponto de mundo → px do contêiner, pela câmera que o canvas aplicou no enquadramento de abertura. */
function naTela(mundo: { x: number; y: number }): { x: number; y: number } {
  const camera = useMapStore.getState().camera
  return { x: camera.x + mundo.x * camera.scale, y: camera.y + mundo.y * camera.scale }
}

let raiz: HTMLDivElement
let root: Root

function abrir(map: MapData, ferramenta: DrawingTool): void {
  useMapStore.setState({
    map,
    selection: [],
    selectedPinId: null,
    past: [],
    future: [],
    activeTool: ferramenta,
    // Borracha de objeto inteiro: o clique tira o item todo (o modo "parte" recorta desenho).
    eraseMode: 'objeto',
    snapTargets: { token: false, wall: false, prop: false },
    camera: { x: 0, y: 0, scale: 1 },
  })
  useToastStore.setState({ toasts: [] })
}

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
  // O enquadramento de abertura zera o rastro de avisos de antes do gesto.
  useToastStore.setState({ toasts: [] })
}

function palco(): Container {
  const p = tela.palcos.at(-1)
  if (p === undefined) throw new Error('o PixiCanvas não criou o Application')
  return p
}

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }): void {
  const p = naTela(mundo)
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = BOTAO_ESQUERDO
  e.global.set(p.x, p.y)
  act(() => {
    palco().emit(tipo, e)
  })
}

function clica(mundo: { x: number; y: number }): void {
  ponteiro('pointerdown', mundo)
  ponteiro('pointerup', mundo)
}

function avisos(): string[] {
  return useToastStore.getState().toasts.map((aviso) => aviso.text)
}

/** Nada mudou: o mesmo mapa (nem um `set`), nenhum passo no Ctrl+Z. */
function semMudanca(antes: MapData): void {
  expect(useMapStore.getState().map).toBe(antes)
  expect(useMapStore.getState().past).toHaveLength(0)
}

/** A linha que atravessa a sala, o ramal que sai dela, e a linha de outro lugar com a ponta no caminho de quem a arrasta. */
const TRILHOS: Trilho[] = [
  { id: 'principal', pontos: [0, 320, 480, 640, 900].map((x) => ({ x, y: 480 })), tipo: 'carga', bitola: 1.4 },
  { id: 'ramal', pontos: [{ x: 480, y: 480 }, { x: 800, y: 1000 }], tipo: 'carga', bitola: 1.4 },
  { id: 'alheia', pontos: [{ x: 250, y: 560 }, { x: 250, y: 1000 }], tipo: 'carga', bitola: 1.4 },
]
/** Peça de chão embaixo da sala e da linha inteira. */
const CHAO: FloorPiece = { id: 'chao', shape: { kind: 'rect', cx: 600, cy: 600, w: 1200, h: 1200 }, op: 'add', modifiers: {} }

/** A ficha no meio da sala: a sala está logo embaixo dela. */
const FICHA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 480, y: 480, size: 1, image: null }

describe('borracha × camada travada, no gesto (eraseAt chama a barreira)', () => {
  it('ficha em Tokens travada por cima da sala: dois cliques não apagam nada e há UM aviso', async () => {
    abrir(mapaBase({ tokens: [FICHA], lockedLayers: ['tokens'] }), 'eraser')
    await monta()
    const antes = useMapStore.getState().map
    clica({ x: 480, y: 480 })
    clica({ x: 486, y: 484 })
    expect(useMapStore.getState().map.regions).toEqual([SALA])
    expect(useMapStore.getState().map.tokens).toEqual([FICHA])
    semMudanca(antes)
    expect(avisos()).toEqual(['A camada Tokens está travada'])
  })

  it('Tokens destravada: o clique apaga a ficha de cima e a sala fica', async () => {
    abrir(mapaBase({ tokens: [FICHA] }), 'eraser')
    await monta()
    clica({ x: 480, y: 480 })
    expect(useMapStore.getState().map.tokens).toEqual([])
    expect(useMapStore.getState().map.regions).toEqual([SALA])
    expect(avisos()).toEqual([])
  })
})

/** Rabisco à mão passando pelo meio da sala: no mapa v2 ele mora em Desenhos, não em Anotações. */
const RABISCO = buildFreehandDrawing('risco', [{ x: 420, y: 480 }, { x: 540, y: 480 }], '#000000', 6)

describe('borracha × um ponto só (contextoDeCamadas no hit-test do PixiCanvas)', () => {
  it('mapa v2 com Anotações travada: o rabisco livre (Desenhos) é apagado e a sala fica', async () => {
    abrir(mapaBase({ drawings: [RABISCO], lockedLayers: ['anotacoes'], versaoDasCamadas: 2 }), 'eraser')
    await monta()
    clica({ x: 480, y: 480 })
    expect(useMapStore.getState().map.drawings).toEqual([])
    expect(useMapStore.getState().map.regions).toEqual([SALA])
    expect(avisos()).toEqual([])
  })

  it('mapa v2 com o rabisco escolhido em Anotações travada: nada se apaga, nem a sala, UM aviso', async () => {
    abrir(mapaBase({ drawings: [{ ...RABISCO, camada: 'anotacoes' }], lockedLayers: ['anotacoes'], versaoDasCamadas: 2 }), 'eraser')
    await monta()
    const antes = useMapStore.getState().map
    clica({ x: 480, y: 480 })
    semMudanca(antes)
    expect(avisos()).toEqual(['A camada Anotações está travada'])
  })

  it('objeto em Decoração (livre) sobre região escolhida em Objetos (travada): sai o objeto, a região fica', async () => {
    const barril: Prop = { ...criarMovel('barril', { x: 480, y: 480 }, GRADE, 'barril'), camada: 'decoracao' }
    const regiaoEmObjetos: Region = { ...SALA, camada: 'objetos' }
    abrir(mapaBase({ regions: [regiaoEmObjetos], props: [barril], lockedLayers: ['objetos'] }), 'eraser')
    await monta()
    clica({ x: 480, y: 480 })
    expect(useMapStore.getState().map.props).toEqual([])
    clica({ x: 400, y: 400 })
    expect(useMapStore.getState().map.regions).toEqual([regiaoEmObjetos])
    expect(avisos()).toEqual(['A camada Objetos está travada'])
  })

  it('mapa antigo: rabisco com Anotações travada segura a borracha como hoje', async () => {
    abrir(mapaBase({ drawings: [RABISCO], lockedLayers: ['anotacoes'] }), 'eraser')
    await monta()
    const antes = useMapStore.getState().map
    clica({ x: 480, y: 480 })
    semMudanca(antes)
    expect(avisos()).toEqual(['A camada Anotações está travada'])
  })
})

describe('pino × camada Anotações travada, no gesto', () => {
  it('ferramenta Pino: o pino não nasce, nada fica selecionado, UM aviso', async () => {
    abrir(mapaBase({ lockedLayers: ['anotacoes'] }), 'pin')
    await monta()
    const antes = useMapStore.getState().map
    clica({ x: 160, y: 160 })
    semMudanca(antes)
    expect(useMapStore.getState().selectedPinId).toBeNull()
    expect(avisos()).toEqual(['A camada Anotações está travada'])
  })

  it('ferramenta Pino destravada: o pino nasce no clique e nada fica selecionado (não pula para a ficha)', async () => {
    abrir(mapaBase(), 'pin')
    await monta()
    clica({ x: 160, y: 160 })
    const [novo] = useMapStore.getState().map.pins
    expect(novo?.x).toBeCloseTo(160, 6)
    // Caça 12/11 (E7, decisão 15): nenhuma ferramenta pula para a ficha ao pôr.
    expect(useMapStore.getState().selectedPinId).toBeNull()
    expect(useMapStore.getState().selection).toEqual([])
    expect(avisos()).toEqual([])
  })

  it('arrastar o pino não move nada (nem a sala de baixo), UM aviso; o trilho por cima da sala também não a entrega, e solto ele leva o ramal', async () => {
    abrir(mapaBase({ pins: [PINO], lockedLayers: ['anotacoes'] }), 'select')
    await monta()
    const antes = useMapStore.getState().map
    ponteiro('pointerdown', PINO)
    ponteiro('pointermove', { x: 520, y: 520 })
    ponteiro('pointermove', { x: 560, y: 560 })
    ponteiro('pointerup', { x: 560, y: 560 })
    semMudanca(antes)
    expect(useMapStore.getState().selection).toEqual([])
    expect(useMapStore.getState().selectedPinId).toBeNull()
    expect(avisos()).toEqual(['A camada Anotações está travada'])

    // O TRILHO é desenhado por cima da sala e do chão: com o Terreno travado o gesto para nele, e não pega o de baixo.
    const noTrilho = { x: 400, y: 490 }
    /** Outro mapa na tela já aberta: a câmera do enquadramento fica. */
    const trocar = (extra: Partial<MapData>): void => {
      act(() => useMapStore.setState({ map: mapaBase({ floor: [CHAO], trilhos: TRILHOS, ...extra }), selection: [], past: [], future: [] }))
      useToastStore.setState({ toasts: [] })
    }
    trocar({ lockedLayers: ['terreno'] })
    clica(noTrilho)
    clica({ x: 60, y: 490 })
    expect(useMapStore.getState().selection).toEqual([])
    expect(avisos()).toEqual(['A camada Terreno está travada'])

    // Destravado, o clique é do trilho, sobre a sala e sobre o chão; fora dele, da sala.
    trocar({})
    clica({ x: 400, y: 600 })
    expect(useMapStore.getState().selection).toEqual([{ kind: 'region', id: 'sala' }])
    clica({ x: 60, y: 490 })
    expect(useMapStore.getState().selection).toEqual([{ kind: 'trilho', id: 'principal' }])
    clica({ x: 400, y: 600 })
    clica(noTrilho)
    expect(useMapStore.getState().selection).toEqual([{ kind: 'trilho', id: 'principal' }])

    // Escolhido, ele anda no arrasto com a ponta do ramal presa nele; a ponta por que ele só passou fica. Um Ctrl+Z volta tudo.
    const andou = (): void => {
      const [principal, ramal, alheia] = useMapStore.getState().map.trilhos ?? []
      expect(principal.pontos[2].y).toBeGreaterThan(530)
      expect(malhaDosTrilhos([principal, ramal], GRADE).desvios).toMatchObject([{ ramo: 'ramal', ponta: 'comeco', principal: 'principal' }])
      expect(ramal.pontos[1]).toEqual(TRILHOS[1].pontos[1])
      expect(alheia).toEqual(TRILHOS[2])
      expect(useMapStore.getState().past).toHaveLength(1)
      act(() => useMapStore.getState().undo())
      expect(useMapStore.getState().map.trilhos).toEqual(TRILHOS)
    }
    ponteiro('pointerdown', noTrilho)
    for (let y = 500; y <= 590; y += 10) ponteiro('pointermove', { x: 400, y })
    ponteiro('pointerup', { x: 400, y: 590 })
    andou()
    // E nas setas.
    act(() => useMapStore.getState().setSelection([{ kind: 'trilho', id: 'principal' }]))
    act(() => useMapStore.getState().moveSelectionBy(0, 100))
    andou()
  })

  it('destravada, arrastar move o pino num passo só do Ctrl+Z', async () => {
    abrir(mapaBase({ pins: [PINO] }), 'select')
    await monta()
    ponteiro('pointerdown', PINO)
    ponteiro('pointermove', { x: 520, y: 520 })
    ponteiro('pointermove', { x: 560, y: 560 })
    ponteiro('pointerup', { x: 560, y: 560 })
    const movido = useMapStore.getState().map.pins[0]
    expect(movido?.x).toBeCloseTo(560, 6)
    expect(useMapStore.getState().map.regions).toEqual([SALA])
    expect(useMapStore.getState().past).toHaveLength(1)
  })

  it('Delete no pino selecionado: o pino fica, UM aviso (sem o "apagado — Ctrl+Z desfaz")', async () => {
    abrir(mapaBase({ pins: [PINO], lockedLayers: ['anotacoes'] }), 'select')
    useMapStore.setState({ selectedPinId: PINO.id })
    await monta()
    const antes = useMapStore.getState().map
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    })
    semMudanca(antes)
    expect(avisos()).toEqual(['A camada Anotações está travada'])
  })

  it('Delete com Anotações destravada apaga o pino e avisa como hoje', async () => {
    abrir(mapaBase({ pins: [PINO] }), 'select')
    useMapStore.setState({ selectedPinId: PINO.id })
    await monta()
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
    })
    expect(useMapStore.getState().map.pins).toEqual([])
    expect(avisos()).toEqual(['Pino apagado — Ctrl+Z desfaz'])
  })
})
