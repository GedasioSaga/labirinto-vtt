import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { FORMAS_DA, salaSemCanto, useFormaDasFerramentas, type FerramentaComForma, type FormaDaFerramenta } from '../stores/formaDasFerramentas'
import { useFerramentaDaAgua } from '../stores/ferramentaDaAgua'
import { useFerramentaDoAbismo } from '../stores/ferramentaDoAbismo'
import { useFerramentaDoGas } from '../stores/ferramentaDoGas'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { useTracadoDaParede } from '../stores/tracadoDaParede'
import type { ConcealZone, MapData } from '../types/map'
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
  useFerramentaDaAgua.setState(useFerramentaDaAgua.getInitialState(), true)
  useMapStore.setState({ map: createEmptyMap('m_formas', 'Formas', 60, 60, GRADE), selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: tool, roomFreeKind: 'sala', roomFreeRounded: false, camera: { x: 0, y: 0, scale: 1 } })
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
  readonly formas: readonly FormaDaFerramenta[]
  /** Põe a forma na mão; `k` é a ordem dela. */
  readonly escolhe: (forma: FormaDaFerramenta, k: number) => void
  readonly antes?: () => void
  /** O que esta ferramenta põe no mapa, contado. */
  readonly conta: (map: MapData) => number
  /** Um gesto põe vários (os objetos espalhados), e não um. */
  readonly varios?: true
}

/** O canto de cada forma na folha: três por fileira, sem uma encostar na outra. */
const lugar = (k: number): Lugar => [3 + (k % 3) * 18, 3 + Math.floor(k / 3) * 16]
const comuns = (lista: FerramentaComForma): Pick<Ferramenta, 'formas' | 'escolhe'> => ({ formas: FORMAS_DA[lista], escolhe: (forma) => useFormaDasFerramentas.getState().escolher(lista, forma) })
const zona = (id: string, [x, y]: Lugar): ConcealZone => ({ id, name: id, revealed: false, points: [[x - 2, y - 2], [x + 10, y - 2], [x + 10, y + 8], [x - 2, y + 8]].map(([px, py]) => ({ x: px * GRADE, y: py * GRADE })) })
/** Uma por forma: pintar com outra cor é outro gás. */
const CORES = ['#aa0000', '#00aa00', '#0000aa', '#aaaa00', '#00aaaa', '#aa00aa']

const FERRAMENTAS: readonly Ferramenta[] = [
  { nome: 'Sala livre', tool: 'roomFree', ...comuns('sala'), conta: (m) => m.regions.filter((r) => r.room !== undefined).length },
  { nome: 'Região', tool: 'region', ...comuns('regiao'), conta: (m) => m.regions.length },
  { nome: 'Chão', tool: 'floor', ...comuns('chao'), antes: () => useMapStore.setState({ floorShapeKind: 'livre' }), conta: (m) => (m.floor ?? []).length },
  { nome: 'Texturas', tool: 'texturas', ...comuns('texturas'), conta: (m) => (m.texturas ?? []).length },
  {
    nome: 'Água',
    tool: 'agua',
    formas: ['mao', 'retangulo', 'circulo', 'poligono', 'pincel'],
    escolhe: (forma) => {
      const agua = useFerramentaDaAgua.getState()
      agua.setTipo('lago')
      agua.escolher(null)
      if (forma !== 'linha') agua.setForma(forma === 'poligono' ? 'pontos' : forma)
    },
    conta: (m) => (m.aguas ?? []).length,
  },
  { nome: 'Zona oculta', tool: 'concealZone', ...comuns('zonaOculta'), conta: (m) => m.concealZones.length },
  {
    nome: 'Revelar',
    tool: 'revealBrush',
    ...comuns('revelar'),
    antes: () => useMapStore.setState((s) => ({ map: { ...s.map, concealZones: FORMAS_DA.revelar.map((forma, k) => zona(forma, lugar(k))) } })),
    conta: (m) => m.concealZones.filter((z) => (z.unveiledCells ?? []).length > 0).length,
  },
  { nome: 'Carimbos', tool: 'carimbos', ...comuns('carimbos'), conta: (m) => (m.carimbos ?? []).length, varios: true },
  { nome: 'Abismo', tool: 'abismo', formas: FORMAS_DA.abismo, escolhe: (forma) => {
    useFormaDasFerramentas.getState().escolher('abismo', forma)
    useFerramentaDoAbismo.getState().setModo(forma === 'pincel' ? 'pincel' : 'contornar')
  }, conta: (m) => (m.abismos ?? []).length + (m.abismoPintado === undefined ? 0 : 1) },
  { nome: 'Área alta do Barranco', tool: 'barranco', ...comuns('barranco'), antes: () => useMapStore.setState({ barrancoModo: 'area' }), conta: (m) => new Set((m.barranco?.quadrados ?? []).map((q) => Math.floor((q.x - 2) / 18) + 3 * Math.floor((q.y - 2) / 16))).size },
  { nome: 'Clima', tool: 'neblina', ...comuns('clima'), conta: (m) => (m.neblinaPintada ?? []).length },
  { nome: 'Gás', tool: 'gas', formas: FORMAS_DA.gas, escolhe: (forma, k) => {
    useFormaDasFerramentas.getState().escolher('gas', forma)
    useFerramentaDoGas.getState().escolherCor(CORES[k])
  }, conta: (m) => m.gas?.gases.length ?? 0 },
]

it.each(FERRAMENTAS)('$nome: cada forma do seletor põe uma coisa só no mapa, e um Ctrl+Z a tira', async ({ tool, formas, escolhe, antes, conta, varios }) => {
  await abre(tool)
  act(() => antes?.())
  for (const [k, forma] of formas.entries()) {
    act(() => {
      useMapStore.getState().setActiveTool(tool)
      escolhe(forma, k)
    })
    const [tinha, passosAntes] = [conta(agora()), passos()]
    GESTO[forma](...lugar(k))
    const entraram = conta(agora()) - tinha
    expect([forma, varios === true ? entraram > 1 : entraram, passos() - passosAntes]).toEqual([forma, varios === true ? true : 1, 1])
    act(() => useMapStore.getState().undo())
    expect([forma, conta(agora())]).toEqual([forma, tinha])
    act(() => useMapStore.getState().redo())
  }
})

const DE_CANTO_EM_CANTO = ['Sala livre', 'Região', 'Chão', 'Água', 'Zona oculta', 'Área alta do Barranco']
it.each(FERRAMENTAS.filter(({ nome }) => DE_CANTO_EM_CANTO.includes(nome)))('$nome: o clique no primeiro canto fecha o polígono, e o segundo clique no mesmo lugar não começa outro', async ({ tool, escolhe, antes, conta }) => {
  await abre(tool)
  act(() => {
    antes?.()
    escolhe('poligono', 0)
  })
  for (const canto of [[3, 3], [11, 3], [11, 9], [3, 9], [3, 3]] as const) clica(canto)
  expect([conta(agora()), passos()]).toEqual([1, 1])
  clica([3, 3])
  tecla('Enter')
  expect([conta(agora()), passos(), useToastStore.getState().toasts.length]).toEqual([1, 1, 0])
})

it('o Arredondar da Sala livre vale no retângulo, na sala e só nas paredes, e sai da ficha nas formas sem canto', async () => {
  await abre('roomFree')
  act(() => useMapStore.setState({ roomFreeRounded: true }))
  act(() => useFormaDasFerramentas.getState().escolher('sala', 'retangulo'))
  expect(salaSemCanto()).toBe(false)
  GESTO.retangulo(3, 3)
  const [sala] = agora().regions
  // Nenhum canto vivo sobrou, e a sala continua do tamanho que ele puxou.
  expect([sala.points.length > 30, sala.points.some((p) => p.x === 3 * GRADE && p.y === 3 * GRADE), Math.max(...sala.points.map((p) => p.x))]).toEqual([true, false, 11 * GRADE])
  act(() => useMapStore.setState({ roomFreeKind: 'parede' }))
  GESTO.retangulo(20, 3)
  expect(agora().walls.filter((w) => w.regionId === undefined).length).toBe(sala.points.length)
  for (const forma of ['circulo', 'mao', 'pincel'] as const) {
    act(() => useFormaDasFerramentas.getState().escolher('sala', forma))
    expect(salaSemCanto()).toBe(true)
  }
})

it('a zona escolhida perde e ganha pedaço com o pincel: partir faz duas, buraco no meio é recusado, e cada gesto é um Ctrl+Z', async () => {
  await abre('concealZone')
  act(() => useMapStore.setState((s) => ({ map: { ...s.map, concealZones: [zona('longa', [10, 10])] } })))
  clica([10, 10])
  expect(useMapStore.getState().selectedConcealZoneId).toBe('longa')
  act(() => useFormaDasFerramentas.getState().mudarMexer('tirar'))
  // Um clique no meio abriria um buraco: nada muda, e a tela diz por quê.
  clica([14, 13])
  expect([agora().concealZones.length, passos(), useToastStore.getState().toasts.length]).toEqual([1, 0, 1])
  arrasta([[14, 5], [14, 12], [14, 21]])
  expect([agora().concealZones.length, passos()]).toEqual([2, 1])
  expect(agora().concealZones.every((z) => !z.revealed && z.name === 'longa')).toBe(true)
  // Alt soma: a ponte entre as duas não junta a outra, mas a escolhida cresce até onde o pincel foi.
  const [caixa] = agora().concealZones
  arrasta([[10, 10], [10, 4]], { alt: true })
  expect(Math.min(...agora().concealZones[0].points.map((p) => p.y))).toBeLessThan(Math.min(...caixa.points.map((p) => p.y)) - 3 * GRADE)
  act(() => useMapStore.getState().undo())
  act(() => useMapStore.getState().undo())
  expect(agora().concealZones.map((z) => z.id)).toEqual(['longa'])
})

it('a linha do Revelar que atravessa o mapa: a comprida pinta num passo, e a que passa do limite avisa em vez de travar', async () => {
  await abre('revealBrush')
  const tudo = [[0, 0], [1000, 0], [1000, 1000], [0, 1000]].map(([x, y]) => ({ x: x * GRADE, y: y * GRADE }))
  act(() => useMapStore.setState((s) => ({ map: { ...s.map, concealZones: [{ id: 'z', name: 'z', revealed: false, points: tudo }] } })))
  act(() => useFormaDasFerramentas.getState().escolher('revelar', 'linha'))
  act(() => useMapStore.setState({ revealBrushWidth: 1 }))
  const medidas = vi.spyOn(Math, 'hypot')
  arrasta([[10, 10], [310, 310]])
  // Varrer a caixa da linha media a distância de milhões de células.
  expect(medidas.mock.calls.length).toBeLessThan(100_000)
  const abertas = agora().concealZones[0].unveiledCells?.length ?? 0
  expect([passos(), abertas > 15_000, abertas < 20_000]).toEqual([1, true, true])
  act(() => useMapStore.setState({ revealBrushWidth: 4 }))
  arrasta([[10, 10], [990, 990]])
  expect([passos(), useToastStore.getState().toasts.length]).toEqual([1, 1])
})

it('a região escolhida perde e ganha pedaço com o pincel: o lado que não mudou fica com a parede dele, a porta não some, e partir faz duas iguais', async () => {
  await abre('region')
  const { points } = zona('praça', [10, 10])
  act(() => useMapStore.getState().addRegion({ id: 'praça', points, tag: 'region', fillColor: '#335577', fillPattern: 'solid', data: {}, secret: true }))
  act(() => useMapStore.getState().linkRegionWalls('praça'))
  act(() => useMapStore.setState((s) => ({ past: [], map: { ...s.map, walls: s.map.walls.map((w) => (w.regionEdgeIndex === 0 ? { ...w, door: { kind: 'normal', open: false, secret: false } } : w)) } })))
  const [deCima, , deBaixo] = agora().walls.map((w) => w.id)
  act(() => useMapStore.getState().setSelection([{ kind: 'region', id: 'praça' }]))
  act(() => useFormaDasFerramentas.getState().mudarMexer('tirar'))
  // Morde o canto de cima à direita: o lado de baixo não mudou.
  arrasta([[20, 8], [20, 9]])
  const daBorda = (): (string | undefined)[] => agora().walls.map((w) => w.regionId)
  expect([agora().regions.length, passos(), agora().walls.some((w) => w.id === deBaixo), agora().walls.some((w) => w.id === deCima)]).toEqual([1, 1, true, false])
  expect([agora().walls.filter((w) => w.door !== null).length, new Set(daBorda()).size]).toEqual([1, 1])
  arrasta([[14, 5], [14, 12], [14, 21]])
  expect([agora().regions.length, passos(), agora().regions.every((r) => r.secret === true && r.fillColor === '#335577')]).toEqual([2, 2, true])
  expect([agora().walls.filter((w) => w.door !== null).length, new Set(daBorda()).size]).toEqual([1, 2])
  act(() => useMapStore.getState().undo())
  act(() => useMapStore.getState().undo())
  expect(agora().regions).toEqual([expect.objectContaining({ id: 'praça', points })])
})

it('a área alta por forma aumenta a que já existe, sobe mais um degrau de dentro dela, e Descer ou Alt baixa um degrau de tudo o que cobre', async () => {
  await abre('barranco')
  act(() => useMapStore.setState({ barrancoModo: 'area' }))
  act(() => useFormaDasFerramentas.getState().escolher('barranco', 'retangulo'))
  const degraus = (): number[] => [1, 2, 3].map((n) => (agora().barranco?.quadrados ?? []).filter((q) => q.alturas.length === n).length)
  arrasta([[4, 4], [8, 8]])
  expect(degraus()).toEqual([16, 0, 0])
  // Começa no chão e passa por cima da área alta: fica tudo no mesmo degrau.
  arrasta([[2, 4], [8, 8]])
  expect(degraus()).toEqual([24, 0, 0])
  arrasta([[5, 5], [7, 7]])
  expect(degraus()).toEqual([20, 4, 0])
  arrasta([[0, 0], [20, 20]], { alt: true })
  expect(degraus()).toEqual([4, 0, 0])
  act(() => useMapStore.getState().setBarrancoArea('descer'))
  arrasta([[0, 0], [20, 20]])
  expect([...degraus(), passos()]).toEqual([0, 0, 0, 5])
  arrasta([[0, 0], [20, 20]])
  expect([passos(), useToastStore.getState().toasts.length]).toEqual([5, 1])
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
