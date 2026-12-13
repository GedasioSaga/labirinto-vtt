import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { buildPin, createEmptyMap } from '../lib/mapFactory'
import { TOOL_SHORTCUTS } from '../lib/keymap'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, Pin, Region, Token } from '../types/map'
import type { DrawingTool } from '../types/tools'
import { PixiCanvas } from './PixiCanvas'

/**
 * O TECLADO DO EDITOR, com o PixiCanvas montado (Fase 3 da arrumação, pedaço 1):
 * a caracterização do `onKeyDown`, do `onDraftKeyDown` (captura) e do `onKeyUp`
 * antes de saírem do `useEffect` gigante. Cada caso é uma linha da tabela
 * tecla → efeito no mapa, na seleção, na câmera ou no cursor, e roda igual
 * contra o código antigo e o novo.
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.camadaTravada.test.tsx`: só o
 * `Application` (pede WebGL) e a medida do texto (sem canvas 2d) são trocados.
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

const FICHA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 480, y: 480, size: 1, image: null }

const PINO: Pin = buildPin('pino', { x: 900, y: 900 }, 'exclamacao')

function mapaBase(extra: Partial<MapData> = {}): MapData {
  return { ...createEmptyMap('m_canvas_teclado', 'Teclado', 40, 20, GRADE), regions: [SALA], tokens: [FICHA], ...extra }
}

function letraDa(ferramenta: DrawingTool): string {
  return TOOL_SHORTCUTS[ferramenta].toLowerCase()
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
    snapTargets: { token: false, wall: false, prop: false },
    camera: { x: 0, y: 0, scale: 1 },
  })
  useToastStore.setState({ toasts: [] })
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

interface Extras {
  aoEscolherFicha?: (tokenId: string) => void
  onShowShortcuts?: () => void
}

async function monta(extras: Extras = {}): Promise<void> {
  const exportador = vi.fn()
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} {...extras} />)
  })
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
  useToastStore.setState({ toasts: [] })
}

function palco(): Container {
  const p = tela.palcos.at(-1)
  if (p === undefined) throw new Error('o PixiCanvas não criou o Application')
  return p
}

function naTela(mundo: { x: number; y: number }): { x: number; y: number } {
  const camera = useMapStore.getState().camera
  return { x: camera.x + mundo.x * camera.scale, y: camera.y + mundo.y * camera.scale }
}

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }): void {
  const p = naTela(mundo)
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = 0
  e.global.set(p.x, p.y)
  act(() => {
    palco().emit(tipo, e)
  })
}

function clica(mundo: { x: number; y: number }): void {
  ponteiro('pointerdown', mundo)
  ponteiro('pointerup', mundo)
}

function tecla(tipo: 'keydown' | 'keyup', init: KeyboardEventInit, alvo: EventTarget = window): KeyboardEvent {
  const evento = new KeyboardEvent(tipo, { bubbles: true, cancelable: true, ...init })
  act(() => {
    alvo.dispatchEvent(evento)
  })
  return evento
}

/** Os cursores que o canvas pôs nos elementos dele (o contêiner é o único que o `updateCursor` toca). */
function cursores(): string[] {
  return Array.from(raiz.querySelectorAll<HTMLElement>('*'))
    .map((elemento) => elemento.style.cursor)
    .filter((cursor) => cursor !== '')
}

function fichaAtual(): Token | undefined {
  return useMapStore.getState().map.tokens.find((t) => t.id === FICHA.id)
}

describe('teclado do editor (caracterização antes de sair do PixiCanvas)', () => {
  it('letra da ferramenta troca a ferramenta; dentro de um INPUT não troca', async () => {
    abrir(mapaBase(), 'select')
    await monta()
    const campo = document.createElement('input')
    raiz.appendChild(campo)
    tecla('keydown', { key: letraDa('wall') }, campo)
    expect(useMapStore.getState().activeTool).toBe('select')
    tecla('keydown', { key: letraDa('wall') })
    expect(useMapStore.getState().activeTool).toBe('wall')
  })

  it('Esc sem nada para cancelar larga a ferramenta; com seleção só larga a seleção', async () => {
    abrir(mapaBase(), 'wall')
    useMapStore.setState({ selection: [{ kind: 'token', id: FICHA.id }] })
    await monta()
    tecla('keydown', { key: 'Escape' })
    expect(useMapStore.getState().selection).toEqual([])
    expect(useMapStore.getState().activeTool).toBe('wall')
    tecla('keydown', { key: 'Escape' })
    expect(useMapStore.getState().activeTool).toBe('select')
  })

  it('setas empurram a seleção: célula, 10 células com Shift, 1 px com Alt', async () => {
    abrir(mapaBase(), 'select')
    useMapStore.setState({ selection: [{ kind: 'token', id: FICHA.id }] })
    await monta()
    tecla('keydown', { key: 'ArrowRight' })
    expect(fichaAtual()?.x).toBe(FICHA.x + GRADE)
    tecla('keydown', { key: 'ArrowDown', shiftKey: true })
    expect(fichaAtual()?.y).toBe(FICHA.y + 10 * GRADE)
    tecla('keydown', { key: 'ArrowLeft', altKey: true })
    expect(fichaAtual()?.x).toBe(FICHA.x + GRADE - 1)
    expect(useMapStore.getState().past).toHaveLength(3)
  })

  it('seta com o foco num deslizante ou num rádio é do controle: a ficha não anda; no interruptor e no botão, anda', async () => {
    abrir(mapaBase(), 'select')
    useMapStore.setState({ selection: [{ kind: 'token', id: FICHA.id }] })
    await monta()
    const campo = (tipo: string): HTMLInputElement => {
      const input = document.createElement('input')
      input.type = tipo
      raiz.appendChild(input)
      return input
    }
    for (const tipo of ['range', 'radio']) {
      const controle = campo(tipo)
      tecla('keydown', { key: 'ArrowRight' }, controle)
      expect(fichaAtual()?.x, `seta com o foco num ${tipo}`).toBe(FICHA.x)
    }
    expect(useMapStore.getState().past, 'a seta do controle não vira passo do Ctrl+Z').toHaveLength(0)
    tecla('keydown', { key: 'ArrowRight' }, campo('checkbox'))
    expect(fichaAtual()?.x).toBe(FICHA.x + GRADE)
    const botao = document.createElement('button')
    raiz.appendChild(botao)
    tecla('keydown', { key: 'ArrowRight' }, botao)
    expect(fichaAtual()?.x).toBe(FICHA.x + 2 * GRADE)
    tecla('keydown', { key: letraDa('wall') }, campo('range'))
    expect(useMapStore.getState().activeTool, 'a letra da ferramenta continua valendo no deslizante').toBe('wall')
  })

  it('seta que um controle próprio já atendeu (preventDefault, sem parar a propagação) não empurra a ficha', async () => {
    abrir(mapaBase(), 'select')
    useMapStore.setState({ selection: [{ kind: 'token', id: FICHA.id }] })
    await monta()
    const marcador = document.createElement('button')
    raiz.appendChild(marcador)
    marcador.addEventListener('keydown', (evento) => evento.preventDefault())
    tecla('keydown', { key: 'ArrowDown' }, marcador)
    expect(fichaAtual()?.y).toBe(FICHA.y)
    // Só a seta: a letra que o controle barrou continua trocando a ferramenta, como antes.
    tecla('keydown', { key: letraDa('wall') }, marcador)
    expect(useMapStore.getState().activeTool).toBe('wall')
  })

  it('Delete apaga a ficha escolhida; Ctrl+D duplica; Ctrl+A escolhe tudo', async () => {
    abrir(mapaBase(), 'select')
    useMapStore.setState({ selection: [{ kind: 'token', id: FICHA.id }] })
    await monta()
    tecla('keydown', { key: 'd', ctrlKey: true })
    expect(useMapStore.getState().map.tokens).toHaveLength(2)
    tecla('keydown', { key: 'a', ctrlKey: true })
    const escolhidos = useMapStore.getState().selection.map((item) => item.kind).sort()
    expect(escolhidos).toEqual(['region', 'token', 'token'])
    tecla('keydown', { key: 'Delete' })
    expect(useMapStore.getState().map.tokens).toEqual([])
    expect(useMapStore.getState().map.regions).toEqual([])
  })

  it('Ctrl+0 volta o zoom ao 1:1 da origem; F enquadra de novo', async () => {
    abrir(mapaBase(), 'select')
    await monta()
    tecla('keydown', { key: '0', ctrlKey: true })
    expect(useMapStore.getState().camera).toEqual({ x: 0, y: 0, scale: 1 })
    tecla('keydown', { key: 'f' })
    expect(useMapStore.getState().camera).not.toEqual({ x: 0, y: 0, scale: 1 })
  })

  it('? sem pino abre a tela de atalhos; com pino escolhido troca ! por ?', async () => {
    abrir(mapaBase({ pins: [PINO] }), 'select')
    const atalhos = vi.fn()
    await monta({ onShowShortcuts: atalhos })
    tecla('keydown', { key: '?', shiftKey: true })
    expect(atalhos).toHaveBeenCalledTimes(1)
    act(() => useMapStore.setState({ selectedPinId: PINO.id }))
    tecla('keydown', { key: '?', shiftKey: true })
    expect(useMapStore.getState().map.pins[0]?.kind).toBe('interrogacao')
    expect(atalhos).toHaveBeenCalledTimes(1)
  })

  it('mirando uma ficha (aoEscolherFicha), nenhum atalho do editor roda', async () => {
    abrir(mapaBase(), 'select')
    useMapStore.setState({ selection: [{ kind: 'token', id: FICHA.id }] })
    await monta({ aoEscolherFicha: vi.fn() })
    tecla('keydown', { key: letraDa('wall') })
    tecla('keydown', { key: 'ArrowRight' })
    expect(useMapStore.getState().activeTool).toBe('select')
    expect(fichaAtual()?.x).toBe(FICHA.x)
  })

  it('Espaço arma a mão de arrastar (cursor) e o soltar devolve o cursor de antes', async () => {
    abrir(mapaBase(), 'select')
    await monta()
    const antes = cursores()
    const apertou = tecla('keydown', { key: ' ' })
    expect(apertou.defaultPrevented).toBe(true)
    const segurando = cursores()
    expect(segurando).not.toEqual(antes)
    tecla('keyup', { key: ' ' })
    expect(cursores()).toEqual(antes)
  })

  it('Caminho: Backspace e Ctrl+Z tiram o último ponto do rascunho (captura) e Enter fecha', async () => {
    abrir(mapaBase({ tokens: [], regions: [] }), 'path')
    await monta()
    clica({ x: 100, y: 500 })
    clica({ x: 300, y: 500 })
    clica({ x: 500, y: 500 })
    clica({ x: 700, y: 500 })
    const apagou = tecla('keydown', { key: 'Backspace' })
    expect(apagou.defaultPrevented).toBe(true)
    tecla('keydown', { key: 'z', ctrlKey: true })
    expect(useMapStore.getState().past).toHaveLength(0)
    const fechou = tecla('keydown', { key: 'Enter' })
    expect(fechou.defaultPrevented).toBe(true)
    const caminho = useMapStore.getState().map.drawings.find((d) => d.kind === 'path')
    if (caminho === undefined || caminho.kind !== 'path') throw new Error('o Caminho não virou desenho')
    expect(caminho.points.map((p) => p.x)).toEqual([100, 300])
  })
})
