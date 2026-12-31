import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { FichaDaCaverna } from '../components/caverna/FichaDaCaverna'
import { createEmptyMap } from '../lib/mapFactory'
import { ALTO, CELULAS, CHAO, ROCHA, SEM, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { DO_SORTEIO, POUCOS, TIRADO } from '../regras/caverna/enfeites'
import { cavernaDoPiso } from '../regras/caverna/noMapa'
import { useFerramentaDaCaverna } from '../stores/ferramentaDaCaverna'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import type { EnfeiteDaCaverna } from '../types/mapa/caverna'
import { PixiCanvas } from './PixiCanvas'

/**
 * A CAVERNA QUE SE MUDA DEPOIS DE FEITA, com o PixiCanvas montado e só por gesto: a chave da rocha do mapa vazio, o pincel de plantas e pedras e
 * a parte escolhida com um clique. Mesmo arranjo sem navegador de `PixiCanvas.cavernaNiveis.test.tsx`.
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

/** Monta o canvas com o cartão da Caverna ao lado e espera o `setup` assíncrono chegar até o fim (o canvas anexado ao contêiner). */
async function monta(): Promise<void> {
  const exportador = vi.fn()
  await act(async () => {
    root.render(<><PixiCanvas onImageExporterChange={exportador} /><FichaDaCaverna /></>)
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

function clicaNoCartao(texto: string): void {
  const botao = [...raiz.querySelectorAll('button')].find((b) => b.textContent === texto)
  if (botao === undefined) throw new Error(`o cartão não tem o botão "${texto}"`)
  act(() => botao.click())
}

const agora = (): MapData => useMapStore.getState().map
const passos = (): number => useMapStore.getState().past.length
function celula([x, y]: Lugar): number {
  const caverna = cavernaDoPiso(agora(), 0)
  return caverna === undefined ? SEM : celulaEm(lerBlocos(caverna.blocos), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
}

async function abre(map: MapData): Promise<void> {
  useFerramentaDaCaverna.setState({ modo: 'cavar', pincel: 3, colunas: 'nenhuma', tunel: 2.5, encheOVazio: true, casca: 2, irregular: 0, recado: '', riscando: false, escolhida: false })
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: 'caverna', camera: { x: 0, y: 0, scale: 1 } })
  await monta()
}

function liga(nome: string): void {
  const chave = [...raiz.querySelectorAll('label')].find((l) => l.textContent === nome)?.querySelector('input')
  if (chave === null || chave === undefined) throw new Error(`o cartão não tem a chave "${nome}"`)
  act(() => chave.click())
}

/** Quantas marcas há em volta do ponto, por tipo. */
const marcas = (que: EnfeiteDaCaverna, [x, y]: Lugar): number => celulaEm(lerBlocos(cavernaDoPiso(agora(), 0)?.enfeites?.[que] ?? [], DO_SORTEIO), Math.floor(x * CELULAS), Math.floor(y * CELULAS))

it('a chave desligada deixa o mapa vazio como está, no modo Níveis também; ligada e desligada depois, é um Ctrl+Z para cada lado', async () => {
  await abre(createEmptyMap('m_chave', 'Campo', 40, 24, GRADE))
  tecla('6', 'Digit6')
  liga('Encher o mapa de rocha ao começar')
  arrasta([[10, 12], [20, 12]])
  expect([celula([15, 12]), celula([15, 15]), celula([15, 20]), celula([35, 4]), passos()]).toEqual([ALTO, ROCHA, SEM, SEM, 1])
  // Mais traços seguem a mesma escolha, e trocar depois não mexe no que está aberto.
  liga('Rocha no mapa todo')
  expect([celula([15, 12]), celula([35, 4]), passos()]).toEqual([ALTO, ROCHA, 2])
  liga('Rocha no mapa todo')
  expect([celula([15, 12]), celula([15, 15]), celula([35, 4]), passos()]).toEqual([ALTO, ROCHA, SEM, 3])
  act(() => useMapStore.getState().undo())
  expect([celula([35, 4]), passos()]).toEqual([ROCHA, 2])
  act(() => useMapStore.getState().undo())
  expect([celula([15, 15]), celula([35, 4]), passos()]).toEqual([ROCHA, SEM, 1])
})

it('P tira só o que está marcado, Alt põe, a chave de cada tipo vai a zero e volta, e outro sorteio não traz de volta o que saiu', async () => {
  await abre(createEmptyMap('m_chao', 'Caverna', 40, 24, GRADE))
  arrasta([[6, 12], [30, 12]])
  tecla('p', 'KeyP')
  expect(useFerramentaDaCaverna.getState().modo).toBe('enfeites')
  clicaNoCartao('Pedras')
  arrasta([[10, 12], [14, 12]])
  arrasta([[20, 12], [24, 12]], { alt: true })
  expect([marcas('plantas', [12, 12]), marcas('pedras', [12, 12]), celula([12, 12]), passos()]).toEqual([TIRADO, DO_SORTEIO, CHAO, 3])
  expect([20.5, 21.5, 22.5, 23.5].flatMap((x) => [11.5, 12.5].map((y) => Math.max(marcas('plantas', [x, y]), marcas('cogumelos', [x, y]), marcas('estalagmites', [x, y]))))).toContain(POUCOS)
  liga('Pedras')
  expect([cavernaDoPiso(agora(), 0)?.aparencia.pedras, passos()]).toEqual([0, 4])
  liga('Pedras')
  expect(cavernaDoPiso(agora(), 0)?.aparencia.pedras).toBeGreaterThan(0)
  clicaNoCartao('Sorteio novo')
  expect(marcas('plantas', [12, 12])).toBe(TIRADO)
  for (let k = passos(); k > 1; k -= 1) act(() => useMapStore.getState().undo())
  expect(cavernaDoPiso(agora(), 0)?.enfeites).toBeUndefined()
})
