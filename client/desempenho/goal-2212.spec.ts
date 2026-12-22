// A MEDIDA DO GOAL DE 22/12/2026 (docs/planos/goal-2026-12-22.md, Frente I): as mesmas 6 cenas no build de antes e no
// de depois, com as repetições na mesma rodada. O que a comparação lê é uma linha JSON por cena e repetição.
//
//   1. abrir o mapa grande (200x200 do harness): a primeira pintura do chão e a maior tarefa longa
//   2. arrastar o mapa e dar zoom
//   3. arrastar uma ficha no mapa grande
//   4. cena escura com 20 fontes de luz e uma tocha andando, presa na ficha
//   5. taverna mobiliada na quantidade Muita, pelo programa: o tempo do Mobiliar, parado e arrastando
//   6. a jogadora numa cena com salas, névoa por ficha e luz
//
// COMO RODA: sozinho não roda (`LAB_GOAL_2212=1` liga; o `scripts/medir-desempenho.cjs` chama todos os specs desta pasta).
// O build medido vem por `LAB_DES_DIST` (o `playwright.desempenho.config.ts` o serve com `vite preview`); a porta, por
// `LAB_PORTA`. Variáveis daqui:
//   LAB_DES_SAIDA          o arquivo das linhas JSON
//   LAB_GOAL_ROTULO        o nome do build medido, que vai em cada linha (`antes`, `depois`)
//   LAB_GOAL_REPETICOES    quantas voltas nas 6 cenas (padrão 3)
//   LAB_GOAL_CENAS         pasta dos mapas congelados: o que falta nasce lá, o que existe é aberto como está. É o que faz
//                          os dois builds abrirem o MESMO arquivo, mesmo que a fábrica de mapas mude no meio
//   LAB_GOAL_PERFIL        pasta dos .cpuprofile: cada ação roda uma 2ª vez com o Profiler (fora dos números)
//   LAB_GOAL_FOTOS         pasta das fotos de conferência (o que estava na tela em cada cena)
//
// MÁQUINA OCUPADA: a tarefa longa em tempo de relógio cresce com os vizinhos. Por isso cada ação sai também com a maior
// tarefa em tempo de CPU da própria página (o rastreio do Chrome) e com a CPU por quadro: são as duas que se comparam.
import { appendFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { cpus, freemem } from 'node:os'
import { expect, test, type Browser, type BrowserContext, type CDPSession, type Page, type WebSocketRoute } from '@playwright/test'
import { SELETOR_DO_CANVAS_DO_MAPA } from '../e2e/helpers/canvasDoMapa'
import { esconderColunaDireita, mostrarColunaDireita } from '../e2e/helpers/colunaDireita'
import { fecharAsJogadoras, jogadoraEntra, mestreAtribui, type RedeDeMentira } from '../e2e/helpers/lanDeMentira'
import { abrirAventuraDeMentira } from '../e2e/helpers/mestreDeMentira'
import type { Light, MapData, Prop, Region, TipoMobilia, Token, Wall } from '../src/types/map'
import { gpuDaPagina } from './leiturasDaPagina'

const LIGADO = process.env.LAB_GOAL_2212 === '1'
const REPETICOES = Math.max(1, Number(process.env.LAB_GOAL_REPETICOES ?? '3'))
const SAIDA = process.env.LAB_DES_SAIDA ?? ''
const ROTULO = process.env.LAB_GOAL_ROTULO ?? 'sem-rotulo'
const CENAS = process.env.LAB_GOAL_CENAS ?? ''
const PERFIL = process.env.LAB_GOAL_PERFIL ?? ''
const FOTOS = process.env.LAB_GOAL_FOTOS ?? ''

const TELA = { width: 1280, height: 800 }
const G = 64
const CODIGO = 'GOAL22'
const JOGADORA = 'Ana'
const FICHA_DELA = 'ficha-da-jogadora'
const FICHA_DO_MESTRE = 'ficha-1'
const SALA_DA_TAVERNA = 'sala-taverna'
/** Upload de textura menor que isto não conta como pintura (ícone, letra). */
const TEXTURA_QUE_CONTA_PX = 64 * 64
/** Sem textura nova nem tarefa longa por este tempo: a tela assentou. */
const SOSSEGO_MS = 1500
const TETO_DO_SOSSEGO_MS = 25_000
/** O chão sai de um Worker: até ele chegar não há tarefa longa nem textura nova, e a tela parece assentada. */
const TETO_DO_CHAO_MS = 60_000
/** Quanto a jogadora anda por perna: a 40 px por casa cabe na tela dela (o painel cobre a esquerda) sem encostar na borda, que rola o mapa. */
const PASSEIO_DELA = { x: 7 * G, y: 0 }

test.use({ trace: 'off', video: 'off', viewport: TELA })

// ---------------------------------------------------------------- os mapas

/**
 * As fábricas do app, lidas só quando um mapa precisa nascer: com os mapas congelados (`LAB_GOAL_CENAS`) o spec não
 * carrega nada do `src/`, e mede mesmo com outro agente no meio de uma edição.
 */
async function lerFabricas() {
  const [{ createEmptyMap }, { serializeMap }, { criarMovel }, { mapaSintetico }] = await Promise.all([import('../src/lib/mapFactory'), import('../src/lib/mapFile'), import('../src/lib/mobilia'), import('./mapaSintetico')])
  return { createEmptyMap, serializeMap, criarMovel, mapaSintetico }
}
type Fabricas = Awaited<ReturnType<typeof lerFabricas>>

const casa = (x: number, y: number): { x: number; y: number } => ({ x: x * G, y: y * G })

function ficha(id: string, nome: string, x: number, y: number): Token {
  return { id, characterId: null, name: nome, ...casa(x, y), size: 1, image: null }
}

/** Uma sala retangular, com as portas abertas dadas por lado (0 = norte, 1 = leste, 2 = sul, 3 = oeste) e casa. */
function sala(id: string, x: number, y: number, w: number, h: number, portas: ReadonlyArray<{ lado: 0 | 1 | 2 | 3; em: number }> = []): { region: Region; walls: Wall[] } {
  const cantos = [casa(x, y), casa(x + w, y), casa(x + w, y + h), casa(x, y + h)]
  const walls: Wall[] = []
  cantos.forEach((a, lado) => {
    const b = cantos[(lado + 1) % 4]
    const comprimento = (lado % 2 === 0 ? w : h) * G
    const ponto = (d: number) => ({ x: a.x + ((b.x - a.x) * d) / comprimento, y: a.y + ((b.y - a.y) * d) / comprimento })
    const trecho = (de: number, ate: number, door: Wall['door']): void => {
      const p = ponto(de)
      const q = ponto(ate)
      if (ate > de) walls.push({ id: `${id}-${lado}-${walls.length}`, x1: p.x, y1: p.y, x2: q.x, y2: q.y, blocksLight: true, blocksMove: true, door, regionId: id, regionEdgeIndex: lado })
    }
    let inicio = 0
    for (const porta of portas.filter((p) => p.lado === lado).sort((p, q) => p.em - q.em)) {
      trecho(inicio, porta.em * G, null)
      trecho(porta.em * G, (porta.em + 1) * G, { open: true, locked: false, kind: 'normal' })
      inicio = (porta.em + 1) * G
    }
    trecho(inicio, comprimento, null)
  })
  return { region: { id, points: cantos, tag: 'region', fillColor: '#8a7a64', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id } }, walls }
}

function movel(f: Fabricas, tipo: TipoMobilia, id: string, x: number, y: number): Prop {
  return f.criarMovel(tipo, casa(x, y), G, id)
}

/** O chão pintado das salas e o de fora, como o mestre pinta: o balde em cada sala, por cima do chão inteiro. */
function pintado(map: MapData, daSala: string): MapData {
  return {
    ...map,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: (map.width * G) / 2, cy: (map.height * G) / 2, w: map.width * G, h: map.height * G }, op: 'add', modifiers: {} }],
    texturas: map.regions.flatMap((r) => [
      { id: `tx-sala-${r.id}`, tipo: 'sala' as const, regiao: r.id },
      { id: `tx-${r.id}`, tipo: 'balde' as const, textura: daSala, forca: 1, alvo: { tipo: 'regiao' as const, id: r.id } },
    ]),
  }
}

function mapaGrande(f: Fabricas): MapData {
  const map = f.mapaSintetico({ lado: 200 })
  const primeira = map.tokens[0]
  return { ...map, tokens: [...map.tokens, { ...ficha(FICHA_DELA, 'Guarda', 0, 0), x: primeira.x + 3 * map.grid, y: primeira.y }] }
}

/** O carimbo com mais coisa em volta (carimbos e pontos de desenho a até 10 casas): o trecho mais pesado de se arrastar de perto. */
function lugarMaisCheio(map: MapData): { x: number; y: number } {
  const carimbos = map.carimbos ?? []
  const pontos = [...carimbos, ...map.drawings.flatMap((d) => ('points' in d ? d.points : []))]
  const vizinhos = (c: { x: number; y: number }): number => pontos.filter((p) => Math.abs(p.x - c.x) < 10 * map.grid && Math.abs(p.y - c.y) < 10 * map.grid).length
  const melhor = carimbos.map((c) => ({ c, n: vizinhos(c) })).sort((a, b) => b.n - a.n)[0]
  if (melhor === undefined) throw new Error('o mapa grande não tem carimbo')
  return { x: melhor.c.x, y: melhor.c.y }
}

/** As 20 fontes paradas da cena 4: 10 tochas de pé, 6 braseiros e 4 lampiões. */
const FONTES: ReadonlyArray<[TipoMobilia, number, number]> = [
  ['tochaDePe', 2.5, 2.5], ['tochaDePe', 7.5, 2.5], ['braseiro', 5, 5], ['tochaDePe', 2.5, 12.5], ['braseiro', 7, 11.5],
  ['tochaDePe', 11.5, 2.5], ['lampiao', 14, 5], ['tochaDePe', 17.5, 2.5], ['braseiro', 12, 11.5], ['tochaDePe', 17.5, 12.5],
  ['tochaDePe', 21.5, 2.5], ['braseiro', 24, 5], ['tochaDePe', 26.5, 2.5], ['lampiao', 21.5, 12.5], ['braseiro', 25, 11.5],
  ['lampiao', 2.5, 7], ['tochaDePe', 14.5, 13], ['lampiao', 18, 6], ['braseiro', 26.5, 7], ['tochaDePe', 23, 13],
]

/** Cena 4: masmorra escura de três salas em fila, com as portas na linha em que a tocha anda. */
function mapaEscuro(f: Fabricas): MapData {
  const salas = [
    sala('oeste', 1, 1, 9, 13, [{ lado: 1, em: 7 }]),
    sala('meio', 10, 1, 10, 13, [{ lado: 3, em: 5 }, { lado: 1, em: 7 }]),
    sala('leste', 20, 1, 8, 13, [{ lado: 3, em: 5 }]),
  ]
  const tocha: Light = { id: 'tocha-na-mao', ...casa(4.5, 8.5), radius: 4 * G, color: '#ffd29c', intensity: 0.85, attachedTokenId: FICHA_DELA, crepita: true }
  const base = f.createEmptyMap('goal-escuro', 'Masmorra', 29, 15, G)
  return pintado(
    {
      ...base,
      showGrid: false,
      dark: true,
      tema: { id: 'escuro' },
      regions: salas.map((s) => s.region),
      walls: salas.flatMap((s) => s.walls),
      props: FONTES.map(([tipo, x, y], i) => movel(f, tipo, `fonte-${i + 1}`, x, y)),
      lights: [tocha],
      tokens: [ficha(FICHA_DO_MESTRE, 'Vigia', 15.5, 10.5), ficha(FICHA_DELA, 'Guarda', 4.5, 8.5)],
    },
    'piso-de-masmorra',
  )
}

/** Cena 5: uma sala média de 12 x 9 casas, vazia: quem a mobilia é o programa. */
function mapaDaTaverna(f: Fabricas): MapData {
  const s = sala(SALA_DA_TAVERNA, 2, 1, 12, 9, [{ lado: 2, em: 5 }])
  const base = f.createEmptyMap('goal-taverna', 'Taverna', 16, 13, G)
  return pintado(
    { ...base, showGrid: false, regions: [s.region], walls: s.walls.map((w) => ({ ...w, material: 'troncos' as const })), tokens: [ficha(FICHA_DO_MESTRE, 'Vigia', 13.5, 11.5), ficha(FICHA_DELA, 'Guarda', 7.5, 11.5)] },
    'assoalho-claro',
  )
}

/** Cena 6: duas casas e um salão em volta de um corredor, névoa por ficha, no escuro, com luz em cada cômodo. */
function mapaDaJogadora(f: Fabricas): MapData {
  const salas = [
    sala('casa-a', 2, 1, 8, 6, [{ lado: 2, em: 3 }]),
    sala('casa-b', 13, 1, 8, 6, [{ lado: 2, em: 3 }]),
    sala('salao', 2, 10, 19, 5, [{ lado: 0, em: 4 }, { lado: 0, em: 13 }]),
  ]
  const base = f.createEmptyMap('goal-jogadora', 'Vila', 24, 16, G)
  const luzes: ReadonlyArray<[TipoMobilia, number, number]> = [['lampiao', 3.5, 2.5], ['tochaDePe', 8.5, 5.5], ['lampiao', 14.5, 2.5], ['braseiro', 18, 4], ['tochaDePe', 5, 13], ['braseiro', 11.5, 12.5], ['lampiao', 18.5, 13], ['tochaDePe', 11.5, 7.5]]
  const pecas: ReadonlyArray<[TipoMobilia, number, number]> = [['mesa', 6, 3.5], ['bau', 8.5, 2.5], ['camaDeCasal', 19.5, 2.5], ['mesa', 16, 4], ['barril', 3.5, 13.5], ['barril', 4.5, 13.5], ['mesa', 15, 12.5]]
  return pintado(
    {
      ...base,
      showGrid: false,
      dark: true,
      tema: { id: 'noite' },
      fog: { mode: 'per-token', revealed: [] },
      regions: salas.map((s) => s.region),
      walls: salas.flatMap((s) => s.walls),
      props: [...luzes.map(([t, x, y], i) => movel(f, t, `luz-${i + 1}`, x, y)), ...pecas.map(([t, x, y], i) => movel(f, t, `peca-${i + 1}`, x, y))],
      tokens: [ficha(FICHA_DO_MESTRE, 'Vigia', 21.5, 8.5), ficha(FICHA_DELA, 'Guarda', 5.5, 8.5)],
    },
    'assoalho-claro',
  )
}

interface Cenario {
  aventura: string
  arquivos: Record<string, string>
  map: MapData
}

/** O mapa no formato do disco: o congelado de `LAB_GOAL_CENAS`, se há; senão nasce agora (e fica lá). */
async function cenario(nome: string, montar: (f: Fabricas) => MapData): Promise<Cenario> {
  const arquivo = `${CENAS}/${nome}.json`
  const aventura = `Goal ${nome}`
  let texto: string
  if (CENAS !== '' && existsSync(arquivo)) texto = readFileSync(arquivo, 'utf8')
  else {
    const f = await lerFabricas()
    texto = f.serializeMap({ ...montar(f), name: aventura })
    if (CENAS !== '') {
      mkdirSync(CENAS, { recursive: true })
      writeFileSync(arquivo, texto)
    }
  }
  const pasta = `C:/appdata/maps/map_goal_${nome}`
  const indice = { version: 1, id: `adv_goal_${nome}`, name: aventura, startSceneId: 'cena', scenes: [{ id: 'cena', name: aventura, file: 'map.json' }] }
  return { aventura, arquivos: { [`${pasta}/map.json`]: texto, [`${pasta}/adventure.json`]: JSON.stringify(indice) }, map: JSON.parse(texto) as MapData } // as: o texto acabou de sair de `serializeMap`
}

// ---------------------------------------------------------------- na página

type ChaveDoApp = 'appMestre' | 'appJogador'

interface Des {
  quadros: number[]
  longas: number[][]
  /** [instante, px] de cada textura que subiu à placa. */
  texturas: number[][]
  cliques: number[]
  canvas: number[]
  /** O primeiro quadro em que a camada do chão tinha algo desenhável. */
  chao: number | null
}
interface NoDoPalco {
  label?: string
  visible: boolean
  texture?: { width: number }
  children?: NoDoPalco[]
}
interface MundoNaSonda {
  scale: { x: number }
  toGlobal: (p: { x: number; y: number }) => { x: number; y: number }
}
interface AppNaSonda {
  stage: NoDoPalco & { children: Array<NoDoPalco & MundoNaSonda> }
  canvas: HTMLCanvasElement
}
interface EstadoDoMapa {
  map: MapData
  setActiveTool: (ferramenta: string) => void
  mobiliarSala: (pedido: { salaId: string; modeloId: string; modo: 'trocar'; vez: number; opcoes: { quantidade: 'cheia' } }, chave: string) => { postos: readonly string[]; recusa?: string } | null
}
interface JanelaDaMedida {
  __des: Des
  __labSonda?: {
    appMestre?: AppNaSonda
    appJogador?: AppNaSonda
    mapStore?: { getState: () => EstadoDoMapa }
    adventureStore?: { setState: (s: { cameraRequest: { camera: { scale: number; x: number; y: number } } }) => void }
  }
  __emitTauri?: (event: string, payload: unknown) => void
  __TAURI_INTERNALS__?: { invoke: (cmd: string, args?: unknown, opcoes?: unknown) => Promise<unknown> }
}

/** Roda antes de qualquer script da página: quadros, tarefas longas, texturas que sobem à placa, cliques e a chegada do chão. */
function coletor(texturaQueConta: number): void {
  const des: Des = { quadros: [], longas: [], texturas: [], cliques: [], canvas: [], chao: null }
  const janela = window as unknown as JanelaDaMedida // as: campos nossos pendurados no window
  janela.__des = des
  const lado = (v: unknown): number => (typeof v === 'number' ? v : 0)
  for (const nome of ['texImage2D', 'texSubImage2D'] as const) {
    const original = Reflect.get(WebGL2RenderingContext.prototype, nome) as (...a: unknown[]) => unknown // as: as duas têm várias assinaturas; aqui só repassa
    const largura = nome === 'texImage2D' ? 3 : 4
    Reflect.set(WebGL2RenderingContext.prototype, nome, function (this: WebGL2RenderingContext, ...args: unknown[]) {
      const fonte = args[args.length - 1]
      const daFonte = typeof fonte === 'object' && fonte !== null && 'width' in fonte && 'height' in fonte
      const px = daFonte ? lado(fonte.width) * lado(fonte.height) : args.length >= 9 && fonte !== null ? lado(args[largura]) * lado(args[largura + 1]) : 0
      if (px >= texturaQueConta) des.texturas.push([performance.now(), px])
      return original.apply(this, args)
    })
  }
  const temDesenho = (no: NoDoPalco): boolean => no.visible && ((no.texture !== undefined && no.texture.width > 1) || (no.children ?? []).some(temDesenho))
  const achar = (no: NoDoPalco, fundo: number): NoDoPalco | null => {
    if (no.label === 'texturas') return no
    if (fundo === 0) return null
    for (const f of no.children ?? []) {
      const r = achar(f, fundo - 1)
      if (r !== null) return r
    }
    return null
  }
  let camadaDoChao: NoDoPalco | null = null
  const laco = (t: number): void => {
    des.quadros.push(t)
    if (des.chao === null) {
      const palco = (janela.__labSonda?.appMestre ?? janela.__labSonda?.appJogador)?.stage
      if (palco !== undefined && palco !== null) {
        camadaDoChao ??= achar(palco, 4)
        if (camadaDoChao !== null && temDesenho(camadaDoChao)) des.chao = t
      }
    }
    requestAnimationFrame(laco)
  }
  requestAnimationFrame(laco)
  new PerformanceObserver((lista) => {
    for (const e of lista.getEntries()) des.longas.push([e.startTime, e.duration])
  }).observe({ type: 'longtask', buffered: true })
  document.addEventListener(
    'click',
    () => {
      des.cliques.push(performance.now())
      performance.mark('goal-clique')
    },
    true,
  )
  new MutationObserver((mudancas) => {
    for (const m of mudancas) for (const n of Array.from(m.addedNodes)) if (n instanceof HTMLCanvasElement || (n instanceof Element && n.querySelector('canvas') !== null)) des.canvas.push(performance.now())
  }).observe(document, { childList: true, subtree: true })
}

const agora = (page: Page): Promise<number> => page.evaluate(() => performance.now())

/** O instante de agora, marcado também no rastreio (`tarefasDoTraco` conta dali). */
const marcarInicio = (page: Page): Promise<number> => page.evaluate(() => performance.mark('goal-inicio').startTime)

/** [começo desde a marca, tempo de relógio, tempo de CPU], em ms. */
type Tarefa = [number, number, number]
interface EventoDoTraco {
  name: string
  pid: number
  tid: number
  ts: number
  dur?: number
  tdur?: number
}

/** Liga o rastreio das tarefas no navegador da página (cada tela mora no seu navegador). */
async function rastrear(page: Page): Promise<void> {
  await page.context().browser()?.startTracing(undefined, { categories: ['-*', 'disabled-by-default-devtools.timeline', 'blink.user_timing'] })
}

/** Desliga o rastreio e devolve as tarefas da thread principal desde a última `marca`, da mais cara em CPU para a menos. */
async function tarefasDoTraco(page: Page, marca: 'goal-inicio' | 'goal-clique'): Promise<Tarefa[]> {
  const bruto = await page.context().browser()?.stopTracing()
  if (bruto === undefined) throw new Error('página sem navegador')
  const { traceEvents } = JSON.parse(bruto.toString('utf8')) as { traceEvents: EventoDoTraco[] } // as: o formato do rastreio do Chrome
  const inicio = traceEvents.filter((e) => e.name === marca).sort((a, b) => b.ts - a.ts)[0]
  if (inicio === undefined) throw new Error(`o rastreio não tem a marca ${marca}`)
  return traceEvents
    .filter((e) => e.name === 'RunTask' && e.pid === inicio.pid && e.tid === inicio.tid && e.ts + (e.dur ?? 0) >= inicio.ts)
    .map((e): Tarefa => [Math.round((e.ts - inicio.ts) / 1000), r1((e.dur ?? 0) / 1000), r1((e.tdur ?? 0) / 1000)])
    .sort((a, b) => b[2] - a[2])
}

/**
 * Espera a tela assentar: nenhuma textura nova e nenhuma tarefa longa por `SOSSEGO_MS`. Devolve o instante da última
 * das duas (a tela ficou pronta ali) ou `null` se passou do teto sem assentar.
 */
async function assentar(page: Page, desde: number): Promise<number | null> {
  const fim = Date.now() + TETO_DO_SOSSEGO_MS
  for (;;) {
    const r = await page.evaluate((d) => {
      const { texturas, longas } = (window as unknown as JanelaDaMedida).__des // as: o coletor pendurou no window
      const ultimo = Math.max(d, ...texturas.slice(-1).map(([t]) => t), ...longas.slice(-1).map(([t, dur]) => t + dur))
      return { ultimo, parado: performance.now() - ultimo }
    }, desde)
    if (r.parado >= SOSSEGO_MS) return r.ultimo
    if (Date.now() > fim) return null
    await page.waitForTimeout(200)
  }
}

// ---------------------------------------------------------------- a medida

type Papel = 'mestre' | 'jogadora'
interface Tela {
  page: Page
  papel: Papel
  cdp: CDPSession
}
type Extra = Record<string, unknown>
interface Medida {
  papel: Papel
  acao: string
  quadros: number
  p50_ms: number
  p95_ms: number
  p99_ms: number
  max_ms: number
  longas_n: number
  /** A maior tarefa longa, em tempo de relógio (sobe com a máquina ocupada). */
  longa_max_ms: number
  /** A maior tarefa em tempo de CPU da página: a que se compara. */
  tarefa_cpu_max_ms: number
  cpu_ms_por_quadro: number
  cpu_ms_por_s: number
  /** Quanto da máquina inteira estava ocupado durante a ação (os outros programas contam): acima de ~60%, desconfie. */
  maquina_pct: number
  extra?: Extra
}

const r1 = (n: number): number => Math.round(n * 10) / 10
const pct = (ordenado: readonly number[], p: number): number => (ordenado.length === 0 ? 0 : ordenado[Math.floor((ordenado.length - 1) * p)])

function relogioDaMaquina(): { ocupado: number; total: number } {
  let ocupado = 0
  let total = 0
  for (const { times } of cpus()) {
    const soma = times.user + times.nice + times.sys + times.idle + times.irq
    total += soma
    ocupado += soma - times.idle
  }
  return { ocupado, total }
}

async function cpuDaPagina(cdp: CDPSession): Promise<number> {
  const { metrics } = await cdp.send('Performance.getMetrics')
  return (metrics.find((m) => m.name === 'TaskDuration')?.value ?? 0) * 1000
}

async function novaTela(page: Page, papel: Papel): Promise<Tela> {
  const cdp = await page.context().newCDPSession(page)
  await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
  return { page, papel, cdp }
}

let perfis = 0

/** Só com `LAB_GOAL_PERFIL` (rodada à parte: o Profiler pesa nos números). */
async function ligarOPerfil(cdp: CDPSession): Promise<void> {
  if (PERFIL === '') return
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
  await cdp.send('Profiler.start')
}

async function gravarOPerfil({ cdp, papel }: Pick<Tela, 'cdp' | 'papel'>, acao: string): Promise<void> {
  if (PERFIL === '') return
  mkdirSync(PERFIL, { recursive: true })
  const { profile } = await cdp.send('Profiler.stop')
  writeFileSync(`${PERFIL}/${test.info().title.replace(/^.*cena/, 'cena').slice(0, 6).trim().replace(' ', '')}-${String(++perfis).padStart(2, '0')}-${papel}-${acao}.cpuprofile`, JSON.stringify(profile))
}

/** Mede `acao` em todas as telas ao mesmo tempo. Com `LAB_GOAL_PERFIL`, repete a ação com o Profiler e grava o arquivo. */
async function medir(acao: string, telas: readonly Tela[], fazer: () => Promise<Extra | void>): Promise<Medida[]> {
  for (const { page } of telas) await rastrear(page)
  const maquinaAntes = relogioDaMaquina()
  const antes = await Promise.all(telas.map(async (t) => ({ t: await marcarInicio(t.page), cpu: await cpuDaPagina(t.cdp) })))
  const extra = await fazer()
  const depois = await Promise.all(telas.map(async (t) => ({ t: await agora(t.page), cpu: await cpuDaPagina(t.cdp) })))
  const maquina = relogioDaMaquina()
  const tarefas: Tarefa[][] = []
  for (const { page } of telas) tarefas.push(await tarefasDoTraco(page, 'goal-inicio'))
  const medidas = await Promise.all(
    telas.map(async (tela, i): Promise<Medida> => {
      const { intervalos, longas } = await tela.page.evaluate(
        ([a, b]) => {
          const des = (window as unknown as JanelaDaMedida).__des // as: o coletor pendurou no window
          const q = des.quadros.filter((t) => t >= a && t <= b)
          return { intervalos: q.slice(1).map((t, k) => t - q[k]), longas: des.longas.filter(([t, d]) => t + d >= a && t <= b).map(([, d]) => d) }
        },
        [antes[i].t, depois[i].t],
      )
      const q = intervalos.sort((x, y) => x - y)
      const cpu = depois[i].cpu - antes[i].cpu
      return {
        papel: tela.papel,
        acao,
        quadros: q.length,
        p50_ms: r1(pct(q, 0.5)),
        p95_ms: r1(pct(q, 0.95)),
        p99_ms: r1(pct(q, 0.99)),
        max_ms: r1(q[q.length - 1] ?? 0),
        longas_n: longas.length,
        longa_max_ms: r1(Math.max(0, ...longas)),
        tarefa_cpu_max_ms: tarefas[i][0]?.[2] ?? 0,
        cpu_ms_por_quadro: Math.round((cpu / Math.max(1, q.length)) * 100) / 100,
        cpu_ms_por_s: r1((cpu * 1000) / Math.max(1, depois[i].t - antes[i].t)),
        maquina_pct: Math.round((100 * (maquina.ocupado - maquinaAntes.ocupado)) / Math.max(1, maquina.total - maquinaAntes.total)),
        ...(extra === undefined ? {} : { extra }),
      }
    }),
  )
  for (const m of medidas) console.log(`    ${m.papel.padEnd(8)} ${acao.padEnd(30)} p50 ${m.p50_ms} p95 ${m.p95_ms} longa ${m.longa_max_ms} (cpu ${m.tarefa_cpu_max_ms}) cpu/q ${m.cpu_ms_por_quadro} maquina ${m.maquina_pct}% ${extra === undefined ? '' : JSON.stringify(extra)}`)
  await perfilar(acao, telas, fazer)
  await telas[0].page.waitForTimeout(500)
  return medidas
}

async function perfilar(acao: string, telas: readonly Tela[], fazer: () => Promise<Extra | void>): Promise<void> {
  if (PERFIL === '') return
  for (const { cdp } of telas) await ligarOPerfil(cdp)
  await fazer()
  for (const tela of telas) await gravarOPerfil(tela, acao)
}

function gravar(cena: number, nome: string, repeticao: number, gpu: string, medidas: readonly Medida[]): void {
  const linha = { rotulo: ROTULO, cena, nome, repeticao, hora: new Date().toISOString(), gpu, ram_livre_gb: r1(freemem() / 1073741824), medidas }
  if (SAIDA !== '') appendFileSync(SAIDA, `${JSON.stringify(linha)}\n`)
}

// ---------------------------------------------------------------- câmera e gestos

/** Onde um ponto do mundo está na tela, pelo mundo do Pixi (o primeiro filho do palco nas duas telas). */
async function naTela(page: Page, app: ChaveDoApp, p: { x: number; y: number }): Promise<{ x: number; y: number; escala: number }> {
  return page.evaluate(
    ({ k, p: q }) => {
      const a = (window as unknown as JanelaDaMedida).__labSonda?.[k] // as: a sonda do app
      if (a === undefined) throw new Error(`a sonda não tem ${k}: build sem VITE_LAB_SONDA=1?`)
      const mundo = a.stage.children[0]
      const g = mundo.toGlobal(q)
      const r = a.canvas.getBoundingClientRect()
      return { x: r.left + g.x, y: r.top + g.y, escala: mundo.scale.x }
    },
    { k: app, p },
  )
}

/** O meio do mapa que está à vista: o maior trecho da linha do meio do canvas sem painel por cima. */
async function meioLivre(page: Page): Promise<{ x: number; y: number; w: number; h: number }> {
  const r = await page.locator(SELETOR_DO_CANVAS_DO_MAPA).first().evaluate((canvas) => {
    const c = canvas.getBoundingClientRect()
    const y = c.top + c.height / 2
    let melhor = { de: 0, ate: 0 }
    let de: number | null = null
    for (let x = Math.ceil(c.left); x <= c.right; x += 4) {
      const livre = x < c.right && document.elementFromPoint(x, y) === canvas
      if (livre && de === null) de = x
      if (!livre && de !== null) {
        if (x - de > melhor.ate - melhor.de) melhor = { de, ate: x }
        de = null
      }
    }
    if (de !== null && c.right - de > melhor.ate - melhor.de) melhor = { de, ate: c.right }
    return { x: (melhor.de + melhor.ate) / 2, y, w: melhor.ate - melhor.de, h: c.height }
  })
  if (r.w < 300) throw new Error(`o mapa à vista tem só ${r.w} px de largura: um painel cobre o canvas`)
  return r
}

/** Mestre: põe a casa em `px` px, com o ponto do mundo no meio livre da tela, e espera assentar. */
async function enquadrar(page: Page, mundo: { x: number; y: number }, grade: number, px: number): Promise<void> {
  const meio = await meioLivre(page)
  const desde = await agora(page)
  await page.evaluate(
    ({ m, q, s }) => {
      const sonda = (window as unknown as JanelaDaMedida).__labSonda // as: a sonda do app
      const r = sonda?.appMestre?.canvas.getBoundingClientRect()
      sonda?.adventureStore?.setState({ cameraRequest: { camera: { scale: s, x: m.x - (r?.left ?? 0) - q.x * s, y: m.y - (r?.top ?? 0) - q.y * s } } })
    },
    { m: meio, q: mundo, s: px / grade },
  )
  await assentar(page, desde)
}

/** Jogadora: aproxima com a roda na própria ficha até a casa ter `px` px. */
async function aproximarNaFicha(page: Page, mundo: { x: number; y: number }, grade: number, px: number): Promise<void> {
  for (let i = 0; i < 60; i++) {
    const p = await naTela(page, 'appJogador', mundo)
    const falta = px / (grade * p.escala)
    if (falta > 0.9 && falta < 1.15) break
    await page.mouse.move(p.x, p.y)
    await page.mouse.wheel(0, falta > 1 ? -100 : 100)
    await page.waitForTimeout(80)
  }
  await assentar(page, await agora(page))
}

async function arrastar(page: Page, botao: 'left' | 'middle', caminho: (t: number) => { x: number; y: number }, duracao: number): Promise<void> {
  const p0 = caminho(0)
  await page.mouse.move(p0.x, p0.y)
  await page.mouse.down({ button: botao })
  const inicio = Date.now()
  for (let t = 0; t < 1; ) {
    t = Math.min(1, (Date.now() - inicio) / duracao)
    const p = caminho(t)
    await page.mouse.move(p.x, p.y)
    await page.waitForTimeout(16)
  }
  await page.waitForTimeout(120)
  await page.mouse.up({ button: botao })
}

/** Voltas num círculo a partir do próprio ponto. Duas inteiras: o mapa termina onde começou. */
const circulo = (c: { x: number; y: number }, raio: number, voltas = 2) => (t: number) => ({ x: c.x - raio + raio * Math.cos(t * Math.PI * 2 * voltas), y: c.y + raio * Math.sin(t * Math.PI * 2 * voltas) })
/** As voltas da jogadora param antes de fechar: na tela dela, arrasto que solta onde pegou é um toque no chão, e a ficha anda até lá. */
const VOLTAS_DELA = 1.875

async function zoomDentroEFora(page: Page, c: { x: number; y: number }): Promise<void> {
  await page.mouse.move(c.x, c.y)
  for (const sentido of [-100, 100]) {
    for (let i = 0; i < 18; i++) {
      await page.mouse.wheel(0, sentido)
      await page.waitForTimeout(90)
    }
  }
}

async function lugarDa(mestre: Page, lista: 'tokens' | 'props', id: string): Promise<{ x: number; y: number }> {
  return mestre.evaluate(
    ({ l, i }) => {
      const achado = (window as unknown as JanelaDaMedida).__labSonda?.mapStore?.getState().map[l].find((c) => c.id === i) // as: a sonda do app
      if (achado === undefined) throw new Error(`${i} não está no mapa`)
      return { x: achado.x, y: achado.y }
    },
    { l: lista, i: id },
  )
}

/**
 * Leva a coisa (ficha ou objeto) `rumo` px do mundo e traz de volta, com o mouse, em `quem`. Confere no mapa do MESTRE que
 * ela andou: arrasto que não pegou mediria o mapa parado.
 */
async function levarETrazer(mestre: Page, quem: Tela, lista: 'tokens' | 'props', id: string, rumo: { x: number; y: number }): Promise<Extra> {
  const app: ChaveDoApp = quem.papel === 'mestre' ? 'appMestre' : 'appJogador'
  if (quem.papel === 'mestre') await soltarASelecao(mestre)
  const de = await lugarDa(mestre, lista, id)
  const andou: number[] = []
  for (const alvo of [{ x: de.x + rumo.x, y: de.y + rumo.y }, de]) {
    const origem = await lugarDa(mestre, lista, id)
    const a = await naTela(quem.page, app, origem)
    const b = await naTela(quem.page, app, alvo)
    await arrastar(quem.page, 'left', (t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }), 1500)
    await quem.page.waitForTimeout(700)
    const agoraEm = await lugarDa(mestre, lista, id)
    andou.push(Math.round(Math.hypot(agoraEm.x - origem.x, agoraEm.y - origem.y)))
  }
  if (andou.includes(0)) throw new Error(`${id} não andou com o arrasto (${quem.papel}): ${andou.join(' e ')} px`)
  return { andou_px: andou }
}

/** A ferramenta Selecionar, sem nada escolhido. */
async function soltarASelecao(mestre: Page): Promise<void> {
  await mestre.evaluate(() => (window as unknown as JanelaDaMedida).__labSonda?.mapStore?.getState().setActiveTool('select')) // as: a sonda do app
}

// ---------------------------------------------------------------- a mesa

const contextos: BrowserContext[] = []
const navegadores: Browser[] = []

async function fotografar(page: Page, nome: string): Promise<void> {
  if (FOTOS === '') return
  mkdirSync(FOTOS, { recursive: true })
  await page.screenshot({ path: `${FOTOS}/${nome}.jpg`, type: 'jpeg', quality: 80 })
}

/** O que a abertura custou, contado do clique (mestre), da ficha atribuída (jogadora) ou do Mobiliar. Quem chama já ligou o `rastrear`. */
async function custoDeAbrir(tela: Tela, desde: number, marca: 'goal-inicio' | 'goal-clique', maquinaAntes: ReturnType<typeof relogioDaMaquina>, acao = 'abrir'): Promise<Medida> {
  await tela.page.waitForFunction(() => (window as unknown as JanelaDaMedida).__des.chao !== null, undefined, { timeout: TETO_DO_CHAO_MS, polling: 200 }) // as: o coletor pendurou no window
  const pronto = await assentar(tela.page, desde)
  await gravarOPerfil(tela, acao)
  const maquina = relogioDaMaquina()
  const tarefas = await tarefasDoTraco(tela.page, marca)
  const lido = await tela.page.evaluate((d) => {
    const des = (window as unknown as JanelaDaMedida).__des // as: o coletor pendurou no window
    return { chao: des.chao, longas: des.longas.filter(([t, dur]) => t + dur >= d).map(([, dur]) => dur), texturas: des.texturas.filter(([t]) => t >= d).length }
  }, desde)
  const medida: Medida = {
    papel: tela.papel, acao, quadros: 0, p50_ms: 0, p95_ms: 0, p99_ms: 0, max_ms: 0, cpu_ms_por_quadro: 0, cpu_ms_por_s: 0,
    longas_n: lido.longas.length,
    longa_max_ms: r1(Math.max(0, ...lido.longas)),
    tarefa_cpu_max_ms: tarefas[0]?.[2] ?? 0,
    maquina_pct: Math.round((100 * (maquina.ocupado - maquinaAntes.ocupado)) / Math.max(1, maquina.total - maquinaAntes.total)),
    extra: {
      chao_ms: lido.chao === null ? null : Math.round(lido.chao - desde),
      pronto_ms: pronto === null ? null : Math.round(pronto - desde),
      texturas: lido.texturas,
      // As mais caras, [começo desde o clique, relógio, CPU]: diz em que fase da abertura cada uma cai.
      tarefas: tarefas.slice(0, 6),
    },
  }
  console.log(`    ${tela.papel.padEnd(8)} ${acao.padEnd(30)} ${JSON.stringify(medida.extra)} maquina ${medida.maquina_pct}%`)
  return medida
}

interface Mesa {
  mestre: Tela
  abrir: Medida
  gpu: string
  baseURL: string
  erros: string[]
}

async function abrirOMestre(browser: Browser, baseURL: string, c: Cenario): Promise<Mesa> {
  const contexto = await browser.newContext({ baseURL, viewport: TELA })
  contextos.push(contexto)
  const page = await contexto.newPage()
  const erros: string[] = []
  page.on('pageerror', (e) => erros.push(`mestre: ${e.message}`))
  await page.addInitScript(coletor, TEXTURA_QUE_CONTA_PX)
  const maquinaAntes = relogioDaMaquina()
  const mestre = await novaTela(page, 'mestre')
  await ligarOPerfil(mestre.cdp)
  await rastrear(page)
  await abrirAventuraDeMentira(page, c.arquivos, c.aventura, CODIGO)
  const clique = await page.evaluate(() => {
    const { cliques, canvas } = (window as unknown as JanelaDaMedida).__des // as: o coletor pendurou no window
    return cliques.filter((t) => t <= canvas[0]).pop() ?? canvas[0]
  })
  const abrir = await custoDeAbrir(mestre, clique, 'goal-clique', maquinaAntes)
  await esconderColunaDireita(page)
  await soltarASelecao(page)
  return { mestre, abrir, gpu: await gpuDaPagina(page), baseURL, erros }
}

/** A mesa online do mestre já aberto e a jogadora noutro navegador (outro processo de placa), como em outra máquina. */
async function entrarAJogadora(browser: Browser, mesa: Mesa): Promise<{ jogadora: Tela; abrir: Medida }> {
  const mestre = mesa.mestre.page
  const rede: RedeDeMentira = { mestre, codigo: CODIGO, sockets: new Map<string, WebSocketRoute>(), fila: Promise.resolve(), pedidos: [] }
  await mestre.exposeFunction('__goalParaJogadora', (clientId: string, texto: string) => rede.sockets.get(clientId)?.send(texto))
  // O Tauri de mentira de `mestreDeMentira.ts` não tem rede: o `net_send` passa a ir ao socket, e o que ela manda chega
  // pelo nome que `lanDeMentira.ts` chama.
  await mestre.evaluate(() => {
    const janela = window as unknown as JanelaDaMedida & { __goalParaJogadora: (c: string, t: string) => void } // as: os campos de mentira
    const tauri = janela.__TAURI_INTERNALS__
    if (tauri === undefined) throw new Error('sem o Tauri de mentira')
    const original = tauri.invoke
    tauri.invoke = async (cmd, args, opcoes) => {
      if (cmd !== 'net_send') return original(cmd, args, opcoes)
      const { clientId, msg } = args as { clientId: string; msg: unknown } // as: os argumentos do `net_send` do app
      janela.__goalParaJogadora(clientId, JSON.stringify(msg))
      return null
    }
    window.__apEmitirTauri = janela.__emitTauri
  })
  await mostrarColunaDireita(mestre)
  await mestre.getByRole('tab', { name: 'Grupo' }).click()
  await mestre.getByRole('button', { name: 'Abrir mesa online' }).click()
  await expect(mestre.getByText(CODIGO).first()).toBeVisible()
  const uso = test.info().project.use
  const dela = await browser.browserType().launch({ ...uso.launchOptions, headless: uso.headless ?? true, ...(uso.channel ? { channel: uso.channel } : {}) })
  navegadores.push(dela)
  const page = await jogadoraEntra(dela, mesa.baseURL, rede, { clientId: 'c1', nome: JOGADORA, viewport: TELA, espera: 30_000, antesDeAbrir: async (p) => { await p.addInitScript(coletor, TEXTURA_QUE_CONTA_PX) } })
  page.on('pageerror', (e) => mesa.erros.push(`jogadora: ${e.message}`))
  const jogadora = await novaTela(page, 'jogadora')
  const maquinaAntes = relogioDaMaquina()
  await ligarOPerfil(jogadora.cdp)
  await rastrear(page)
  const desde = await marcarInicio(page)
  await mestreAtribui(mestre, JOGADORA, 'Guarda')
  await page.locator(SELETOR_DO_CANVAS_DO_MAPA).first().waitFor({ timeout: 60_000 })
  const abrir = await custoDeAbrir(jogadora, desde, 'goal-inicio', maquinaAntes)
  await esconderColunaDireita(mestre)
  return { jogadora, abrir }
}

/** Os três gestos da jogadora: parada, arrastando o mapa e dando zoom (o arrasto começa longe da ficha, que é dela). */
async function passearNaTelaDela(jogadora: Tela, telas: readonly Tela[]): Promise<Medida[]> {
  const { page } = jogadora
  const meio = await meioLivre(page)
  const longe = { x: meio.x + meio.w * 0.3, y: meio.y + meio.h * 0.28 }
  return [
    ...(await medir('parado', telas, () => page.waitForTimeout(3000))),
    ...(await medir('arrastar-mapa', telas, () => arrastar(page, 'left', circulo(longe, 120, VOLTAS_DELA), 3000))),
    ...(await medir('zoom', telas, () => zoomDentroEFora(page, meio))),
  ]
}

// ---------------------------------------------------------------- as cenas

test.afterEach(async () => {
  await fecharAsJogadoras()
  await Promise.all(contextos.splice(0).map((c) => c.close()))
  await Promise.all(navegadores.splice(0).map((b) => b.close()))
})

for (let volta = 1; volta <= REPETICOES; volta++) {
  test(`goal 22/12, volta ${volta}: cenas 1 a 3, o mapa grande`, async ({ browser, baseURL }) => {
    test.skip(!LIGADO || baseURL === undefined, 'só com LAB_GOAL_2212=1')
    const c = await cenario('grande', mapaGrande)
    const mesa = await abrirOMestre(browser, baseURL ?? '', c)
    const { mestre } = mesa
    const centroDoMapa = { x: (c.map.width * c.map.grid) / 2, y: (c.map.height * c.map.grid) / 2 }
    const meio = await meioLivre(mestre.page)
    await fotografar(mestre.page, `1-mestre-v${volta}`)

    await enquadrar(mestre.page, centroDoMapa, c.map.grid, 4)
    const navegar = await medir('arrastar-mapa-inteiro', [mestre], () => arrastar(mestre.page, 'middle', circulo(meio, 200), 3000))
    navegar.push(...(await medir('zoom', [mestre], () => zoomDentroEFora(mestre.page, meio))))
    const npc = await lugarDa(mestre.page, 'tokens', FICHA_DO_MESTRE)
    await enquadrar(mestre.page, lugarMaisCheio(c.map), c.map.grid, 40)
    navegar.push(...(await medir('arrastar-mapa-perto', [mestre], () => arrastar(mestre.page, 'middle', circulo(meio, 200), 3000))))
    await fotografar(mestre.page, `2-mestre-v${volta}`)
    await enquadrar(mestre.page, npc, c.map.grid, 40)
    const fichas = await medir('arrastar-ficha', [mestre], () => levarETrazer(mestre.page, mestre, 'tokens', FICHA_DO_MESTRE, { x: 0, y: 6 * c.map.grid }))

    const { jogadora, abrir } = await entrarAJogadora(browser, mesa)
    await fotografar(jogadora.page, `1-jogadora-v${volta}`)
    navegar.push(...(await passearNaTelaDela(jogadora, [jogadora])))
    await aproximarNaFicha(jogadora.page, await lugarDa(mestre.page, 'tokens', FICHA_DELA), c.map.grid, 40)
    await fotografar(jogadora.page, `3-jogadora-v${volta}`)
    // Com o mestre junto: é ele quem recorta o mapa dela a cada passo.
    fichas.push(...(await medir('arrastar-a-propria-ficha', [jogadora, mestre], () => levarETrazer(mestre.page, jogadora, 'tokens', FICHA_DELA, { x: 0, y: 6 * c.map.grid }))))

    gravar(1, 'abrir o mapa grande', volta, mesa.gpu, [mesa.abrir, abrir])
    gravar(2, 'arrastar o mapa e zoom', volta, mesa.gpu, navegar)
    gravar(3, 'arrastar ficha no mapa grande', volta, mesa.gpu, fichas)
    expect(mesa.erros).toEqual([])
  })

  test(`goal 22/12, volta ${volta}: cena 4, 20 luzes no escuro`, async ({ browser, baseURL }) => {
    test.skip(!LIGADO || baseURL === undefined, 'só com LAB_GOAL_2212=1')
    const c = await cenario('escuro', mapaEscuro)
    const mesa = await abrirOMestre(browser, baseURL ?? '', c)
    const { mestre } = mesa
    // 32 px por casa: as três salas e as 20 fontes cabem na tela.
    await enquadrar(mestre.page, casa(14.5, 7.5), G, 32)
    await fotografar(mestre.page, `4-mestre-v${volta}`)
    const medidas = [mesa.abrir]
    medidas.push(...(await medir('parado', [mestre], () => mestre.page.waitForTimeout(3000))))
    medidas.push(...(await medir('tocha-andando', [mestre], () => levarETrazer(mestre.page, mestre, 'tokens', FICHA_DELA, { x: 10 * G, y: 0 }))))
    medidas.push(...(await medir('arrastar-mapa', [mestre], async () => arrastar(mestre.page, 'middle', circulo(await meioLivre(mestre.page), 150), 3000))))
    const { jogadora, abrir } = await entrarAJogadora(browser, mesa)
    medidas.push(abrir)
    await aproximarNaFicha(jogadora.page, await lugarDa(mestre.page, 'tokens', FICHA_DELA), G, 40)
    await fotografar(jogadora.page, `4-jogadora-v${volta}`)
    medidas.push(...(await medir('tocha-andando', [jogadora, mestre], () => levarETrazer(mestre.page, jogadora, 'tokens', FICHA_DELA, PASSEIO_DELA))))
    gravar(4, 'cena escura com 20 luzes', volta, mesa.gpu, medidas)
    expect(mesa.erros).toEqual([])
  })

  test(`goal 22/12, volta ${volta}: cena 5, a taverna na quantidade Muita`, async ({ browser, baseURL }) => {
    test.skip(!LIGADO || baseURL === undefined, 'só com LAB_GOAL_2212=1')
    const c = await cenario('taverna', mapaDaTaverna)
    const mesa = await abrirOMestre(browser, baseURL ?? '', c)
    const { mestre } = mesa
    await enquadrar(mestre.page, casa(8, 6), G, 56)
    const medidas = [mesa.abrir]
    // A 1ª vez desenha cada móvel do zero (o que o mestre sente no clique); a 2ª troca o arranjo com os desenhos já feitos.
    for (const vez of [1, 2]) {
      const maquinaAntes = relogioDaMaquina()
      await ligarOPerfil(mestre.cdp)
      await rastrear(mestre.page)
      const r = await mestre.page.evaluate(
        ({ salaId, v }) => {
          const loja = (window as unknown as JanelaDaMedida).__labSonda?.mapStore?.getState() // as: a sonda do app
          const inicio = performance.mark('goal-inicio').startTime
          const feito = loja?.mobiliarSala({ salaId, modeloId: 'taverna', modo: 'trocar', vez: v, opcoes: { quantidade: 'cheia' } }, `medida-${v}`)
          return { inicio, conta_ms: performance.now() - inicio, postos: feito?.postos.length ?? 0, recusa: feito?.recusa ?? null }
        },
        { salaId: SALA_DA_TAVERNA, v: vez },
      )
      if (r.postos === 0) throw new Error(`o Mobiliar não pôs nada: ${r.recusa}`)
      const custo = await custoDeAbrir(mestre, r.inicio, 'goal-inicio', maquinaAntes, vez === 1 ? 'mobiliar' : 'mobiliar-de-novo')
      medidas.push({ ...custo, extra: { ...custo.extra, chao_ms: undefined, conta_ms: r1(r.conta_ms), moveis: r.postos } })
    }
    await fotografar(mestre.page, `5-mestre-v${volta}`)
    medidas.push(...(await medir('parado', [mestre], () => mestre.page.waitForTimeout(3000))))
    medidas.push(...(await medir('arrastar-mapa', [mestre], async () => arrastar(mestre.page, 'middle', circulo(await meioLivre(mestre.page), 150), 3000))))
    await enquadrar(mestre.page, casa(8, 6), G, 56)
    // O móvel mais perto do meio da sala, uma casa e meia para os dois lados.
    const doMeio = await mestre.page.evaluate((m) => {
      const props = (window as unknown as JanelaDaMedida).__labSonda?.mapStore?.getState().map.props ?? [] // as: a sonda do app
      return [...props].filter((p) => p.locked !== true).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y)).map((p) => p.id)[0]
    }, casa(8, 5.5))
    medidas.push(...(await medir('arrastar-movel', [mestre], () => arrastarOMovel(mestre, doMeio))))
    const { jogadora, abrir } = await entrarAJogadora(browser, mesa)
    medidas.push(abrir)
    await fotografar(jogadora.page, `5-jogadora-v${volta}`)
    medidas.push(...(await passearNaTelaDela(jogadora, [jogadora])))
    gravar(5, 'taverna mobiliada na Muita', volta, mesa.gpu, medidas)
    expect(mesa.erros).toEqual([])
  })

  test(`goal 22/12, volta ${volta}: cena 6, a jogadora com sala, névoa e luz`, async ({ browser, baseURL }) => {
    test.skip(!LIGADO || baseURL === undefined, 'só com LAB_GOAL_2212=1')
    const c = await cenario('jogadora', mapaDaJogadora)
    const mesa = await abrirOMestre(browser, baseURL ?? '', c)
    const { mestre } = mesa
    const { jogadora, abrir } = await entrarAJogadora(browser, mesa)
    const medidas = [abrir]
    await aproximarNaFicha(jogadora.page, await lugarDa(mestre.page, 'tokens', FICHA_DELA), G, 40)
    medidas.push(...(await medir('andar', [jogadora, mestre], () => levarETrazer(mestre.page, jogadora, 'tokens', FICHA_DELA, PASSEIO_DELA))))
    await fotografar(jogadora.page, `6-jogadora-v${volta}`)
    medidas.push(...(await passearNaTelaDela(jogadora, [jogadora])))
    gravar(6, 'jogadora com sala, névoa e luz', volta, mesa.gpu, medidas)
    expect(mesa.erros).toEqual([])
  })
}

/** O arrasto do móvel pode pegar o vizinho de cima (a cadeira na mesa): conta quantos móveis mudaram de lugar. */
async function arrastarOMovel(mestre: Tela, id: string): Promise<Extra> {
  const lugares = () => mestre.page.evaluate(() => ((window as unknown as JanelaDaMedida).__labSonda?.mapStore?.getState().map.props ?? []).map((p) => `${p.id}@${Math.round(p.x)},${Math.round(p.y)}`)) // as: a sonda do app
  await soltarASelecao(mestre.page)
  const antes = await lugares()
  const de = await naTela(mestre.page, 'appMestre', await lugarDa(mestre.page, 'props', id))
  const passo = 1.5 * G * de.escala
  await arrastar(mestre.page, 'left', (t) => ({ x: de.x + passo * Math.sin(t * Math.PI * 2.5), y: de.y }), 3000)
  await mestre.page.waitForTimeout(500)
  const depois = await lugares()
  const mudaram = depois.filter((l) => !antes.includes(l)).length
  if (mudaram === 0) throw new Error('nenhum móvel andou com o arrasto')
  return { mudaram }
}
