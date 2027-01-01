import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { casasDoTipo } from '../regras/soltas/noMapa'
import { useFerramentaDoRelevo } from '../stores/ferramentaDoRelevo'
import { useMapStore } from '../stores/mapStore'
import { mudarSolta, useSoltaEscolhida } from '../stores/soltaEscolhida'
import { useToastStore } from '../stores/toastStore'
import type { Carimbo, MapData } from '../types/map'
import { PixiCanvas } from './PixiCanvas'
import { comMontanha, comSaloes, esperada, pegaveisDaCaverna, plantasDoRelevo } from './soltas/soltas.testkit'

/**
 * UMA PLANTA DE CADA VEZ, com o PixiCanvas montado e só por gesto: com a seta o aperto a pega e o arrasto a leva; com o Relevo na mão o clique a
 * escolhe, o arrasto leva a escolhida e o segundo clique passa para a montanha. Um Ctrl+Z por gesto. Mesmo arranjo de `PixiCanvas.relevoEditar.test.tsx`.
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
/** O pintor é grande: na máquina carregada, carregá-lo passa dos 10 s que o vitest dá a um `afterEach`. */
const ESPERA_DO_PINTOR_MS = 60_000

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
  // Sem worker, a página carrega o pintor do relevo por conta própria: acabar antes de ele chegar deixa um erro solto na rodada inteira.
  await vi.dynamicImportSettled()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
}, ESPERA_DO_PINTOR_MS)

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
const desfaz = (): void => act(() => useMapStore.getState().undo())
const mexidas = (): readonly Carimbo[] => agora().carimbos ?? []
const natural = (): string | undefined => useSoltaEscolhida.getState().natural?.tipo

async function abre(map: MapData, ferramenta: 'select' | 'relevo'): Promise<void> {
  useFerramentaDoRelevo.setState({ ...useFerramentaDoRelevo.getInitialState(), modo: 'mover' })
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: ferramenta, camera: { x: 0, y: 0, scale: 1 } })
  await monta()
}

it('com a seta, arrastar a árvore leva só ela num Ctrl+Z, Esc no meio desiste, e Delete e Ctrl+D valem para a escolhida', async () => {
  const pronta = comMontanha({ ...createEmptyMap('m_uma', 'Serra', 60, 44, GRADE), offFloor: 'free' }, [28, 22])
  await abre(pronta, 'select')
  const antes = plantasDoRelevo(pronta)
  const alvo = antes.find((e) => e.nome.startsWith('copa') && antes.every((b) => b === e || Math.hypot(e.x - b.x, e.y - b.y) > 1.2))
  if (alvo === undefined) throw new Error('esperava uma árvore sozinha')
  const { tipo } = esperada(pronta, [alvo.x, alvo.y])
  const la: Lugar = [alvo.x + 5, alvo.y + 2]

  arrasta([[alvo.x, alvo.y], la], { solta: false })
  expect([natural(), agora()]).toEqual([tipo, pronta])
  tecla('Escape')
  ponteiro('pointerup', em(la))
  expect([mexidas(), passos()]).toEqual([[], 0])

  arrasta([[alvo.x, alvo.y], la])
  const [levada] = mexidas()
  expect([levada.tipo, passos(), useMapStore.getState().selection]).toEqual([tipo, 1, [{ kind: 'carimbo', id: levada.id }]])
  expect(Math.hypot(levada.x / GRADE - la[0], levada.y / GRADE - la[1])).toBeLessThan(0.01)
  expect(levada.tamanho).toBeCloseTo(casasDoTipo(tipo) * alvo.tam * GRADE)
  expect(plantasDoRelevo(agora())).toEqual(antes.filter((e) => e !== alvo))
  desfaz()
  expect(agora()).toEqual(pronta)

  clica([alvo.x, alvo.y])
  expect([natural(), passos()]).toEqual([tipo, 0])
  tecla('d', 'KeyD', { ctrlKey: true })
  expect([mexidas().length, plantasDoRelevo(agora()), passos()]).toEqual([1, antes, 1])
  desfaz()
  clica([alvo.x, alvo.y])
  tecla('Delete')
  expect([mexidas(), plantasDoRelevo(agora()), passos()]).toEqual([[], antes.filter((e) => e !== alvo), 1])

  // Na caverna, a mesma seta.
  const mina = comSaloes(GRADE, [[14, 9]])
  act(() => useMapStore.setState({ map: mina, selection: [], past: [], future: [] }))
  const [primeiro] = pegaveisDaCaverna(mina)
  clica([primeiro.x, primeiro.y])
  const daCaverna = natural()
  expect(daCaverna).toMatch(/^solta-[cp]-/)
  act(() => void mudarSolta({ vezes: 1.5 }))
  expect([mexidas().map((c) => c.tipo), passos()]).toEqual([[daCaverna], 1])
}, ESPERA_DO_PINTOR_MS)

it('com o Relevo na mão, o clique escolhe a árvore, o arrasto leva a escolhida, e o segundo clique passa para a montanha', async () => {
  const pronta = comMontanha({ ...createEmptyMap('m_uma', 'Serra', 60, 44, GRADE), offFloor: 'free' }, [28, 22])
  await abre(pronta, 'relevo')
  const alvo = plantasDoRelevo(pronta).find((e) => e.nome.startsWith('copa') && Math.hypot(e.x - 28, e.y - 22) < 7)
  if (alvo === undefined) throw new Error('esperava uma árvore em cima da montanha')
  const onde: Lugar = [alvo.x, alvo.y]
  const { tipo } = esperada(pronta, onde)
  const escolhida = (): string | null => useFerramentaDoRelevo.getState().escolhido

  clica(onde)
  expect([natural(), escolhida(), agora()]).toEqual([tipo, null, pronta])
  clica(onde)
  expect([natural(), escolhida(), agora()]).toEqual([undefined, '1', pronta])
  clica(onde)
  expect([natural(), escolhida()]).toEqual([tipo, null])
  arrasta([onde, [alvo.x + 1, alvo.y], [alvo.x + 3, alvo.y + 1]])
  expect([mexidas().map((c) => c.tipo), passos()]).toEqual([[tipo], 1])
  expect(agora().alturas?.[0]?.formas).toEqual(pronta.alturas?.[0]?.formas)
}, ESPERA_DO_PINTOR_MS)
