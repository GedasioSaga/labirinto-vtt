/**
 * O EDITOR INTEIRO EM NODE: o `PixiCanvas` montado, com a store, os gestos e os quadros de verdade, e os workers no lugar deles
 * (o pintor não corre aqui: responde azulejo vazio; o que se mede dele é o que a página paga para mandar a cena). Mede cada tarefa
 * da página: um movimento do mouse, um quadro, um relógio que vence.
 */
import { useState, type ComponentProps } from 'react'
import { createRoot } from 'react-dom/client'
import { flushSync } from 'react-dom'
import { EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { createEmptyMap } from '../../src/lib/mapFactory'
import { PixiCanvas } from '../../src/pixi/PixiCanvas'
import { porVulcao, VULCAO_NOVO } from '../../src/regras/relevo/vulcao'
import { useFerramentaDaCaverna } from '../../src/stores/ferramentaDaCaverna'
import { useFerramentaDoRelevo } from '../../src/stores/ferramentaDoRelevo'
import { useMapStore } from '../../src/stores/mapStore'
import type { FloorPiece, MapData } from '../../src/types/map'
import { palcos, porQuadro, TELA } from './pixiSemPlaca'

declare const globalThis: { __medir: Medidor } & typeof window

export interface Medidor {
  readonly tamanho: (v: unknown) => number
  readonly rss: () => number
  readonly aoMudarDeFase: (nome: string) => void
}

type Lugar = readonly [number, number]
const GRADE = 64
const medidor = globalThis.__medir

// ---------------------------------------------------------------- o relógio das tarefas

export interface Fase { readonly nome: string; readonly quadros: number[]; readonly tarefas: number[]; bytes: number; envios: number }
const fases = new Map<string, Fase>()
let fase: Fase = novaFase('fora')
function novaFase(nome: string): Fase {
  const f: Fase = fases.get(nome) ?? { nome, quadros: [], tarefas: [], bytes: 0, envios: 0 }
  fases.set(nome, f)
  fase = f
  globalThis.__medir.aoMudarDeFase(nome)
  return f
}
function tarefa(f: () => void): void {
  const t = performance.now()
  f()
  fase.tarefas.push(performance.now() - t)
}

const quadros = new Map<number, FrameRequestCallback>()
let numeroDoQuadro = 0
globalThis.requestAnimationFrame = (f) => {
  numeroDoQuadro += 1
  quadros.set(numeroDoQuadro, f)
  return numeroDoQuadro
}
globalThis.cancelAnimationFrame = (n) => void quadros.delete(n)
/** Um quadro: quem anda pelo `ticker` do Pixi, quem pediu quadro e o que o React deixou. */
function quadro(): void {
  const t = performance.now()
  for (const f of [...porQuadro]) f({ deltaMS: 16.7, deltaTime: 1, elapsedMS: 16.7, lastTime: t, FPS: 60 })
  const vez = [...quadros.values()]
  quadros.clear()
  for (const f of vez) f(t)
  const d = performance.now() - t
  fase.quadros.push(d)
  fase.tarefas.push(d)
}
const setTimeoutDeVerdade = globalThis.setTimeout
globalThis.setTimeout = ((f: () => void, ms?: number) => setTimeoutDeVerdade(() => tarefa(f), ms)) as unknown as typeof setTimeout
const respirar = (ms = 0): Promise<void> => new Promise((r) => setTimeoutDeVerdade(r, ms))
async function sossegar(n = 6): Promise<void> {
  for (let k = 0; k < n; k += 1) {
    await respirar(4)
    quadro()
  }
}

// ---------------------------------------------------------------- os workers

const LADO = 256
globalThis.Worker = class {
  onmessage: ((e: { data: unknown }) => void) | null = null
  onerror = null
  private readonly ouvintes = new Set<(e: { data: unknown }) => void>()
  private readonly qual: string
  constructor(url: URL | string) {
    this.qual = String(url)
  }
  addEventListener(tipo: string, f: (e: { data: unknown }) => void): void {
    if (tipo === 'message') this.ouvintes.add(f)
  }
  removeEventListener(_tipo: string, f: (e: { data: unknown }) => void): void {
    this.ouvintes.delete(f)
  }
  postMessage(p: Record<string, unknown>): void {
    // O que a página paga é copiar o pedido: aqui a cópia é a do próprio node.
    fase.bytes += medidor.tamanho(p)
    fase.envios += 1
    const devolver = (data: unknown): void => {
      setTimeoutDeVerdade(() => {
        this.onmessage?.({ data })
        for (const f of [...this.ouvintes]) f({ data })
      }, 1)
    }
    if (this.qual.includes('vulcao.worker')) {
      const { numero, map, piso, pedido, onde } = p as { numero: number; map: MapData; piso: number; pedido: typeof VULCAO_NOVO; onde: { lugar: [number, number]; semente: number } }
      // Fora da tarefa da página: a conta é do worker.
      setTimeoutDeVerdade(() => {
        const t = performance.now()
        const feito = structuredClone(porVulcao(map, piso, pedido, onde))
        naMao['vulcao'] = performance.now() - t
        devolver({ numero, feito })
      }, 1)
    } else if (p['tipo'] === 'cena') this.versao = p['versao'] as number
    else if (p['tipo'] === 'pintar') devolver({ tipo: 'azulejo', chave: p['chave'], versao: this.versao, chao: new Uint8Array(LADO * LADO * 4), rocha: new Uint8Array(4), base: null, pedra: null })
  }
  versao = 0
  terminate(): void {}
} as unknown as typeof Worker
/** O tempo das contas que correm em worker, em ms. */
export const naMao: Record<string, number> = {}

// ---------------------------------------------------------------- a cena

const em = ([x, y]: Lugar): { x: number; y: number } => ({ x: x * GRADE, y: y * GRADE })
function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', lugar: Lugar): void {
  const { camera } = useMapStore.getState()
  const p = em(lugar)
  naTela(tipo, camera.x + p.x * camera.scale, camera.y + p.y * camera.scale, 0)
}
function naTela(tipo: 'pointerdown' | 'pointermove' | 'pointerup', x: number, y: number, button: number): void {
  const e = new FederatedPointerEvent(new EventBoundary())
  Object.assign(e, { pointerType: 'mouse', pointerId: 1, isPrimary: true, button, altKey: false })
  e.global.set(x, y)
  tarefa(() => flushSync(() => void palcos.at(-1)?.emit(tipo, e)))
}

/** Um arrasto na velocidade de gente: um movimento por quadro, um quadrado por movimento, e o relógio do pincel vencendo no meio. */
async function arrastar(nome: string, pontos: readonly Lugar[], passo = 1): Promise<void> {
  novaFase(`${nome}: apertar`)
  ponteiro('pointerdown', pontos[0])
  quadro()
  novaFase(`${nome}: arrastar`)
  for (let k = 1; k < pontos.length; k += 1) {
    const [a, b] = [pontos[k - 1], pontos[k]]
    const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / passo))
    for (let v = 1; v <= n; v += 1) {
      ponteiro('pointermove', [a[0] + ((b[0] - a[0]) * v) / n, a[1] + ((b[1] - a[1]) * v) / n])
      await respirar(16)
      quadro()
    }
  }
  novaFase(`${nome}: soltar`)
  ponteiro('pointerup', pontos[pontos.length - 1])
  // A água espera a mão parar para se refazer: sem esta folga o peso dela caía na fase numa rodada e fora dela na outra.
  await sossegar(60)
  novaFase('fora')
  await sossegar(20)
}

/** Põe a vista num lugar, com tantos px da tela por quadrado. */
function olhar([x, y]: Lugar, porQuadrado: number): void {
  const scale = porQuadrado / GRADE
  flushSync(() => pedirCamera({ camera: { x: TELA.largura / 2 - x * porQuadrado, y: TELA.altura / 2 - y * porQuadrado, scale } }))
  if (useMapStore.getState().camera.scale !== scale) throw new Error('a câmera não foi')
}

type Pedido = NonNullable<ComponentProps<typeof PixiCanvas>['cameraRequest']>
/** A porta por onde o app põe a câmera num lugar: pela store só, o palco não anda. */
let pedirCamera: (pedido: Pedido) => void = () => undefined
function Editor({ aoAbrir }: { readonly aoAbrir: () => void }) {
  const [pedido, pedir] = useState<Pedido | null>(null)
  pedirCamera = pedir
  return <PixiCanvas cameraRequest={pedido} onImageExporterChange={aoAbrir} />
}

/** Onde está a alça deste cursor, vindo de fora da forma para o meio dela, um rumo por vez: o mouse passa e a tela diz. */
function alca([x, y]: Lugar, rumos: readonly number[], cursor: string): Lugar {
  for (const rumo of rumos) {
    for (let longe = 60; longe > 0; longe -= 0.25) {
      const aqui: Lugar = [x + Math.cos(rumo) * longe, y + Math.sin(rumo) * longe]
      ponteiro('pointermove', aqui)
      if (useFerramentaDoRelevo.getState().cursorDaAlca === cursor) return aqui
    }
  }
  throw new Error(`nenhuma alça ${cursor}`)
}
/** O canto de cima à direita. O giro fica logo depois dele, para fora. */
const cantoDe = (c: Lugar): Lugar => alca(c, Array.from({ length: 60 }, (_, k) => -Math.PI / 4 + (k % 2 === 0 ? 1 : -1) * k * 0.012), 'nesw-resize')
const PARA_O_GIRO = 1.1

const forro = (n: number): FloorPiece => ({ id: 'forro', shape: { kind: 'rect', cx: (n * GRADE) / 2, cy: (n * GRADE) / 2, w: n * GRADE, h: n * GRADE }, op: 'add', modifiers: {}, material: 'grama' }) as FloorPiece

export async function medirEditor(n: number, so: ReadonlySet<string>): Promise<{ readonly fases: Fase[]; readonly naMao: Record<string, number>; readonly memoria: number[] }> {
  const quer = (parte: string): boolean => so.size === 0 || so.has(parte)
  const memoria = [medidor.rss()]
  useMapStore.setState({ map: { ...createEmptyMap('m_terreno', 'Terreno', n, n, GRADE), floor: so.has('vazio') ? [] : [forro(n)] }, selection: [], past: [], future: [], pisoAtivo: 0, activeTool: 'select', camera: { x: 0, y: 0, scale: 1 } })
  const raiz = document.createElement('div')
  Object.defineProperties(raiz, { clientWidth: { value: TELA.largura }, clientHeight: { value: TELA.altura } })
  document.body.appendChild(raiz)
  novaFase('abrir vazio')
  let pronto = false
  tarefa(() => flushSync(() => createRoot(raiz).render(<Editor aoAbrir={() => (pronto = true)} />)))
  for (let k = 0; k < 600 && !pronto; k += 1) await sossegar(1)
  if (!pronto) throw new Error('o PixiCanvas não abriu')
  await sossegar(30)

  const m = n / 2
  olhar([m, m], 20)
  await sossegar(10)
  const store = useMapStore.getState()

  if (quer('caverna')) {
    store.setActiveTool('caverna')
    useFerramentaDaCaverna.setState({ modo: 'cavar', pincel: 3 })
    await arrastar('cavar, 1o traço', [[m - 20, m - 10], [m, m - 8], [m + 15, m - 12]])
    await arrastar('cavar, 2o traço', [[m - 10, m - 9], [m - 8, m + 10], [m + 12, m + 12]])
    useFerramentaDaCaverna.setState({ modo: 'salao' })
    await arrastar('abrir salão', [[m + 12, m - 12], [m + 34, m - 12], [m + 34, m + 6], [m + 14, m + 6], [m + 12, m - 11]], 2)
    useFerramentaDaCaverna.setState({ modo: 'niveis', nivel: 'alto' } as never)
    await arrastar('caverna, pintar nível', [[m + 18, m - 6], [m + 30, m - 4]])
  }
  if (quer('relevo')) {
    store.setActiveTool('relevo')
    const f = useFerramentaDoRelevo.getState()
    f.setModo('montanha')
    await arrastar('puxar montanha', [[m - 40, m + 20], [m - 22, m + 20]])
    f.setModo('altura')
    await arrastar('pintar altura', [[m - 10, m + 20], [m + 10, m + 22], [m + 20, m + 18]])
    f.setModo('penhasco')
    await arrastar('puxar penhasco', [[m - 40, m - 22], [m - 10, m - 24], [m + 20, m - 20]])
    f.setModo('material')
    await arrastar('pintar material', [[m - 10, m + 23], [m + 10, m + 23]])
    f.setModo('agua')
    await arrastar('puxar rio', [[m - 40, m + 20], [m - 10, m + 26], [m + 30, m + 25]])
  }
  if (quer('editar')) {
    store.setActiveTool('relevo')
    const f = useFerramentaDoRelevo.getState()
    f.mudarNovo('montanha', { andares: 3, altura: 9 })
    f.setModo('montanha')
    let c: Lugar = [m - 45, m - 45]
    await arrastar('montanha para editar', [c, [c[0] + 18, c[1]]])
    f.setModo('mover')
    await arrastar('escolher a montanha', [[c[0] + 1, c[1] + 1]])
    if (useFerramentaDoRelevo.getState().escolhido === null) throw new Error('o clique não escolheu a montanha')
    await arrastar('puxar ponto', [alca(c, [0], 'grab'), [c[0] + 30, c[1] + 2]])
    const [gx, gy] = cantoDe(c)
    await arrastar('girar', [[gx + PARA_O_GIRO, gy - PARA_O_GIRO], [gx + 4, gy + 14]])
    const canto = cantoDe(c)
    await arrastar('esticar', [canto, [canto[0] + 5, canto[1] - 5]])
    f.setMexer('somar')
    await arrastar('somar com o pincel', [[c[0], c[1] + 10], [c[0] + 4, c[1] + 26]])
    f.setMexer('pontos')
    await arrastar('mover a montanha', [[c[0] + 2, c[1] + 6], [c[0] + 14, c[1] + 16]])
    c = [c[0] + 12, c[1] + 10]
    f.setModo('plantas')
    f.mudarNovo('plantas', { tira: true, quais: 'tudo', tamanho: 8 })
    await arrastar('tirar plantas', [[c[0] - 20, c[1]], [c[0], c[1] + 18], [c[0] + 20, c[1]]])
  }
  if (quer('vulcao')) {
    store.setActiveTool('relevo')
    const f = useFerramentaDoRelevo.getState()
    f.setModo('vulcao')
    const v: Lugar = [m + 40, m]
    await arrastar('criar vulcão', [v, [v[0] + 24, v[1]]])
    novaFase('vulcão chega ao mapa')
    for (let k = 0; k < 400 && !useMapStore.getState().map.alturas?.some((a) => a.formas.some((q) => q.tipo === 'montanha' && q.vulcao !== undefined)); k += 1) await sossegar(1)
    await sossegar(20)
    f.setModo('mover')
    const id = useMapStore.getState().map.alturas?.[0]?.formas.find((q) => q.tipo === 'montanha' && q.vulcao !== undefined)?.id ?? null
    if (id === null) throw new Error('o vulcão não nasceu')
    f.escolher(id)
    await sossegar()
    const antes = useMapStore.getState().map.alturas
    // De dentro da borda da cratera: ali o clique pega a pedra dele, e não um rio.
    await arrastar('mover vulcão', [[v[0] + 11, v[1] - 9], [v[0] + 21, v[1] - 5]])
    if (useMapStore.getState().map.alturas === antes) console.log('AVISO: o vulcão não saiu do lugar')
  }
  memoria.push(medidor.rss())

  // ------------------------------ a cena cheia, parada e andando
  for (const [qual, px] of [['perto', 40], ['longe', Math.max(1.2, 1000 / n)]] as const) {
    olhar([m, m], px)
    await sossegar(20)
    novaFase(`parado, ${qual}`)
    for (let k = 0; k < 40; k += 1) {
      await respirar(1)
      quadro()
    }
    novaFase(`arrastar o mapa, ${qual}`)
    naTela('pointerdown', 1200, 700, 1)
    for (let k = 1; k <= 60; k += 1) {
      naTela('pointermove', 1200 - k * 14, 700 - k * 6, 1)
      await respirar(1)
      quadro()
    }
    naTela('pointerup', 360, 340, 1)
    await sossegar(20)
    novaFase(`zoom, ${qual}`)
    for (let k = 0; k < 40; k += 1) {
      tarefa(() => void raiz.firstElementChild?.dispatchEvent(new WheelEvent('wheel', { deltaY: k < 20 ? -40 : 40, clientX: 900, clientY: 500, bubbles: true, cancelable: true })))
      await respirar(1)
      quadro()
    }
    await sossegar(20)
  }
  novaFase('desfazer')
  tarefa(() => flushSync(() => useMapStore.getState().undo()))
  await sossegar()
  novaFase('refazer')
  tarefa(() => flushSync(() => useMapStore.getState().redo()))
  await sossegar()
  memoria.push(medidor.rss())
  return { fases: [...fases.values()], naMao, memoria }
}

export const mapaDeAgora = (): MapData => useMapStore.getState().map
