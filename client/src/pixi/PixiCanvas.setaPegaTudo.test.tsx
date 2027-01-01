import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { buildRectDrawing } from '../lib/drawingFactory'
import { createEmptyMap } from '../lib/mapFactory'
import { CHAO, ROCHA } from '../regras/caverna/malha'
import { celulaDoMapa } from '../regras/caverna/noMapa'
import { ehDoBairro } from '../regras/construtor/genteNaRua'
import { ehGenteDoBairro } from '../regras/populacao/rua/doBairro'
import { manchaDasCasas } from '../regras/populacao/rua/mancha'
import { meioDaForma } from '../regras/relevo/aMao/editar'
import { useFerramentaDaCaverna } from '../stores/ferramentaDaCaverna'
import { useFerramentaDoRelevo } from '../stores/ferramentaDoRelevo'
import { useManchaEscolhida } from '../stores/manchaEscolhida'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import type { AreaDeGente } from '../types/mapa/vida'
import { PixiCanvas } from './PixiCanvas'
import { comMontanha, comSaloes, plantasDoRelevo, soltosDaCaverna } from './soltas/soltas.testkit'

/**
 * A SETA PEGA TUDO, com o PixiCanvas montado e só por gesto: a montanha e o salão se escolhem, se levam e se apagam sem trocar de ferramenta, na
 * ordem de `canvas/ponteiro/ordemDoClique.ts`. Mesmo arranjo de `PixiCanvas.umaPlanta.test.tsx`.
 */

const tela = vi.hoisted(() => {
  const palcos: Container[] = []
  return { palcos, largura: 1200, altura: 800 }
})

/** Sem GPU não há quadro para esperar: a abertura do editor resolve na hora (o porquê está em `PixiCanvas.umaPlanta.test.tsx`). */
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
/** Mais do que um duplo clique. */
const DEPOIS_MS = 700

/** Ponto de mundo em px do contêiner, pela câmera que o canvas aplicou no enquadramento de abertura. */
function naTela(mundo: { x: number; y: number }): { x: number; y: number } {
  const camera = useMapStore.getState().camera
  return { x: camera.x + mundo.x * camera.scale, y: camera.y + mundo.y * camera.scale }
}

let raiz: HTMLDivElement
let root: Root
let passou = 0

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
  const relogio = performance.now.bind(performance)
  passou = 0
  vi.spyOn(performance, 'now').mockImplementation(() => relogio() + passou)
  tela.palcos.length = 0
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(async () => {
  act(() => root.unmount())
  raiz.remove()
  // Sem worker, a página carrega o pintor por conta própria: acabar antes de ele chegar deixa um erro solto na rodada inteira.
  await vi.dynamicImportSettled()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
}, ESPERA_DO_PINTOR_MS)

/** Monta o canvas e espera o `setup` assíncrono chegar até o fim (o canvas anexado ao contêiner). */
async function abre(map: MapData): Promise<void> {
  useFerramentaDoRelevo.setState(useFerramentaDoRelevo.getInitialState())
  useFerramentaDaCaverna.setState(useFerramentaDaCaverna.getInitialState())
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: 'select', camera: { x: 0, y: 0, scale: 1 } })
  const exportador = vi.fn()
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  // `onImageExporterChange` é das últimas coisas do setup: com ele chamado, os ouvintes estão todos ligados.
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
  useToastStore.setState({ toasts: [] })
}

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }): void {
  const palco = tela.palcos.at(-1)
  if (palco === undefined) throw new Error('o PixiCanvas não criou o Application')
  const p = naTela(mundo)
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = BOTAO_ESQUERDO
  e.global.set(p.x, p.y)
  act(() => {
    palco.emit(tipo, e)
  })
}

type Lugar = readonly [number, number]
const em = ([x, y]: Lugar): { x: number; y: number } => ({ x: x * GRADE, y: y * GRADE })
const mais = ([x, y]: Lugar, dx: number, dy: number): Lugar => [x + dx, y + dy]

function arrasta(pontos: readonly Lugar[]): void {
  passou += DEPOIS_MS
  ponteiro('pointerdown', em(pontos[0]))
  for (const p of pontos) ponteiro('pointermove', em(p))
  ponteiro('pointerup', em(pontos[pontos.length - 1]))
}
const clica = (lugar: Lugar): void => arrasta([lugar])

function tecla(key: string, com: KeyboardEventInit = {}): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, code: key, bubbles: true, ...com }))
  })
}

const agora = (): MapData => useMapStore.getState().map
const passos = (): number => useMapStore.getState().past.length
const desfaz = (): void => act(() => useMapStore.getState().undo())
const ferramenta = (): string => useMapStore.getState().activeTool
const montanhas = (): readonly Lugar[] => (agora().alturas?.[0]?.formas ?? []).filter((f) => f.tipo === 'montanha').map((f) => meioDaForma(f))

interface Redonda {
  readonly x: number
  readonly y: number
  readonly raio?: number
}
/** O lugar mais longe de toda planta e de todo ponto já usado, num quadrado em volta deste meio. */
function limpo(plantas: readonly Redonda[], [cx, cy]: Lugar, lado: number, longeDe: readonly Lugar[] = []): Lugar {
  let melhor: Lugar = [cx, cy]
  let folga = -Infinity
  for (let y = cy - lado; y <= cy + lado; y += 0.25) {
    for (let x = cx - lado; x <= cx + lado; x += 0.25) {
      if (longeDe.some(([a, b]) => Math.hypot(a - x, b - y) < 2)) continue
      const esta = Math.min(...plantas.map((p) => Math.hypot(p.x - x, p.y - y) - (p.raio ?? 0.5)))
      if (esta <= folga) continue
      melhor = [x, y]
      folga = esta
    }
  }
  return melhor
}

it('com a seta, o clique de novo desce da peça para a mancha e a montanha, que anda, copia, some e solta sem trocar de ferramenta; o arrasto no que não está escolhido é o laço', async () => {
  const serra = comMontanha({ ...createEmptyMap('m_seta', 'Serra', 60, 44, GRADE), offFloor: 'free' }, [28, 22])
  const plantas = plantasDoRelevo(serra)
  const pilha = limpo(plantas, [28, 22], 4, [[28, 22]])
  const sozinha = limpo(plantas, [28, 22], 4, [[28, 22], pilha])
  const pronta: MapData = {
    ...serra,
    drawings: [buildRectDrawing('placa', em(mais(pilha, -0.3, -0.3)), em(mais(pilha, 0.3, 0.3)), '#aa3333', 2, true, 1)],
    texturas: [{ id: 'areia', tipo: 'pincel', textura: 'areia', forca: 1, raio: 0.6 * GRADE, pontos: [em(pilha), em(mais(pilha, 0.2, 0))] }],
  }
  await abre(pronta)
  const escolhida = (): readonly unknown[] => {
    const { mancha } = useManchaEscolhida.getState()
    return [useMapStore.getState().selection.map((i) => i.id).join(), mancha?.onde ?? '', useFerramentaDoRelevo.getState().escolhido ?? '']
  }
  const [PLACA, AREIA, MONTANHA, NADA] = [['placa', '', ''], ['', 'texturas', ''], ['', '', '1'], ['', '', '']]

  clica(pilha)
  expect(escolhida()).toEqual(PLACA)
  clica(pilha)
  expect(escolhida()).toEqual(AREIA)
  clica(pilha)
  expect(escolhida()).toEqual(MONTANHA)
  clica(pilha)
  expect(escolhida()).toEqual(PLACA)
  tecla('Escape')
  expect([escolhida(), agora(), ferramenta()]).toEqual([NADA, pronta, 'select'])

  // Sem nada escolhido, o arrasto em cima da montanha é o laço.
  arrasta([sozinha, mais(sozinha, 0.5, 0.2), mais(sozinha, 1, 0.4)])
  expect([escolhida(), agora(), passos()]).toEqual([NADA, pronta, 0])

  const [antes] = montanhas()
  clica(sozinha)
  expect([escolhida(), passos()]).toEqual([MONTANHA, 0])
  arrasta([sozinha, mais(sozinha, 1, 1), mais(sozinha, 3, 2)])
  const [levada] = montanhas()
  expect([levada[0] - antes[0], levada[1] - antes[1]].map((v) => Math.round(v))).toEqual([3, 2])
  expect([passos(), ferramenta(), escolhida()]).toEqual([1, 'select', MONTANHA])
  desfaz()

  tecla('ArrowRight')
  expect([Math.round(montanhas()[0][0] - antes[0]), passos()]).toEqual([1, 1])
  desfaz()
  tecla('d', { code: 'KeyD', ctrlKey: true })
  expect([montanhas().length, passos()]).toEqual([2, 1])
  desfaz()
  clica(sozinha)
  tecla('Delete')
  expect([montanhas().length, passos()]).toEqual([0, 1])
  desfaz()
  expect(agora().alturas).toEqual(pronta.alturas)
}, ESPERA_DO_PINTOR_MS)

it('com a seta, a poça, a plataforma e a gente da rua se escolhem, andam, entram no laço e se copiam; a gente do bairro do Construtor só se escolhe', async () => {
  const gente = (id: string, coluna: number): AreaDeGente => {
    const mancha = manchaDasCasas([[coluna, 5], [coluna + 1, 5]], { casa: GRADE })
    if (mancha === null) throw new Error('mancha vazia')
    return { id, sala: id, quantidade: 4, ligada: false, mancha }
  }
  const rua: MapData = {
    ...createEmptyMap('m_rua', 'Rua', 60, 44, GRADE),
    offFloor: 'free',
    pocas: [{ id: 'poca', ...em([5, 5]), raio: 1, liquido: 'agua' }],
    plataformas: [{ id: 'elevador', ...em([10, 4]), largura: 2 * GRADE, altura: 2 * GRADE, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'madeira' }],
    gente: [gente('rua-1', 15), gente('bairro-1', 20)],
  }
  await abre(rua)
  const ids = (): readonly string[] => useMapStore.getState().selection.map((i) => i.id)
  const onde = (): readonly (number | undefined)[] => [agora().pocas?.[0]?.x, agora().plataformas?.[0]?.x].map((x) => Math.round((x ?? NaN) / GRADE)).concat(agora().gente?.[0]?.mancha?.coluna ?? NaN)
  expect(onde()).toEqual([5, 10, 15])

  clica([5, 5])
  expect(ids()).toEqual(['poca'])
  clica([11, 5])
  expect(ids()).toEqual(['elevador'])
  clica([15.5, 5.5])
  expect([ids(), passos(), ferramenta()]).toEqual([['rua-1'], 0, 'select'])
  arrasta([[15.5, 5.5], [15.8, 5.5], [16.1, 5.5], [18.5, 5.5]])
  expect([onde(), passos()]).toEqual([[5, 10, 18], 1])
  desfaz()

  clica([20.5, 5.5])
  expect(ids()).toEqual(['bairro-1'])
  tecla('ArrowRight')
  expect([agora().gente, passos()]).toEqual([rua.gente, 0])
  tecla('Delete')
  tecla('d', { code: 'KeyD', ctrlKey: true })
  expect([agora().gente, passos(), ids()]).toEqual([rua.gente, 0, ['bairro-1']])
  expect(['bairro-1', 'rua-1'].map((id) => ehGenteDoBairro({ id }))).toEqual(['bairro-1', 'rua-1'].map((id) => ehDoBairro({ id })))

  arrasta([[3, 2], [12, 7], [23, 9]])
  expect(ids()).toEqual(['poca', 'elevador', 'rua-1'])
  arrasta([[8, 5], [9, 5], [10, 5]])
  expect([onde(), passos()]).toEqual([[7, 12, 17], 1])
  desfaz()
  tecla('d', { code: 'KeyD', ctrlKey: true })
  const copia = agora().gente?.at(-1)
  expect([agora().pocas?.length, agora().plataformas?.length, agora().gente?.length, copia?.sala === copia?.id, passos()]).toEqual([2, 2, 3, true, 1])
}, ESPERA_DO_PINTOR_MS)

it('com a seta, o salão se escolhe e se leva; a rocha do mapa todo não se pega, e o arrasto no salão solto é o laço', async () => {
  const mina = comSaloes(GRADE, [[14, 9]])
  await abre(mina)
  const aqui = limpo(soltosDaCaverna(mina), [14, 9], 3)
  const celula = (lugar: Lugar): number => celulaDoMapa(agora(), 0, em(lugar))
  const naMao = (): readonly boolean[] => [useFerramentaDaCaverna.getState().parte !== null, useFerramentaDaCaverna.getState().escolhida]
  const LA: Lugar = [24, 9]

  arrasta([aqui, mais(aqui, 1, 0.5), mais(aqui, 2, 1)])
  expect([naMao(), agora(), passos()]).toEqual([[false, false], mina, 0])

  clica(aqui)
  expect([naMao(), ferramenta(), passos()]).toEqual([[true, false], 'select', 0])
  expect(celula(LA)).toBe(ROCHA)
  arrasta([aqui, mais(aqui, 1, 0), mais(aqui, 3, 0)])
  expect([celula(LA), passos(), naMao(), ferramenta()]).toEqual([CHAO, 1, [true, false], 'select'])
  desfaz()

  clica([50, 15])
  expect([celula([50, 15]), naMao()]).toEqual([ROCHA, [false, false]])
  clica(aqui)
  tecla('Delete')
  expect([celula(aqui), passos()]).toEqual([ROCHA, 1])
  desfaz()
  expect(celula(aqui)).toBe(CHAO)
}, ESPERA_DO_PINTOR_MS)
