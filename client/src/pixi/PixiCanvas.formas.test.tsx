import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { FORMAS_DA, useFormaDasFerramentas, type FerramentaComForma, type FormaDaFerramenta } from '../stores/formaDasFerramentas'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { useTracadoDaParede } from '../stores/tracadoDaParede'
import type { MapData } from '../types/map'
import type { DrawingTool } from '../types/tools'
import { PixiCanvas } from './PixiCanvas'

/**
 * AS FORMAS EM TODA FERRAMENTA QUE FAZ ÁREA, com o PixiCanvas montado e só por gesto: cada ferramenta com cada forma do "Fazer com" põe uma coisa só no
 * mapa, num Ctrl+Z só, e o Shift, o Esc, o Enter, os dois cliques e o Backspace são os mesmos em todas. Arranjo de `PixiCanvas.relevoEditar.test.tsx`.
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
/** Ponto de mundo em px do contêiner, pela câmera que o canvas aplicou no enquadramento de abertura. */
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
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(async () => {
  act(() => root.unmount())
  raiz.remove()
  // Os pintores chegam por conta própria: acabar antes deles deixa um erro solto na rodada inteira.
  await vi.dynamicImportSettled()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
}, 60_000)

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

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }, { alt = false, shift = false } = {}): void {
  const p = naTela(mundo)
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = BOTAO_ESQUERDO
  e.altKey = alt
  e.shiftKey = shift
  e.global.set(p.x, p.y)
  act(() => {
    palco().emit(tipo, e)
  })
}

type Lugar = readonly [number, number]
const em = ([x, y]: Lugar): { x: number; y: number } => ({ x: x * GRADE, y: y * GRADE })

function arrasta(pontos: readonly Lugar[], { solta = true, ...teclas }: { solta?: boolean; alt?: boolean; shift?: boolean } = {}): void {
  ponteiro('pointerdown', em(pontos[0]), teclas)
  for (const p of pontos) ponteiro('pointermove', em(p), teclas)
  if (solta) ponteiro('pointerup', em(pontos[pontos.length - 1]), teclas)
}
const clica = (lugar: Lugar, teclas = {}): void => arrasta([lugar], teclas)

function tecla(key: string, code = key, com: KeyboardEventInit = {}): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true, ...com }))
  })
}

const agora = (): MapData => useMapStore.getState().map
const passos = (): number => useMapStore.getState().past.length

async function abre(tool: DrawingTool): Promise<void> {
  useFormaDasFerramentas.setState(useFormaDasFerramentas.getInitialState(), true)
  useTracadoDaParede.setState(useTracadoDaParede.getInitialState(), true)
  useMapStore.setState({ map: createEmptyMap('m_formas', 'Formas', 60, 40, GRADE), selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: tool, camera: { x: 0, y: 0, scale: 1 } })
  await monta()
}
/** O gesto de cada forma, por volta de `x0,y0`: 8 por 6 quadrados. */
const GESTO: Readonly<Record<FormaDaFerramenta, (x0: number, y0: number) => void>> = {
  retangulo: (x, y) => arrasta([[x, y], [x + 4, y + 3], [x + 8, y + 6]]),
  circulo: (x, y) => arrasta([[x, y], [x + 4, y + 3], [x + 8, y + 6]]),
  mao: (x, y) => arrasta([[x, y], [x + 8, y], [x + 8, y + 6], [x, y + 6], [x, y + 1]]),
  pincel: (x, y) => arrasta([[x, y], [x + 4, y], [x + 8, y]]),
  linha: (x, y) => arrasta([[x, y], [x + 8, y]]),
  poligono: (x, y) => {
    for (const canto of [[x, y], [x + 8, y], [x + 8, y + 6]] as const) clica(canto)
    tecla('Enter')
  },
}

interface Ferramenta {
  readonly nome: string
  readonly tool: DrawingTool
  readonly lista: FerramentaComForma
  readonly antes?: () => void
  /** O que esta ferramenta põe no mapa, contado. */
  readonly conta: (map: MapData) => number
}

const FERRAMENTAS: readonly Ferramenta[] = [
  { nome: 'Sala livre', tool: 'roomFree', lista: 'sala', conta: (m) => m.regions.filter((r) => r.room !== undefined).length },
  { nome: 'Região', tool: 'region', lista: 'regiao', conta: (m) => m.regions.length },
  { nome: 'Chão', tool: 'floor', lista: 'chao', antes: () => useMapStore.setState({ floorShapeKind: 'livre' }), conta: (m) => (m.floor ?? []).length },
]

it.each(FERRAMENTAS)('$nome: cada forma do seletor põe uma coisa só no mapa, e um Ctrl+Z a tira', async ({ tool, lista, antes, conta }) => {
  await abre(tool)
  act(() => antes?.())
  for (const [k, forma] of FORMAS_DA[lista].entries()) {
    act(() => {
      useMapStore.getState().setActiveTool(tool)
      useFormaDasFerramentas.getState().escolher(lista, forma)
    })
    const [tinha, passosAntes] = [conta(agora()), passos()]
    GESTO[forma](3 + (k % 3) * 14, 3 + Math.floor(k / 3) * 12)
    expect([forma, conta(agora()) - tinha, passos() - passosAntes]).toEqual([forma, 1, 1])
    act(() => useMapStore.getState().undo())
    expect([forma, conta(agora())]).toEqual([forma, tinha])
    act(() => useMapStore.getState().redo())
  }
})

it('Shift iguala os lados, Esc desiste, Backspace tira o último canto, dois cliques e Enter fecham, e a Parede faz a volta inteira num passo', async () => {
  await abre('region')
  const ultima = (): readonly { x: number; y: number }[] => agora().regions.at(-1)?.points ?? []
  const lado = (eixo: 'x' | 'y'): number => (Math.max(...ultima().map((p) => p[eixo])) - Math.min(...ultima().map((p) => p[eixo]))) / GRADE
  act(() => useFormaDasFerramentas.getState().escolher('regiao', 'retangulo'))
  arrasta([[3, 3], [9, 5]], { shift: true })
  expect([lado('x'), lado('y')]).toEqual([6, 6])
  act(() => useFormaDasFerramentas.getState().escolher('regiao', 'circulo'))
  arrasta([[20, 3], [30, 6]], { shift: true })
  expect([lado('x'), lado('y')]).toEqual([10, 10])

  // O Esc no meio do arrasto, e com o polígono aberto, não deixa nada.
  arrasta([[3, 20], [9, 26]], { solta: false })
  tecla('Escape')
  ponteiro('pointerup', em([9, 26]))
  act(() => useMapStore.getState().setActiveTool('wall'))
  act(() => useTracadoDaParede.getState().setTracado('poligono'))
  clica([3, 20])
  clica([9, 20])
  tecla('Escape')
  expect([agora().regions.length, agora().walls.length]).toEqual([2, 0])

  // Três cantos certos e um errado: o Backspace tira o errado, e os dois cliques no último fecham as três paredes num passo.
  const passosAntes = passos()
  for (const canto of [[3, 20], [9, 20], [30, 30]] as const) clica(canto)
  tecla('Backspace')
  clica([9, 26])
  clica([9, 26])
  expect([agora().walls.length, passos() - passosAntes]).toEqual([3, 1])
  expect(agora().walls.every((w) => Math.max(w.x1, w.x2) <= 9 * GRADE)).toBe(true)
})
