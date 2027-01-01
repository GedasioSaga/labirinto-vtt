import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { FichaDaCaverna } from '../components/caverna/FichaDaCaverna'
import { createEmptyMap } from '../lib/mapFactory'
import { ALTO, CELULAS, CHAO, ROCHA, SEM, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { DO_SORTEIO, POUCOS, TIRADO } from '../regras/caverna/enfeites'
import { cavernaDoPiso } from '../regras/caverna/noMapa'
import { fazerACavernaPronta } from '../stores/cavernaPronta'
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

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }, alt = false, shift = false): void {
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

function clica(mundo: { x: number; y: number }): void {
  ponteiro('pointerdown', mundo)
  ponteiro('pointerup', mundo)
}

type Lugar = readonly [number, number]
const em = ([x, y]: Lugar): { x: number; y: number } => ({ x: x * GRADE, y: y * GRADE })

function arrasta(pontos: readonly Lugar[], { alt = false, shift = false } = {}): void {
  ponteiro('pointerdown', em(pontos[0]), alt, shift)
  for (const p of pontos) ponteiro('pointermove', em(p), alt, shift)
  ponteiro('pointerup', em(pontos[pontos.length - 1]), alt, shift)
}

function tecla(key: string, code = key): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code, bubbles: true }))
  })
}

function clicaNoCartao(texto: string): void {
  const botao = [...raiz.querySelectorAll('button')].find((b) => b.textContent === texto || b.getAttribute('aria-label') === texto)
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

const titulo = (): string => raiz.querySelector('.lb-cidade-topo h2')?.textContent ?? ''
const desfaz = (): void => act(() => useMapStore.getState().undo())

it('o clique escolhe o salão em qualquer modo; levar, aumentar, trancar, copiar e apagar são um Ctrl+Z cada, e desfazer tudo volta ao começo', async () => {
  await abre(createEmptyMap('m_salao', 'Caverna', 60, 30, GRADE))
  tecla('4', 'Digit4')
  clicaNoCartao('Retângulo')
  arrasta([[5, 5], [13, 11]])
  const feito = agora()
  expect([celula([9, 8]), celula([5.25, 5.25]), celula([15, 8]), passos()]).toEqual([CHAO, CHAO, ROCHA, 1])
  // No Cavar, parado é clique; o card passa a ser o dele.
  tecla('2', 'Digit2')
  clica(em([9, 8]))
  expect([titulo(), passos()]).toEqual(['Salão', 1])
  clicaNoCartao('Mover')
  arrasta([[9, 8], [12, 8], [19, 8]])
  expect([celula([6, 8]), celula([16, 8]), celula([22.5, 8]), titulo(), passos()]).toEqual([ROCHA, CHAO, CHAO, 'Salão', 2])
  clicaNoCartao('Aumentar')
  arrasta([[23, 8], [27, 8]])
  expect([celula([27, 8]), titulo(), passos()]).toEqual([CHAO, 'Salão', 3])
  // Trancado, nem o Encher nem a mão mudam nada nele.
  liga('Trancar')
  tecla('3', 'Digit3')
  arrasta([[14, 4], [24, 8]])
  expect([celula([19, 8]), celula([24, 8])]).toEqual([CHAO, CHAO])
  clica(em([19, 8]))
  tecla('Delete')
  expect(celula([19, 8])).toBe(CHAO)
  liga('Trancar')
  const antesDaCopia = passos()
  clicaNoCartao('Copiar')
  expect([celula([19, 8]), celula([35, 8]), passos()]).toEqual([CHAO, CHAO, antesDaCopia + 1])
  tecla('Delete')
  expect([celula([19, 8]), celula([35, 8]), passos()]).toEqual([CHAO, ROCHA, antesDaCopia + 2])
  // Numa de dois quadrados, um décimo não chega a uma célula: Maior e Menor andam ao menos uma de cada lado.
  tecla('2', 'Digit2')
  clicaNoCartao('Retângulo')
  arrasta([[40, 20], [42, 22]])
  tecla('1', 'Digit1')
  clica(em([41, 21]))
  const naPonta = (): number[] => [celula([42.25, 21]), celula([41, 19.75]), celula([42.75, 21])]
  expect(naPonta()).toEqual([ROCHA, ROCHA, ROCHA])
  clicaNoCartao('Maior')
  expect(naPonta()).toEqual([CHAO, CHAO, ROCHA])
  clicaNoCartao('Menor')
  expect(naPonta()).toEqual([ROCHA, ROCHA, ROCHA])
  while (passos() > 1) desfaz()
  expect(agora().cavernas).toEqual(feito.cavernas)
})

it('o Cavar por círculo, com Shift, e por polígono; trocar por uma pronta guardando deixa o que é do mestre, e "trocar tudo", só o trancado', async () => {
  await abre(createEmptyMap('m_formas', 'Caverna', 150, 120, GRADE))
  clicaNoCartao('Círculo')
  arrasta([[5, 5], [13, 9]], { shift: true })
  // Com Shift a altura acompanha a largura: o fundo da roda passa do fim do gesto, e o canto fica de pedra.
  expect([celula([9, 9]), celula([9, 12]), celula([5.5, 5.5]), passos()]).toEqual([CHAO, CHAO, ROCHA, 1])
  clicaNoCartao('Polígono')
  for (const canto of [[60, 5], [70, 5], [65, 14]] as const) clica(em(canto)) // as const: três lugares, e não listas de qualquer tamanho
  tecla('Enter')
  expect([celula([65, 8]), celula([61, 13]), passos()]).toEqual([CHAO, ROCHA, 2])
  await act(() => fazerACavernaPronta('toca', { semente: 4, trocar: true, guardar: true }))
  expect([celula([9, 9]), celula([65, 8]), cavernaDoPiso(agora(), 0)?.pronta?.semente]).toEqual([CHAO, CHAO, 4])
  // O canto do mapa, onde a toca não chega: o que ele cavou lá só fica se estiver trancado.
  tecla('4', 'Digit4')
  clicaNoCartao('Retângulo')
  arrasta([[2, 112], [8, 118]])
  tecla('1', 'Digit1')
  clica(em([5, 115]))
  liga('Trancar')
  tecla('2', 'Digit2')
  clicaNoCartao('Retângulo')
  expect(celula([15, 115])).toBe(ROCHA)
  arrasta([[12, 112], [18, 118]])
  await act(() => fazerACavernaPronta('toca', { semente: 9, trocar: true, guardar: true }))
  expect([celula([5, 115]), celula([15, 115]), cavernaDoPiso(agora(), 0)?.partes?.some((p) => p.trancada)]).toEqual([CHAO, CHAO, true])
  await act(() => fazerACavernaPronta('toca', { semente: 11, trocar: true }))
  expect([celula([5, 115]), celula([15, 115])]).toEqual([CHAO, ROCHA])
  // Cinco cavernas prontas inteiras no mapa de 150 quadrados.
}, 40_000)
