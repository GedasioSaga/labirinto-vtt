import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { aguaNoPonto } from '../lib/agua/forma'
import { CELULAS, CHAO, SEM, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { cavernaDoPiso } from '../regras/caverna/noMapa'
import { useFerramentaDaCaverna } from '../stores/ferramentaDaCaverna'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { Agua, MapData, Prop } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * ÁGUA, LUZ E APAGAR com a ferramenta Caverna na mão, com o PixiCanvas montado e só por gesto: as teclas 9, L e X, pintar água que cava,
 * Alt, um Ctrl+Z por gesto, a tocha que encosta e gira com a rocha, o clique que escolhe para o cartão, e o Apagar que só leva o que a
 * Caverna pôs. Mesmo arranjo sem navegador de `PixiCanvas.caverna.test.tsx`.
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

const aguas = (): readonly Agua[] => agora().aguas ?? []
const luzes = (): readonly Prop[] => agora().props.filter((p) => p.daCaverna === true)
const giroDe = ({ rotation }: Prop): number => ((rotation ?? 0) + 360) % 360

it('9 pinta água que cava e molha, Alt tira, L põe a tocha virada para a rocha, X só leva o que a Caverna pôs', async () => {
  await abre(createEmptyMap('m_agua', 'Caverna', 36, 20, GRADE))
  const deFora = vi.fn()
  window.addEventListener('keydown', deFora)
  arrasta([[5, 5], [14, 5]])
  expect(passos()).toBe(1)

  // A água no chão aberto não cava; a que começa na pedra cava e molha, tudo num passo só.
  tecla('9', 'Digit9')
  expect(useFerramentaDaCaverna.getState().modo).toBe('agua')
  arrasta([[5, 5], [7, 5]])
  expect([aguas().length, aguas()[0]?.daCaverna, aguas()[0]?.tipo, passos()]).toEqual([1, true, 'lago', 2])
  arrasta([[20, 14], [24, 14]])
  expect([aguas().length, celula([20, 14]), celula([24, 14]), passos()]).toEqual([2, CHAO, CHAO, 3])
  arrasta([[17, 14], [27, 14]], { alt: true })
  expect([aguas().length, celula([22, 14]), passos()]).toEqual([1, CHAO, 4])
  act(() => useMapStore.getState().undo())
  expect(aguas().length).toBe(2)

  // O clique parado numa água a escolhe para o cartão, e não pinta nada.
  clica(em([6, 5]))
  expect([useFerramentaDaCaverna.getState().tocada, passos()]).toEqual([{ que: 'agua', id: aguas()[0].id }, 3])

  // A tocha encosta na beira de cima virada para um lado, e na de baixo, para o outro; no meio do salão, nasce de pé.
  tecla('l', 'KeyL')
  expect(useFerramentaDaCaverna.getState().modo).toBe('luz')
  for (const lugar of [[12, 3.9], [12, 6.1], [10.5, 5]] satisfies Lugar[]) clica(em(lugar))
  const [emCima, embaixo, noMeio] = luzes()
  expect([emCima.mobilia, embaixo.mobilia, noMeio.mobilia, passos()]).toEqual(['tochaDeParede', 'tochaDeParede', 'tochaDePe', 6])
  expect(Math.abs(Math.abs(giroDe(emCima) - giroDe(embaixo)) - 180)).toBeLessThan(40)
  expect([emCima.y < 4.2 * GRADE, embaixo.y > 5.8 * GRADE]).toEqual([true, true])

  // O Apagar: a rocha, o chão, a água da outra ferramenta e o objeto comum ficam; o arrasto inteiro é um passo só.
  const mesa = criarMovel('mesa', em([9, 6]), GRADE, 'mesa-de-fora')
  const lagoDeFora: Agua = { id: 'lago-de-fora', tipo: 'lago', cor: '#3f7f8f', pontos: [em([12.5, 4.5]), em([13.5, 4.5]), em([13.5, 5.5]), em([12.5, 5.5])] }
  expect(aguaNoPonto([lagoDeFora], GRADE, em([13, 5]).x, em([13, 5]).y)).toBe(lagoDeFora)
  act(() => useMapStore.setState({ map: { ...agora(), props: [...agora().props, mesa], aguas: [...aguas(), lagoDeFora] } }))
  tecla('x', 'KeyX')
  expect([useFerramentaDaCaverna.getState().modo, deFora.mock.calls.length]).toEqual(['apagar', 0])
  clica(em([9, 6]))
  clica(em([13, 5]))
  clica(em([18, 9]))
  expect(passos()).toBe(6)
  expect(useFerramentaDaCaverna.getState().recado).not.toBe('')
  // Trocar de cena leva o recado do gesto que ficou para trás.
  const daqui = agora()
  act(() => useMapStore.setState({ map: createEmptyMap('m_outra', 'Outra', 36, 20, GRADE) }))
  expect(useFerramentaDaCaverna.getState().recado).toBe('')
  act(() => useMapStore.setState({ map: daqui }))
  arrasta([[12, 3.9], [12, 6.1], [10.5, 5], [6, 5]])
  expect([luzes().length, aguas().map((a) => a.id).includes('lago-de-fora'), aguas().length, agora().props.map((p) => p.id), passos()]).toEqual([0, true, 2, ['mesa-de-fora'], 7])
  act(() => useMapStore.getState().undo())
  expect([luzes().length, aguas().length]).toEqual([3, 3])
  window.removeEventListener('keydown', deFora)
})
