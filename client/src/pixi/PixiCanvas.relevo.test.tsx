import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { cenaAntiga, cenaDaVilaNova, cenaDoFarol } from '../lib/__fixtures__/campanhaDoVisualNovo'
import { createEmptyMap } from '../lib/mapFactory'
import { validateTokenMove } from '../lib/moveValidation'
import { relevoDoAndar } from '../regras/relevo/dePe'
import { celulaEm } from '../regras/relevo/malha'
import { useFerramentaDoRelevo } from '../stores/ferramentaDoRelevo'
import { useMapStore } from '../stores/mapStore'
import { useSoltaEscolhida } from '../stores/soltaEscolhida'
import { useToastStore } from '../stores/toastStore'
import type { MapData } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * ERGUER O CHÃO COM O MOUSE, com o PixiCanvas montado e só por gesto: a montanha que se puxa, o penhasco que o F vira, o pincel com
 * Alt, o Esc, a borracha, o clique na pedra e um Ctrl+Z por gesto. E o que já estava no mapa continua lá. Mesmo arranjo sem
 * navegador de `PixiCanvas.caverna.test.tsx`.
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
const desfaz = (): void => act(() => useMapStore.getState().undo())
function altura([x, y]: Lugar): number {
  const r = relevoDoAndar(agora(), 0)
  return r === undefined ? 0 : r.malha.H[celulaEm(r.malha, x, y)]
}

const pico = (): number => Math.max(0, ...(relevoDoAndar(agora(), 0)?.malha.H ?? []))

async function abre(map: MapData): Promise<void> {
  useFerramentaDoRelevo.setState({ ...useFerramentaDoRelevo.getInitialState() })
  useMapStore.setState({ map, selection: [], selectedPinId: null, past: [], future: [], pisoAtivo: 0, activeTool: 'relevo', camera: { x: 0, y: 0, scale: 1 } })
  await monta()
}

it('puxa a montanha, vira o penhasco com F e cava com Alt: só muda ao soltar, Esc desiste e cada gesto é um Ctrl+Z', async () => {
  await abre(createEmptyMap('m_relevo', 'Relevo', 90, 64, GRADE))
  const vazio = agora()

  // Raio de 20: cabem os três andares em qualquer sorteio. O alto não fica no meio, por isso a conta é pelo pico.
  const MEIO: Lugar = [22, 22]
  const PUXA: readonly Lugar[] = [MEIO, [30, 22], [42, 22]]
  arrasta(PUXA, { solta: false })
  expect(agora()).toBe(vazio)
  tecla('Escape')
  ponteiro('pointerup', em([42, 22]))
  expect(agora()).toBe(vazio)
  expect(passos()).toBe(0)

  arrasta(PUXA)
  expect([pico(), altura([46, 22])]).toEqual([9, 0])
  expect(passos()).toBe(1)
  const montanha = useFerramentaDoRelevo.getState().escolhido
  expect(montanha).not.toBeNull()

  // A pedra segura a ficha que vem do chão: só se sobe por passagem.
  const embaixo: MapData = { ...agora(), tokens: [{ id: 'ana', characterId: null, name: 'Ana', ...em([46, 22]), size: 1, image: null }] }
  expect(validateTokenMove(embaixo, { playerId: 'p1', tokenId: 'ana', ...em(MEIO) }, { p1: ['ana'] }).ok).toBe(false)

  // O lado de cima do traço nasce alto; com F no meio dele, o de baixo.
  tecla('4', 'Digit4')
  arrasta([[56, 30], [66, 30], [76, 30]])
  expect([altura([66, 26]), altura([66, 34])]).toEqual([5, 0])
  desfaz()
  arrasta([[56, 30], [66, 30], [76, 30]], { solta: false })
  tecla('f', 'KeyF')
  ponteiro('pointerup', em([76, 30]))
  expect([altura([66, 26]), altura([66, 34])]).toEqual([0, 5])
  expect(passos()).toBe(2)

  tecla('3', 'Digit3')
  arrasta([[6, 56], [12, 56]])
  arrasta([[18, 56], [24, 56]], { alt: true })
  expect([altura([9, 56]), altura([21, 56])]).toEqual([2, -2])
  expect(passos()).toBe(4)

  // Com a Selecionar, o clique na pedra escolhe a montanha, e Delete a tira. Um Ctrl+Z a traz de volta.
  act(() => useMapStore.getState().setActiveTool('select'))
  const r = relevoDoAndar(agora(), 0)
  let beira = MEIO[0]
  while (r !== undefined && beira < 40 && r.malha.face[celulaEm(r.malha, beira, MEIO[1])] === 0) beira += 0.5
  clica(em([beira + 0.25, 22.25]))
  expect(useFerramentaDoRelevo.getState().escolhido).toBe(montanha)
  tecla('Delete')
  expect([pico(), altura(MEIO), altura([9, 56])]).toEqual([5, 0, 2])
  desfaz()
  expect(pico()).toBe(9)

  // A borracha que começa na pedra tira essa forma e mais nada.
  act(() => useMapStore.getState().setActiveTool('eraser'))
  arrasta([[beira + 0.25, 22.25], [66, 33]])
  expect([altura(MEIO), altura([66, 34])]).toEqual([0, 5])
})

it('no Mover, arrastar por cima da montanha anda no mapa; só a que já está escolhida vai com a mão', async () => {
  await abre(createEmptyMap('m_relevo', 'Relevo', 90, 64, GRADE))
  act(() => useFerramentaDoRelevo.getState().mudarNovo('montanha', { andares: 1, escadas: false }))
  arrasta([[22, 22], [30, 22]])
  const comMontanha = agora()
  const montanha = comMontanha.alturas?.[0].formas[0]
  if (montanha?.tipo !== 'montanha') throw new Error('esperava a montanha')
  act(() => {
    useFerramentaDoRelevo.getState().setModo('mover')
    useFerramentaDoRelevo.getState().escolher(null)
  })
  arrasta([[22, 22], [25, 22], [32, 22]])
  expect(agora()).toBe(comMontanha)
  expect(useFerramentaDoRelevo.getState().escolhido).toBeNull()

  // A árvore que nasceu ali vem primeiro; o segundo clique passa para a montanha.
  clica(em([22, 22]))
  if (useSoltaEscolhida.getState().natural !== null) clica(em([22, 22]))
  expect(useFerramentaDoRelevo.getState().escolhido).toBe(montanha.id)
  arrasta([[22, 22], [25, 22], [32, 22]])
  expect(agora().alturas?.[0].formas[0]).toMatchObject({ id: montanha.id, x: montanha.x + 10 })
  expect(passos()).toBe(2)
})

it('num mapa cheio, sala, parede, caminho, bairro, caverna, objeto, luz e ficha continuam lá, e a sala cortada sobe inteira', async () => {
  const nova = cenaDaVilaNova()
  const vila: MapData = { ...nova, alturas: undefined, tokens: nova.tokens.filter((t) => t.naPonte === undefined), walls: cenaAntiga().walls, drawings: cenaDoFarol().drawings, lights: cenaDoFarol().lights }
  await abre(vila)
  const { map: antes } = useMapStore.getState()
  act(() => useFerramentaDoRelevo.getState().mudarNovo('montanha', { andares: 1, escadas: false }))
  // O morro passa pelo meio do porão, das casas, da muralha e dos trilhos.
  arrasta([[16, 13], [22, 13]])
  const { alturas, tokens, ...depois } = agora()
  const { alturas: _sem, tokens: fichas, ...como } = antes
  expect(alturas).toHaveLength(1)
  expect(depois).toEqual(como)
  expect(tokens.map((t) => t.id)).toEqual(fichas.map((t) => t.id))
  for (const sala of antes.regions.filter((r) => r.room !== undefined)) {
    const [x0, y0, x1, y1] = [Math.min(...sala.points.map((p) => p.x)), Math.min(...sala.points.map((p) => p.y)), Math.max(...sala.points.map((p) => p.x)), Math.max(...sala.points.map((p) => p.y))].map((v) => v / GRADE)
    const alturasDela = new Set<number>()
    for (let y = y0 + 0.25; y < y1; y += 0.5) for (let x = x0 + 0.25; x < x1; x += 0.5) alturasDela.add(altura([x, y]))
    expect([...alturasDela], sala.id).toHaveLength(1)
  }
  desfaz()
  expect(agora()).toEqual(antes)

  // O material pintado dentro da sala entra, mas o piso dela fica por cima: o cartão diz. No chão livre, não.
  act(() => {
    useFerramentaDoRelevo.getState().setModo('material')
    useFerramentaDoRelevo.getState().mudarNovo('material', { tamanho: 1 })
  })
  const naSala = antes.regions.find((r) => r.room !== undefined)?.points ?? []
  const meioDela: Lugar = [naSala.reduce((n, p) => n + p.x, 0) / naSala.length / GRADE, naSala.reduce((n, p) => n + p.y, 0) / naSala.length / GRADE]
  arrasta([meioDela, meioDela])
  expect(useFerramentaDoRelevo.getState().recado).toMatch(/fica por baixo/)
  arrasta([[30, 20], [31, 20]])
  expect(useFerramentaDoRelevo.getState().recado).toBe('')
})
