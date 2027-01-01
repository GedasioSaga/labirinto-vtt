import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { FichaDaCaverna } from '../components/caverna/FichaDaCaverna'
import { createEmptyMap } from '../lib/mapFactory'
import { encher } from '../regras/caverna/gestos'
import { ABISMO, ALTO, CELULAS, CHAO, ROCHA, SEM, celulaEm, lerBlocos } from '../regras/caverna/malha'
import { ligacoesDoPiso } from '../regras/caverna/ligacoes'
import { aparenciaNova, cavernaDoPiso, cenaDaCaverna } from '../regras/caverna/noMapa'
import { ESCOLHAS_DE_FABRICA } from '../regras/caverna/pronta/escolhas'
import { fazerACavernaPronta, outraCavernaPronta, useCavernaPronta } from '../stores/cavernaPronta'
import { useFerramentaDaCaverna } from '../stores/ferramentaDaCaverna'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData, Token } from '../types/map'
import { cavernaDoMapa } from './caverna/cavernaDoMapa'
import { PixiCanvas } from './PixiCanvas'

/**
 * NÍVEIS, ABISMO E PONTE com a ferramenta Caverna na mão, com o PixiCanvas montado e só por gesto: as teclas 6, 7 e 8, Alt, Esc, um Ctrl+Z
 * por gesto, a ponte recusada com o motivo, e a que perde o chão saindo no mesmo gesto. Mesmo arranjo sem navegador de
 * `PixiCanvas.caverna.test.tsx`.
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
  useFerramentaDaCaverna.setState({ modo: 'cavar', pincel: 3, colunas: 'nenhuma', tunel: 2.5, encheOVazio: true, casca: 3, irregular: 1, recado: '', riscando: false, escolhida: false })
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: 'caverna', camera: { x: 0, y: 0, scale: 1 } })
  await monta()
}

const pontes = (): readonly string[] => ligacoesDoPiso(agora(), 0).map((l) => l.que)
const recado = (): string => useFerramentaDaCaverna.getState().recado

it('6 levanta o chão, 7 abre o abismo desviando das fichas, 8 liga as pontas; Alt volta, Esc desiste, e a ponte sem chão sai com o gesto', async () => {
  await abre(createEmptyMap('m_niveis', 'Caverna', 36, 20, GRADE))
  act(() => useFerramentaDaCaverna.setState({ pincel: 6 }))
  arrasta([[6, 10], [30, 10]])
  act(() => useFerramentaDaCaverna.setState({ pincel: 3 }))
  expect([celula([9, 10]), passos()]).toEqual([CHAO, 1])

  // Níveis: no chão aberto o traço levanta, sem cavar a rocha do lado; com Alt, volta ao chão.
  tecla('6', 'Digit6')
  expect(useFerramentaDaCaverna.getState().modo).toBe('niveis')
  arrasta([[8, 10], [10, 10]])
  arrasta([[9, 12], [9, 16]])
  expect([celula([9, 10]), celula([9, 16]), passos()]).toEqual([ALTO, ROCHA, 3])
  arrasta([[9, 12], [9, 16]], { alt: true })
  arrasta([[7, 10], [11, 10]], { alt: true })
  expect([celula([9, 10]), passos()]).toEqual([CHAO, 5])
  act(() => useMapStore.getState().undo())
  expect(celula([9, 10])).toBe(ALTO)

  // Abismo: a ficha que está no caminho continua com chão.
  const ficha: Token = { id: 'f', characterId: null, name: 'Ana', ...em([18.5, 11.5]), size: 1, image: null }
  act(() => useMapStore.setState({ map: { ...agora(), tokens: [ficha] } }))
  tecla('7', 'Digit7')
  arrasta([[18.5, 6], [18.5, 14]])
  expect([celula([18.5, 8]), celula([18.5, 11.5]), passos()]).toEqual([ABISMO, CHAO, 5])
  act(() => useMapStore.setState({ map: { ...agora(), tokens: [] } }))
  arrasta([[18.5, 10], [18.5, 13]])
  expect([celula([18.5, 11.5]), passos()]).toEqual([ABISMO, 6])

  // Ponte: puxando, ou com um clique em cada ponta; Esc larga a que está pela metade. No chão liso não há o que atravessar.
  tecla('8', 'Digit8')
  arrasta([[15.5, 10], [21.5, 10]])
  expect([pontes(), useFerramentaDaCaverna.getState().tocada, passos()]).toEqual([['madeira'], { que: 'ligacao', id: 'c1' }, 7])
  clica(em([15.5, 8.5]))
  expect(useFerramentaDaCaverna.getState().riscando).toBe(true)
  tecla('Escape')
  expect([useFerramentaDaCaverna.getState().riscando, pontes().length]).toEqual([false, 1])
  act(() => useFerramentaDaCaverna.getState().setTipoDeLigacao('corda'))
  clica(em([15.5, 12]))
  clica(em([21.5, 12]))
  expect([pontes(), passos()]).toEqual([['madeira', 'corda'], 8])
  arrasta([[23, 10], [28, 10]])
  expect([pontes().length, passos(), recado() === '']).toEqual([2, 8, false])

  // Encher debaixo de uma ponta leva a ponte junto, no mesmo passo; o Ctrl+Z traz as duas coisas.
  tecla('3', 'Digit3')
  arrasta([[14.5, 8], [14.5, 9]])
  expect([pontes(), passos(), recado() === '']).toEqual([['corda'], 9, false])
  act(() => useMapStore.getState().undo())
  expect([pontes(), celula([14.5, 9.5])]).toEqual([['madeira', 'corda'], CHAO])
  tecla('x', 'KeyX')
  clica(em([18.5, 12]))
  expect(pontes()).toEqual(['madeira'])

  // O cartão da ponte escolhida apaga só ela, num passo só.
  tecla('8', 'Digit8')
  clica(em([18.5, 10]))
  const antesDoBotao = passos()
  clicaNoCartao('Apagar esta passagem')
  expect([pontes(), passos() - antesDoBotao]).toEqual([[], 1])
  act(() => useMapStore.getState().undo())
  expect(pontes()).toEqual(['madeira'])

  // O chão também muda por outra ferramenta: a Sala em cima do abismo tira o vão, e a ponte sai no mesmo passo, com o aviso, posta ou arrastada até lá.
  const comSala = (map: MapData): MapData => ({ ...map, regions: [{ id: 'sala', points: ([[14, 5], [23, 5], [23, 15], [14, 15]] satisfies Lugar[]).map(em), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Posto' } }] })
  const avisouDaPonte = (): boolean => useToastStore.getState().toasts.some((t) => t.text.includes('ponte de madeira'))
  const antes = agora()
  const poe = (): void => comSala(antes).regions.forEach((r) => useMapStore.getState().addRegion(r))
  const arrastaAte = (): void => {
    useMapStore.setState({ map: comSala(antes) })
    useMapStore.getState().commitDragHistory(antes)
  }
  for (const leva of [poe, arrastaAte]) {
    useToastStore.setState({ toasts: [] })
    const eram = passos()
    act(leva)
    expect([pontes(), passos() - eram, avisouDaPonte()], leva.name).toEqual([[], 1, true])
    act(() => useMapStore.getState().undo())
    expect(pontes()).toEqual(['madeira'])
  }

  // O mapa menor não apaga nada: a ponte que a borda corta some da tela, continua guardada depois de outro gesto e volta com o tamanho.
  const naTelaDoMestre = (): number | undefined => cavernaDoMapa(agora(), 0)?.passagens.length
  act(() => useMapStore.getState().setMapSize(18, 20))
  expect([pontes(), naTelaDoMestre()]).toEqual([['madeira'], 0])
  tecla('3', 'Digit3')
  arrasta([[7, 8], [8, 8]])
  act(() => useMapStore.getState().setMapSize(36, 20))
  expect([pontes(), naTelaDoMestre()]).toEqual([['madeira'], 1])
}, 30_000)

it('o botão da pronta: caverna, água e objetos num Ctrl+Z só, o mapa cresce, Outra troca sozinha, a mudada à mão pergunta, e tirar leva o que nasceu com ela', async () => {
  const pronta = () => cavernaDoPiso(agora(), 0)?.pronta
  useMapStore.setState({ map: createEmptyMap('m_pronta', 'Caverna', 36, 20, GRADE), selection: [], past: [], future: [], pisoAtivo: 0 })
  useCavernaPronta.setState({ escolhas: { ...ESCOLHAS_DE_FABRICA, tamanho: 80 }, semente: 7, fazendo: null, pergunta: null })
  await fazerACavernaPronta('cristal')
  expect([agora().width, agora().height, passos(), pronta()?.tipo, pronta()?.semente]).toEqual([80, 60, 1, 'cristal', 7])
  const daPrimeira = agora().props.map((p) => p.id)
  expect([daPrimeira.length > 5, pronta()?.pecas]).toEqual([true, daPrimeira])
  act(() => useMapStore.getState().undo())
  expect([agora().width, agora().props, agora().cavernas]).toEqual([36, [], undefined])
  act(() => useMapStore.getState().redo())

  await outraCavernaPronta('cristal')
  expect([passos(), pronta()?.semente === 7, agora().props.some((p) => daPrimeira.includes(p.id)), useCavernaPronta.getState().pergunta]).toEqual([2, false, false, null])

  // Uma pincelada do mestre em cima dela: agora trocar pede um sim.
  act(() => useMapStore.getState().porNaCaverna(encher(cenaDaCaverna(agora(), 0, { casca: 0, irregular: 0 }), [[20, 20], [60, 40]], 3), { grao: 1, aparencia: aparenciaNova() }))
  expect(passos()).toBe(3)
  await fazerACavernaPronta('toca')
  expect([passos(), pronta()?.tipo, useCavernaPronta.getState().pergunta?.tipo]).toEqual([3, 'cristal', 'toca'])
  await fazerACavernaPronta('toca', { trocar: true })
  expect([passos(), pronta()?.tipo, useCavernaPronta.getState().pergunta]).toEqual([4, 'toca', null])
  act(() => { useMapStore.getState().apagarACaverna() })
  expect([agora().props, agora().aguas, cavernaDoPiso(agora(), 0), agora().width]).toEqual([[], undefined, undefined, 80])
}, 30_000)
