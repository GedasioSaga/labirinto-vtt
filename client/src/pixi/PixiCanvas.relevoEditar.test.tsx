import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { andaresDa } from '../regras/relevo/aMao/andares'
import { relevoDoAndar } from '../regras/relevo/dePe'
import { celulaEm } from '../regras/relevo/malha'
import { idsEscolhidos, useFerramentaDoRelevo } from '../stores/ferramentaDoRelevo'
import { trancarEscolhidas } from '../stores/formaEscolhida'
import { useMapStore } from '../stores/mapStore'
import { useSoltaEscolhida } from '../stores/soltaEscolhida'
import { useToastStore } from '../stores/toastStore'
import { enfeitesDoBloco, plantaDaPeca, type Enfeite } from '../texturas/relevo/enfeites'
import type { MapData } from '../types/map'
import type { FormaDoRelevo, MontanhaDoRelevo } from '../types/mapa/relevo'
import { PixiCanvas } from './PixiCanvas'
import { alcasDaForma, lugaresDasAlcas, type Alca } from './relevo/edicao/alcasDaForma'
import { relevoDoMapa } from './relevo/relevoDoMapa'

/**
 * MEXER NO RELEVO PRONTO, com o PixiCanvas montado e só por gesto: o clique que escolhe em qualquer modo, o ponto que se puxa, os dois cliques
 * que o tiram, o pincel que soma e tira, a cópia, o cadeado e a caixa. Um Ctrl+Z por gesto. Mesmo arranjo de `PixiCanvas.relevo.test.tsx`.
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
function altura([x, y]: Lugar): number {
  const r = relevoDoAndar(agora(), 0)
  return r === undefined ? 0 : r.malha.H[celulaEm(r.malha, x, y)]
}

const formas = (): readonly FormaDoRelevo[] => agora().alturas?.[0]?.formas ?? []
const escolhidas = (): readonly string[] => idsEscolhidos(useFerramentaDoRelevo.getState())
function montanha(): MontanhaDoRelevo {
  const f = formas()[0]
  if (f?.tipo !== 'montanha') throw new Error('esperava a montanha')
  return f
}
/** Onde estão as alças de um tipo, na forma que ele tem na mão. */
function alcas(f: FormaDoRelevo, andar: number, tipo: Alca['tipo']): Lugar[] {
  const px = GRADE * useMapStore.getState().camera.scale
  return lugaresDasAlcas(alcasDaForma(f, andar, px), px).filter((l) => l.alca.tipo === tipo).map((l) => l.onde)
}
const maisADireita = (lugares: readonly Lugar[]): Lugar => lugares.reduce((a, b) => (b[0] > a[0] ? b : a))

async function abre(map: MapData): Promise<void> {
  useFerramentaDoRelevo.setState({ ...useFerramentaDoRelevo.getInitialState() })
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: 'relevo', camera: { x: 0, y: 0, scale: 1 } })
  await monta()
}

it('em qualquer modo o clique escolhe a montanha; o ponto puxado muda só o contorno, dois cliques o tiram, Esc desiste, e cada gesto é um Ctrl+Z', async () => {
  await abre(createEmptyMap('m_editar', 'Relevo', 90, 64, GRADE))
  act(() => useFerramentaDoRelevo.getState().mudarNovo('montanha', { andares: 2, altura: 6, escadas: false }))
  arrasta([[30, 30], [36, 30], [44, 30]])
  tecla('3', 'Digit3')
  expect(escolhidas()).toEqual([])

  // No modo Subir e descer, o clique não pinta por cima dela: põe na mão o andar debaixo do dedo.
  const pronta = agora()
  const beiraDoPe = maisADireita(alcas(montanha(), 0, 'ponto'))
  // A planta que nasceu ali vem primeiro; o segundo clique passa para a montanha.
  clica([beiraDoPe[0] - 0.75, beiraDoPe[1]])
  if (useSoltaEscolhida.getState().natural !== null) clica([beiraDoPe[0] - 0.75, beiraDoPe[1]])
  expect([escolhidas(), useFerramentaDoRelevo.getState().parte, agora()]).toEqual([[montanha().id], 0, pronta])

  const longe: Lugar = [beiraDoPe[0] + 6, beiraDoPe[1]]
  const ali: Lugar = [beiraDoPe[0] + 3, beiraDoPe[1]]
  const alto = andaresDa(montanha())[1].voltas
  arrasta([beiraDoPe, longe], { solta: false })
  expect(agora()).toBe(pronta)
  tecla('Escape')
  ponteiro('pointerup', em(longe))
  expect([agora(), escolhidas()]).toEqual([pronta, [montanha().id]])

  arrasta([beiraDoPe, longe])
  expect([altura(ali), passos()]).toEqual([andaresDa(montanha())[0].altura, 2])
  expect(andaresDa(montanha())[1].voltas).toEqual(alto)
  const puxada = maisADireita(alcas(montanha(), 0, 'ponto'))
  expect(puxada[0]).toBeGreaterThan(beiraDoPe[0] + 4)
  clica(puxada)
  clica(puxada)
  expect([altura(ali), passos()]).toEqual([0, 3])
  desfaz()
  desfaz()
  expect(agora()).toEqual(pronta)

  // O canto estica, e a forma continua na mão. O traço no vazio volta a ser do modo.
  const canto = maisADireita(alcas(montanha(), 0, 'canto').filter(([, y]) => y > 30))
  arrasta([canto, [canto[0] + 8, canto[1]]])
  expect(altura(ali)).toBeGreaterThan(0)
  arrasta([[4, 4], [8, 4]])
  expect([altura([6, 4]), escolhidas(), passos()]).toEqual([2, [], 3])

  // Onde o pincel de altura passou por cima dela, o clique continua escolhendo a montanha em todo modo de criar: outra não nasce.
  arrasta([[28, 30], [32, 30]])
  const pincelada = agora()
  for (const [modo, codigo] of [['3', 'Digit3'], ['2', 'Digit2'], ['4', 'Digit4']]) {
    tecla(modo, codigo)
    act(() => useFerramentaDoRelevo.getState().escolher(null))
    clica([30, 30])
    expect([escolhidas(), agora()], `modo ${modo}`).toEqual([[montanha().id], pincelada])
  }
  // No Escolher, a pincelada se pega como sempre.
  tecla('1', 'Digit1')
  clica([30, 30])
  expect(escolhidas()).toEqual([formas().at(-1)?.id])
})

it('o pincel soma e tira na escolhida sem criar outra; a cópia nasce ao lado, a trancada não sai do lugar, e a caixa escolhe as duas', async () => {
  await abre(createEmptyMap('m_editar', 'Relevo', 90, 64, GRADE))
  act(() => useFerramentaDoRelevo.getState().mudarNovo('montanha', { andares: 1, altura: 4, escadas: false }))
  arrasta([[24, 30], [28, 30], [34, 30]])
  const [x] = maisADireita(alcas(montanha(), 0, 'ponto'))
  act(() => useFerramentaDoRelevo.getState().setMexer('somar'))
  arrasta([[x - 2, 30], [x + 4, 30]])
  expect([altura([x + 3, 30]), formas().length, passos()]).toEqual([4, 1, 2])
  arrasta([[x + 2, 30], [x + 6, 30]], { alt: true })
  expect([altura([x + 3, 30]), altura([x - 2, 30]), passos()]).toEqual([0, 4, 3])

  const original = montanha()
  tecla('d', 'KeyD', { ctrlKey: true })
  expect([formas().length, escolhidas()]).toEqual([2, [formas()[1].id]])
  expect(formas()[0]).toEqual(original)
  act(() => trancarEscolhidas(true))
  const trancada = agora()
  tecla('Delete')
  expect(agora().alturas).toEqual(trancada.alturas)

  // A caixa pega quem tem o meio dentro; com uma trancada no meio, nenhuma anda.
  tecla('1', 'Digit1')
  arrasta([[2, 2], [60, 40], [88, 62]], { shift: true })
  expect([...escolhidas()].sort()).toEqual(formas().map((f) => f.id).sort())
  clica([24, 30], { shift: true })
  expect(escolhidas()).toEqual([formas()[1].id])
  arrasta([[24, 30], [30, 30], [30, 40]])
  expect(agora().alturas).toEqual(trancada.alturas)
})

it('o retângulo vira o pé da montanha, o polígono fecha no Enter e perde o último canto no Backspace, o círculo põe o lago num andar só, e o pincel tira uma árvore por clique', async () => {
  await abre(createEmptyMap('m_editar', 'Relevo', 90, 64, GRADE))
  const { mudarNovo, setFormaPara } = useFerramentaDoRelevo.getState()
  act(() => {
    mudarNovo('montanha', { andares: 3, altura: 9, escadas: false })
    setFormaPara('montanha', 'retangulo')
    setFormaPara('penhasco', 'poligono')
    setFormaPara('altura', 'retangulo')
    setFormaPara('lago', 'circulo')
  })
  clica([20, 20])
  expect(passos()).toBe(0)
  arrasta([[10, 10], [20, 10], [42, 38]])
  expect([[11, 11], [26, 24], [43, 24], [11, 37]].map(([x, y]) => altura([x, y]))).toEqual([3, 9, 0, 3])

  tecla('4', 'Digit4')
  for (const canto of [[50, 10], [62, 10], [62, 22], [80, 40]] satisfies Lugar[]) clica(canto)
  tecla('Backspace')
  clica([50, 22])
  expect(passos()).toBe(1)
  tecla('Enter')
  expect([altura([56, 16]), altura([66, 28]), passos()]).toEqual([5, 0, 2])

  // Com Shift, os lados ficam iguais: a área desce além de onde a mão soltou.
  tecla('3', 'Digit3')
  arrasta([[50, 40], [60, 44]], { shift: true })
  expect([altura([55, 49]), altura([55, 51])]).toEqual([2, 0])

  // Metade do círculo cai na montanha: a água fica no chão, que é o que ocupa mais dele.
  tecla('8', 'Digit8')
  act(() => mudarNovo('agua', { tipo: 'lago' }))
  arrasta([[30, 34], [50, 60]])
  const lago = formas().at(-1)
  const { agua, L } = relevoDoAndar(agora(), 0)?.malha ?? { agua: new Uint8Array(0), L: 1 }
  const molhadas = [...agua.keys()].filter((q) => agua[q] === 1)
  expect([lago?.tipo, passos()]).toEqual(['lago', 4])
  expect(molhadas.length).toBeGreaterThan(400)
  expect(new Set(molhadas.map((q) => altura([((q % L) + 0.5) / 2, (Math.floor(q / L) + 0.5) / 2])))).toEqual(new Set([0]))

  // As plantas, na tecla 0: o clique na copa tira aquela, e com Alt o clique planta.
  tecla('0', 'Digit0')
  act(() => mudarNovo('plantas', { quais: 'arvores', tamanho: 1 }))
  const arvores = (): Enfeite[] => {
    const cena = relevoDoMapa(agora(), 0)
    if (cena === null) throw new Error('mapa sem relevo')
    return [0, 1, 2, 3].flatMap((j) => [0, 1, 2, 3, 4, 5].flatMap((i) => enfeitesDoBloco(cena, i, j))).filter((e) => plantaDaPeca(e.nome) === 'arvores')
  }
  const antes = arvores()
  // Uma sozinha, pega pela beira da copa: noutro quadrado que não o do tronco.
  const alvo = antes.find((a) => a.x % 1 > 0.4 && antes.every((b) => b === a || Math.hypot(a.x - b.x, a.y - b.y) > 3))
  if (alvo === undefined) throw new Error('esperava uma árvore sozinha')
  clica([alvo.x + alvo.raio * 0.8, alvo.y])
  expect(arvores()).toEqual(antes.filter((e) => e !== alvo))
  expect(passos()).toBe(5)
  clica([85.5, 55.5], { alt: true })
  expect([arvores().some((e) => Math.floor(e.x) === 85 && Math.floor(e.y) === 55), passos()]).toEqual([true, 6])
})
