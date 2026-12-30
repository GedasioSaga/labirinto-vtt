import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { comBairro } from '../regras/cidade/cidadeGrande.testkit'
import { N, X, Y } from '../regras/cidade/modelos'
import { useFerramentaDoBairro } from '../stores/ferramentaDoBairro'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { FloorPiece } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * A SELECIONAR NA CIDADE (P45), com o PixiCanvas montado: o clique num telhado pega a casa, e o chão que o mestre pintou
 * embaixo dela não anda nem se apaga. Mesmo arranjo sem navegador de `PixiCanvas.camadaTravada.test.tsx`.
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

/** A grama do mestre, debaixo do bairro inteiro. */
const GRAMA: FloorPiece = { id: 'grama', shape: { kind: 'rect', cx: 24 * GRADE, cy: 20 * GRADE, w: 48 * GRADE, h: 40 * GRADE }, op: 'add', modifiers: {}, material: 'grama' }

it('o clique no telhado pega a casa e só ela, e nem o arrasto nem o Delete tocam na grama', async () => {
  const map = comBairro({ ...createEmptyMap('m_seta', 'Seta', 48, 40, GRADE), floor: [GRAMA] }, [[8, 8], [40, 8], [40, 32], [8, 32]], 7)
  const casa = map.cidade?.casas[0]
  if (casa === undefined) throw new Error('o bairro nasceu sem casa')
  const meio = { x: casa[X] * GRADE, y: casa[Y] * GRADE }
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], activeTool: 'select', camera: { x: 0, y: 0, scale: 1 } })
  await monta()
  const escolhido = () => useFerramentaDoBairro.getState().escolhido

  clica(meio)
  expect(escolhido()).toEqual({ tipo: 'casa', n: casa[N] })
  clica(meio)
  // Um clique a mais não vira o bairro: o Delete levaria todas as casas dele.
  expect(escolhido()).toEqual({ tipo: 'casa', n: casa[N] })

  ponteiro('pointerdown', meio)
  ponteiro('pointermove', { x: meio.x + 3 * GRADE, y: meio.y + 2 * GRADE })
  ponteiro('pointerup', { x: meio.x + 3 * GRADE, y: meio.y + 2 * GRADE })
  expect(useMapStore.getState().map).toBe(map)
  expect(escolhido()).toBeNull()

  useMapStore.getState().setSelection([])
  useFerramentaDoBairro.getState().escolher(null)
  clica(meio)
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
  })
  await vi.waitFor(() => expect(useMapStore.getState().map.cidade?.casas.some((c) => c[N] === casa[N])).toBe(false))
  expect(useMapStore.getState().map.floor.some((p) => p.id === GRAMA.id)).toBe(true)
  // A grama continua à mão pelo vão: fora das casas, o clique é dela.
  clica({ x: 2 * GRADE, y: 2 * GRADE })
  expect(escolhido()).toBeNull()
  expect(useMapStore.getState().selection).toEqual([{ kind: 'floor', id: GRAMA.id }])
})

it('a grama marcada como fundo não vem na mão: o arrasto num canto vazio dela é o laço, e o clique com o Delete não a apaga', async () => {
  const ficha = { id: 'heroi', characterId: null, name: 'Herói', x: 6.5 * GRADE, y: 5.5 * GRADE, size: 1, image: null }
  const map = { ...createEmptyMap('m_laco', 'Laço', 48, 40, GRADE), floor: [{ ...GRAMA, noFundo: true as const }], tokens: [ficha] } // as const: a marca é só `true`
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], activeTool: 'select', camera: { x: 0, y: 0, scale: 1 } })
  await monta()

  ponteiro('pointerdown', { x: 2 * GRADE, y: 2 * GRADE })
  ponteiro('pointermove', { x: 7 * GRADE, y: 6 * GRADE })
  ponteiro('pointermove', { x: 10 * GRADE, y: 9 * GRADE })
  ponteiro('pointerup', { x: 10 * GRADE, y: 9 * GRADE })
  expect(useMapStore.getState().map.floor).toBe(map.floor)
  expect(useMapStore.getState().selection).toEqual([{ kind: 'token', id: 'heroi' }])

  clica({ x: 20 * GRADE, y: 20 * GRADE })
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Delete', bubbles: true }))
  })
  expect([useMapStore.getState().selection, useMapStore.getState().map.floor]).toEqual([[], map.floor])
})
