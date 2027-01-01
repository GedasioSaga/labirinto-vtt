import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { validateTokenMove } from '../lib/moveValidation'
import { CELULAS, CHAO, ROCHA, SEM, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { cavernaDoPiso } from '../regras/caverna/noMapa'
import { useFerramentaDaCaverna } from '../stores/ferramentaDaCaverna'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { FloorPiece, MapData, Region } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * CAVAR COM O MOUSE, com o PixiCanvas montado e só por gesto: cavar, Alt, Esc, um Ctrl+Z por traço, Encher, Salão, Túnel ponto
 * a ponto, borracha, clique na rocha e Delete, no mapa vazio, no já começado e no forrado de Chão. O que o mestre já pôs no mapa
 * não muda. Mesmo arranjo sem navegador de
 * `PixiCanvas.cidade.test.tsx`.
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

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }, alt = false): void {
  const p = naTela(mundo)
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = BOTAO_ESQUERDO
  e.altKey = alt
  e.global.set(p.x, p.y)
  act(() => {
    palco().emit(tipo, e)
  })
}

function clica(mundo: { x: number; y: number }): void {
  ponteiro('pointerdown', mundo)
  ponteiro('pointerup', mundo)
}

type Lugar = readonly [number, number]
const em = ([x, y]: Lugar): { x: number; y: number } => ({ x: x * GRADE, y: y * GRADE })

function arrasta(pontos: readonly Lugar[], { alt = false, solta = true } = {}): void {
  ponteiro('pointerdown', em(pontos[0]), alt)
  for (const p of pontos) ponteiro('pointermove', em(p), alt)
  if (solta) ponteiro('pointerup', em(pontos[pontos.length - 1]), alt)
}

function tecla(key: string, code = key): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }))
  })
}

const agora = (): MapData => useMapStore.getState().map
const passos = (): number => useMapStore.getState().past.length
function celula([x, y]: Lugar): number {
  const caverna = cavernaDoPiso(agora(), 0)
  return caverna === undefined ? SEM : celulaEm(lerBlocos(caverna.blocos), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
}

async function abre(map: MapData): Promise<void> {
  useFerramentaDaCaverna.setState({ modo: 'cavar', pincel: 3, colunas: 'nenhuma', tunel: 2.5, encheOVazio: true, casca: 3, irregular: 1, recado: '', riscando: false, escolhida: false })
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: 'caverna', camera: { x: 0, y: 0, scale: 1 } })
  await monta()
}

it('no mapa vazio a rocha nasce inteira e abre sob o mouse; Alt enche, Esc desiste e cada traço é um Ctrl+Z', async () => {
  await abre(createEmptyMap('m_caverna', 'Caverna', 36, 20, GRADE))
  const vazio = agora()

  arrasta([[4, 5], [8, 5], [14, 6]], { solta: false })
  // No meio do traço o mapa do mestre ainda não mudou; o Esc deixa tudo como estava.
  expect(agora()).toBe(vazio)
  tecla('Escape')
  ponteiro('pointerup', em([14, 6]))
  expect(agora()).toBe(vazio)
  expect(passos()).toBe(0)

  arrasta([[4, 5], [8, 5], [14, 6]])
  expect([celula([4, 5]), celula([8, 5]), celula([14, 6]), celula([8, 12]), celula([30, 18])]).toEqual([CHAO, CHAO, CHAO, ROCHA, ROCHA])
  expect(passos()).toBe(1)
  // Gravado já no primeiro gesto: o Chão que ele puser depois não fecha a caverna para a ficha.
  expect(agora().offFloor).toBe('free')

  arrasta([[8, 3], [8, 7]], { alt: true })
  expect([celula([4, 5]), celula([8, 5]), celula([14, 6])]).toEqual([CHAO, ROCHA, CHAO])
  expect(passos()).toBe(2)

  act(() => useMapStore.getState().undo())
  expect(celula([8, 5])).toBe(CHAO)

  tecla('3', 'Digit3')
  expect(useFerramentaDaCaverna.getState().modo).toBe('encher')
  tecla(']', 'BracketRight')
  expect(useFerramentaDaCaverna.getState().pincel).toBe(3.5)
  arrasta([[13, 6], [15, 6]])
  expect([celula([14, 6]), celula([8, 5])]).toEqual([ROCHA, CHAO])

  act(() => useMapStore.getState().undo())
  act(() => useMapStore.getState().undo())
  expect(cavernaDoPiso(agora(), 0)).toBeUndefined()

  // Salão à mão e túnel ponto a ponto, com o Enter no fim.
  tecla('4', 'Digit4')
  arrasta([[4, 4], [12, 4], [12, 12], [4, 12], [4, 5]])
  tecla('5', 'Digit5')
  clica(em([10, 8]))
  clica(em([20, 9]))
  clica(em([28, 8]))
  expect(useFerramentaDaCaverna.getState().riscando).toBe(true)
  tecla('Enter')
  expect([celula([8, 8]), celula([20, 9]), celula([28, 8]), celula([20, 14])]).toEqual([CHAO, CHAO, CHAO, ROCHA])
  expect(passos()).toBe(2)

  // O pincel fino abre uma fresta, e o aviso diz o que a ficha faz nela.
  for (const [pincel, y] of [[1, 16], [0.5, 18]]) {
    act(() => useFerramentaDaCaverna.setState({ modo: 'cavar', pincel }))
    arrasta([[6, y], [16, y]])
    expect(useFerramentaDaCaverna.getState().recado).toContain('A ficha passa')
    const naFresta: MapData = { ...agora(), tokens: [{ id: 'ana', characterId: null, name: 'Ana', ...em([6, y]), size: 1, image: null }] }
    expect(validateTokenMove(naFresta, { playerId: 'p1', tokenId: 'ana', ...em([16, y]) }, { p1: ['ana'] }).ok, `pincel ${pincel}`).toBe(true)
  }
})

it('com um mapa já começado, a rocha nasce só em volta e nada do que o mestre pôs sai do lugar', async () => {
  const chao: FloorPiece = { id: 'patio', shape: { kind: 'rect', cx: 6 * GRADE, cy: 10 * GRADE, w: 8 * GRADE, h: 8 * GRADE }, op: 'add', modifiers: {}, material: 'grama' }
  const sala: Region = { id: 'sala', tag: '', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: '' }, points: [[24, 4], [32, 4], [32, 12], [24, 12]].map(([x, y]) => ({ x: x * GRADE, y: y * GRADE })) }
  const comecado: MapData = { ...createEmptyMap('m_comecado', 'Começado', 36, 20, GRADE), floor: [chao], regions: [sala] }
  await abre(comecado)

  // Do pátio até a sala, por fora dos dois.
  arrasta([[6, 10], [16, 10], [28, 8]])
  expect(agora().floor).toEqual(comecado.floor)
  expect(agora().regions).toEqual(comecado.regions)
  expect([celula([6, 10]), celula([16, 10]), celula([16, 12.5]), celula([28, 8]), celula([16, 18])]).toEqual([SEM, CHAO, ROCHA, SEM, SEM])

  // A borracha que começa na rocha tira só caverna; a que começa no pátio não encosta nela.
  act(() => useMapStore.getState().setActiveTool('eraser'))
  arrasta([[14, 10], [16, 10]])
  expect(celula([15, 10])).toBe(SEM)
  expect(celula([20, 9.500])).toBe(CHAO)
  expect(passos()).toBe(2)
  const guardada = cavernaDoPiso(agora(), 0)
  arrasta([[6, 10], [8, 10]])
  expect(cavernaDoPiso(agora(), 0)).toEqual(guardada)
  expect(agora().regions).toEqual(comecado.regions)

  // O clique na rocha escolhe a caverna; Delete tira a do andar e um Ctrl+Z a traz de volta.
  act(() => useMapStore.getState().setActiveTool('select'))
  clica(em([20, 7]))
  expect(celula([20, 7])).toBe(ROCHA)
  expect(useFerramentaDaCaverna.getState().escolhida).toBe(true)
  tecla('Delete')
  expect(cavernaDoPiso(agora(), 0)).toBeUndefined()
  expect(agora().regions).toEqual(comecado.regions)
  act(() => useMapStore.getState().undo())
  expect(cavernaDoPiso(agora(), 0)).toEqual(guardada)

  // Com o cadeado no Terreno, nada cava.
  act(() => useMapStore.setState({ map: { ...agora(), lockedLayers: ['terreno'] }, activeTool: 'caverna' }))
  const travado = agora()
  arrasta([[18, 15], [22, 15]])
  expect(agora()).toBe(travado)
})

it('num mapa forrado de Chão, a borracha e o clique pegam a caverna que está por cima, e a ficha pode entrar nela', async () => {
  const forro: FloorPiece = { id: 'forro', shape: { kind: 'rect', cx: 18 * GRADE, cy: 10 * GRADE, w: 36 * GRADE, h: 20 * GRADE }, op: 'add', modifiers: {} }
  const forrado: MapData = { ...createEmptyMap('m_forrado', 'Forrado', 36, 20, GRADE), floor: [forro], offFloor: 'blocked' }
  await abre(forrado)
  arrasta([[6, 10], [16, 10]])
  expect([celula([10, 10]), celula([10, 12.5])]).toEqual([CHAO, ROCHA])
  expect([agora().offFloor, useFerramentaDaCaverna.getState().recado]).toEqual(['free', expect.stringContaining('passou a Livre')])
  // Bloqueado de novo pelo mestre, o gesto seguinte volta a abrir, com o mesmo aviso.
  act(() => useMapStore.setState({ map: { ...agora(), offFloor: 'blocked' } }))
  arrasta([[16, 10], [20, 10]])
  expect([agora().offFloor, useFerramentaDaCaverna.getState().recado]).toEqual(['free', expect.stringContaining('passou a Livre')])

  act(() => useMapStore.getState().setActiveTool('eraser'))
  arrasta([[8, 10], [10, 10]])
  expect([celula([9, 10]), celula([16, 10])]).toEqual([SEM, CHAO])
  expect(agora().floor).toEqual([forro])

  act(() => useMapStore.getState().setActiveTool('select'))
  clica(em([16, 12.5]))
  expect(useMapStore.getState().selection).toEqual([])
  expect(useFerramentaDaCaverna.getState().escolhida).toBe(true)
  tecla('Delete')
  expect(cavernaDoPiso(agora(), 0)).toBeUndefined()
  expect(agora().floor).toEqual([forro])
  // Sem caverna por cima, o clique volta a ser do Chão.
  clica(em([16, 12.5]))
  expect(useMapStore.getState().selection).toEqual([{ kind: 'floor', id: 'forro' }])
})
