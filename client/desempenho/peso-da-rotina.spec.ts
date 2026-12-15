// PESO DA ROTINA (R0.3 de docs/planos/imersao/ROTINA-ARQUITETURA.md, §4 item 3; 14/12/2026).
//
// A pergunta: cabem 80 figurantes e 30 fichas em ronda, com os cones, numa mesa de 5 jogadoras, sem a tela travar?
// COMO RODA: `node scripts/medir-desempenho.cjs --so rotina-80-30-5,rotina-80-30-5-2cenas --gravar docs/desempenho/rotina-r03/medida.json`
// (build de produção com a sonda). Só os casos `rotina-*` rodam aqui; os outros specs da pasta pulam estes.
//
// A MESA: o mestre é o app inteiro com o Tauri de mentira (e2e/helpers/lanDeMentira.ts) e as 5 jogadoras são o
// `player.html` inteiro, cada uma no seu contexto, pela LAN de mentira. O mapa (desempenho/mapaDaRotina.ts) tem 8 salas
// com portas, a névoa por ficha, 6 luzes com ritmo, 80 figurantes (50 no pátio) e 30 fichas com vida. As 5 fichas
// das jogadoras andam por robô com jeito de gente: ~250 ms de reação, erro de mão, semente fixa. O passo do robô
// entra no mestre como o socket dela entregaria (`net:message`, `token.move`), na mesma fila das mensagens dela.
//
// O QUE MEDE, em 3 janelas de `LAB_ROTINA_JANELA_S` (60 s): quadros e tarefas longas no mestre e nas 2 jogadoras
// medidas (1920x1080, zoom afastado com o pátio inteiro na tela); por jogadora e por segundo, os envios com `vida`
// e o tamanho de cada um depois do gzip (a LAN não comprime; a meta é o tamanho comprimido); o tique da vida, os
// cones e o desenho da camada (a sonda); a porta que o mestre abre e fecha 5 vezes por janela, do clique à 1ª
// mensagem da jogadora com a porta mudada (relógio do Node). A 2ª janela começa com o tiro no pátio: os 10 s do
// pico saem à parte, com a mesma régua. As 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2.
import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { expect, test, type BrowserContext, type CDPSession, type Page, type WebSocketRoute } from '@playwright/test'
import { fecharAsJogadoras, jogadoraEntra, mestreAbreAMesa, mestreAtribui, type RedeDeMentira } from '../e2e/helpers/lanDeMentira'
import { AVENTURA_DA_ROTINA, CENA_A, CENA_B, centroDoPatio, discoDaRotina, GRADE_DA_ROTINA, jogadorasDaRotina, pontoDaPortaNorte, portaNoPonto, salaDaRotina, type JogadoraDaRotina } from './mapaDaRotina'

// ---------------------------------------------------------------- casos e ambiente

interface CasoDaRotina {
  id: string
  mapa: string
  cenas: 1 | 2
  tela: { largura: number; altura: number; dpr: number }
}

function lerCasos(texto: string | undefined): CasoDaRotina[] {
  if (texto === undefined) return [{ id: 'rotina-80-30-5', mapa: 'rotina', cenas: 1, tela: { largura: 1920, altura: 1080, dpr: 1 } }]
  const lidos: unknown = JSON.parse(texto)
  if (!Array.isArray(lidos)) return []
  const casos: CasoDaRotina[] = []
  for (const c of lidos) {
    const id = campo(c, 'id')
    const tela = campo(c, 'tela')
    if (typeof id !== 'string' || !id.startsWith('rotina')) continue
    const largura = Number(campo(tela, 'largura') ?? 1920)
    const altura = Number(campo(tela, 'altura') ?? 1080)
    const dpr = Number(campo(tela, 'dpr') ?? 1)
    casos.push({ id, mapa: 'rotina', cenas: campo(c, 'cenas') === 2 ? 2 : 1, tela: { largura, altura, dpr } })
  }
  return casos
}

const CASOS = lerCasos(process.env.LAB_DES_CASOS)
const SAIDA = process.env.LAB_DES_SAIDA ?? ''
/** Duração de cada janela (s). 60 na medida; menos para depurar (`LAB_ROTINA_JANELA_S=10`). */
const JANELA_S = Math.max(4, Number(process.env.LAB_ROTINA_JANELA_S ?? '60'))
const JANELAS = 3
/** Perfil de CPU do mestre nos primeiros `PICO_S` de cada janela (`LAB_ROTINA_PERFIL=1`, só para achar o gargalo). */
const PERFIL = process.env.LAB_ROTINA_PERFIL === '1'
/**
 * O tiro do pico, em casas: maior que o mapa, para os 80 figurantes e as 30 fichas com vida mudarem de destino juntos
 * (com o alcance comum, de 24 casas, só uns 50 e 9 a 10 ouviam; pedido da auditoria de 14/12).
 */
const ALCANCE_QUE_TODOS_OUVEM = 400

/** O pico do tiro: 10 s no começo da 2ª janela (metade dela, se a janela for curta, na depuração). */
const PICO_S = Math.min(10, Math.floor(JANELA_S / 2))
const PORTAS_POR_JANELA = 5
/** Pasta dos prints e da folha de contato (fora do build; quem chama o script diz onde). */
const PROVAS = process.env.LAB_ROTINA_PROVAS ?? resolve(process.cwd(), '..', 'docs', 'desempenho', 'rotina-r03')
const CODIGO = 'ROTI01'
/** Robô com jeito de gente: reação de ~250 ms, mão que erra a direção às vezes e hesitação de vez em quando. */
const REACAO_MS = 250
const VARIACAO_DA_REACAO_MS = 80
const ERRO_DE_MAO = 0.12
const HESITA = 0.1
const HESITACAO_MS = 300
const SEMENTE = 20261214
/** A porta que não chegou à jogadora em 3 s conta como não vista (ela pode não enxergar a porta). */
const ESPERA_DA_PORTA_MS = 3000
/** Os alvos do R0.3. */
const META = { quadroP95Ms: 17, longaMs: 200, vidaPorSegundo: 5, gzipP95Bytes: 1536, portaP95Ms: 250, naTelaMin: 40, tiqueWorkerMs: 8 }
const NOTA = 'as 6 páginas dividem a mesma máquina; o mestre de verdade roda no WebView2 do Tauri'

// ---------------------------------------------------------------- utilidades

function campo(valor: unknown, chave: string): unknown {
  return typeof valor === 'object' && valor !== null ? Reflect.get(valor, chave) : undefined
}

const r1 = (n: number): number => Math.round(n * 10) / 10
const pct = (ordenado: readonly number[], p: number): number => (ordenado.length === 0 ? 0 : ordenado[Math.min(ordenado.length - 1, Math.floor((ordenado.length - 1) * p))])

interface Resumo {
  n: number
  media: number
  p50: number
  p95: number
  max: number
}

function resumo(valores: readonly number[]): Resumo {
  const o = [...valores].sort((a, b) => a - b)
  return { n: o.length, media: r1(o.reduce((s, v) => s + v, 0) / Math.max(1, o.length)), p50: r1(pct(o, 0.5)), p95: r1(pct(o, 0.95)), max: r1(o[o.length - 1] ?? 0) }
}

/** mulberry32: mesma semente, mesma partida do robô. */
function aleatorio(semente: number): () => number {
  let a = semente >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const esperar = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, Math.max(0, ms)))

// ---------------------------------------------------------------- o que a página expõe (sonda e coletor)

interface Des {
  quadros: number[]
  longas: number[][]
}
interface SpriteNaSonda {
  visible: boolean
  getGlobalPosition: () => { x: number; y: number }
}
interface CamadaNaSonda {
  mostrarMs: number[]
  quantas: number
  quantosCones: number
  avisosMs?: number[]
  marcasDesenhadas?: number
  ondasDesenhadas?: number
  container: { children: Array<{ children: SpriteNaSonda[] }> }
}
interface MundoNaSonda {
  scale: { x: number }
  toGlobal: (p: { x: number; y: number }) => { x: number; y: number }
}
interface AppNaSonda {
  stage: { children: MundoNaSonda[] }
  screen: { width: number; height: number }
  canvas: HTMLCanvasElement
  renderer: { resolution: number }
  render: () => void
}
interface PortaNaSonda {
  open: boolean
  locked: boolean
  kind: string
}
interface SondaDaRotina {
  vidaStore?: { getState: () => { tiro: (origem: { x: number; y: number }, opcoes?: { sceneId?: string; alcance?: number }) => { gente: number; fichas: number }; gente: Map<string, unknown[]>; cones: Map<string, unknown[]> } }
  medidasDaVida?: { tiqueMs: number[]; conesMs: number[]; ouvirMs: number[] }
  vidaMestre?: CamadaNaSonda
  vidaJogador?: CamadaNaSonda
  mapStore?: { getState: () => { map: { walls: Array<{ id: string; door: PortaNaSonda | null }> }; setWallDoor: (id: string, door: PortaNaSonda) => void } }
  adventureStore?: { getState: () => { activeSceneId: string | null; switchScene: (id: string) => boolean } }
  appMestre?: AppNaSonda
  appJogador?: AppNaSonda
}
interface JanelaDaRotina {
  __des: Des
  __labSonda?: SondaDaRotina
  /** Mestre: a saída de cada envio com a vida (`carimbarASaida`). */
  __saidasDaVida?: Array<[number, string]>
}

/**
 * Embrulha o `net_send` do mestre (o `__apParaJogador` da LAN de mentira, lido a cada envio): anota a saída de cada
 * envio com a `vida` no relógio do mestre, antes do vaivém do repasse. Só procura o texto: nada de `JSON.parse` no mestre.
 */
async function carimbarASaida(mestre: Page): Promise<void> {
  const embrulhou = await mestre.evaluate(() => {
    const original = window.__apParaJogador
    if (original === undefined) return false
    const saidas: Array<[number, string]> = []
    ;(window as unknown as JanelaDaRotina).__saidasDaVida = saidas // as: o registro pendura no window
    const embrulho = (clientId: string, texto: string): void => {
      if (texto.includes('"vida":{')) saidas.push([Date.now(), clientId])
      original(clientId, texto)
    }
    window.__apParaJogador = embrulho
    return window.__apParaJogador === embrulho
  })
  if (!embrulhou) throw new Error('o net_send do mestre (__apParaJogador) não pôde ser embrulhado para o carimbo de saída')
}

async function lerSaidas(mestre: Page): Promise<SaidaDoMestre[]> {
  return mestre.evaluate(() => (window as unknown as JanelaDaRotina).__saidasDaVida ?? []) // as: o registro pendura no window
}

/**
 * O atraso do repasse (chegada no Node menos saída no mestre) de cada envio com a vida, por jogadora. A fila é em ordem
 * por conexão; as listas se alinham pelo fim (o começo pode ter saídas de antes do fio escutar a jogadora).
 */
function atrasoDoRepasse(fio: Fio, saidas: readonly SaidaDoMestre[], clientId: string) {
  const chegadas = fio.envios.filter((e) => e.vida && e.clientId === clientId).map((e) => e.t)
  const daSaida = saidas.filter(([, c]) => c === clientId).map(([t]) => t)
  const n = Math.min(chegadas.length, daSaida.length)
  const atrasos = Array.from({ length: n }, (_, i) => chegadas[chegadas.length - n + i] - daSaida[daSaida.length - n + i])
  return { saidas: daSaida.length, chegadas: chegadas.length, atraso_ms: resumo(atrasos) }
}

/** Roda antes de qualquer script da página: o tempo de cada quadro (rAF) e as tarefas longas. */
function coletor(): void {
  const des: Des = { quadros: [], longas: [] }
  Reflect.set(window, '__des', des)
  const laco = (t: number): void => {
    des.quadros.push(t)
    if (des.quadros.length > 40000) des.quadros.splice(0, 20000)
    requestAnimationFrame(laco)
  }
  requestAnimationFrame(laco)
  try {
    new PerformanceObserver((lista) => {
      for (const e of lista.getEntries()) des.longas.push([e.startTime, e.duration])
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    // sem a API: a contagem de tarefas longas sai vazia
  }
}

type ChaveDaVida = 'vidaMestre' | 'vidaJogador'
type ChaveDoApp = 'appMestre' | 'appJogador'

interface Pagina {
  page: Page
  papel: 'mestre' | 'jogador'
  nome: string
  cena: string
  cdp: CDPSession
  vida: ChaveDaVida
  app: ChaveDoApp
}

interface Marca {
  t: number
  node: number
  mostrar: number
  tique: number
  cones: number
  ouvir: number
  met: Map<string, number>
}

async function marcar(p: Pagina): Promise<Marca> {
  const lido = await p.page.evaluate((k) => {
    const sonda = (window as unknown as JanelaDaRotina).__labSonda // as: a sonda pendura no window (sem tipo no DOM)
    const m = sonda?.medidasDaVida
    return { t: performance.now(), mostrar: sonda?.[k]?.mostrarMs.length ?? 0, tique: m?.tiqueMs.length ?? 0, cones: m?.conesMs.length ?? 0, ouvir: m?.ouvirMs.length ?? 0 }
  }, p.vida)
  const { metrics } = await p.cdp.send('Performance.getMetrics')
  return { ...lido, node: Date.now(), met: new Map(metrics.map((x) => [x.name, x.value])) }
}

/** O trecho [de, ate] de uma página: quadros, tarefas longas, desenho da camada e (no mestre) o tique, os cones e o ouvir. */
async function trecho(p: Pagina, de: Marca, ate: Marca) {
  const lido = await p.page.evaluate(
    ({ a, b, k }) => {
      const janela = window as unknown as JanelaDaRotina // as: o coletor e a sonda penduram no window
      const des = janela.__des
      const tempos = des.quadros.filter((t) => t >= a.t && t <= b.t)
      const intervalos = tempos.slice(1).map((t, i) => t - tempos[i])
      const longas = des.longas.filter(([t]) => t >= a.t && t <= b.t).map(([, d]) => d)
      const sonda = janela.__labSonda
      const m = sonda?.medidasDaVida
      return {
        intervalos,
        longas,
        mostrar: (sonda?.[k]?.mostrarMs ?? []).slice(a.mostrar, b.mostrar),
        // Os cones, as marcas e as ondas: o mesmo `mostrar`, um número por chamada (pixi/gente/camadaDaGente.ts).
        avisos: (sonda?.[k]?.avisosMs ?? []).slice(a.mostrar, b.mostrar),
        marcasDesenhadas: sonda?.[k]?.marcasDesenhadas ?? -1,
        ondasDesenhadas: sonda?.[k]?.ondasDesenhadas ?? -1,
        tique: (m?.tiqueMs ?? []).slice(a.tique, b.tique),
        cones: (m?.conesMs ?? []).slice(a.cones, b.cones),
        ouvir: (m?.ouvirMs ?? []).slice(a.ouvir, b.ouvir),
      }
    },
    { a: { t: de.t, mostrar: de.mostrar, tique: de.tique, cones: de.cones, ouvir: de.ouvir }, b: { t: ate.t, mostrar: ate.mostrar, tique: ate.tique, cones: ate.cones, ouvir: ate.ouvir }, k: p.vida },
  )
  const dur = ate.t - de.t
  const delta = (n: string): number => ((ate.met.get(n) ?? 0) - (de.met.get(n) ?? 0)) * 1000
  const q = [...lido.intervalos].sort((x, y) => x - y)
  return {
    tela: {
      papel: p.papel,
      nome: p.nome,
      duracao_ms: Math.round(dur),
      quadros: q.length,
      fps: r1((q.length * 1000) / Math.max(1, q.reduce((s, v) => s + v, 0))),
      quadro_p50_ms: r1(pct(q, 0.5)),
      quadro_p95_ms: r1(pct(q, 0.95)),
      quadro_p99_ms: r1(pct(q, 0.99)),
      quadro_max_ms: r1(q[q.length - 1] ?? 0),
      longas_n: lido.longas.length,
      longas_max_ms: r1(Math.max(0, ...lido.longas)),
      longas_ms: lido.longas.map((d) => Math.round(d)),
      // Tarefas longas (> 50 ms, a API do navegador) por minuto do trecho.
      longas_por_min: r1((lido.longas.length * 60_000) / Math.max(1, dur)),
      cpu_ms_por_s: r1((delta('TaskDuration') * 1000) / Math.max(1, dur)),
      script_ms_por_s: r1((delta('ScriptDuration') * 1000) / Math.max(1, dur)),
      desenho_da_vida_ms: resumo(lido.mostrar),
      desenho_dos_cones_e_avisos_ms: resumo(lido.avisos),
      // Desde a abertura da página: as marcas e as ondas que chegaram e a camada desenhou.
      marcas_desenhadas: lido.marcasDesenhadas,
      ondas_desenhadas: lido.ondasDesenhadas,
    },
    tique: lido.tique,
    cones: lido.cones,
    ouvir: lido.ouvir,
  }
}

/**
 * POÇAS (15/12/2026): quantas a tela desenhou agora, pelo `data-pocas` que a camada escreve depois de pintar
 * (`pixi/canvas/camadasDoMapa.ts` no mestre, `player/vista/pocasNaCena.ts` na jogadora). `null` = a tela ainda
 * não pintou nenhuma lista de poças.
 */
async function pocasDesenhadas(page: Page): Promise<number | null> {
  const valor = await page.locator('[data-pocas]').first().getAttribute('data-pocas', { timeout: 2000 }).catch(() => null)
  return valor === null ? null : Number(valor)
}

/** Os figurantes desenhados agora e quantos deles caem dentro da tela; o zoom (escala do mundo) e os cones. */
async function contarNaTela(p: Pagina): Promise<{ desenhados: number; naTela: number; cones: number; escala: number }> {
  return p.page.evaluate(
    ({ kv, ka }) => {
      const sonda = (window as unknown as JanelaDaRotina).__labSonda // as: a sonda pendura no window
      const camada = sonda?.[kv]
      const app = sonda?.[ka]
      if (camada === undefined || app === undefined) return { desenhados: -1, naTela: -1, cones: -1, escala: 0 }
      // A camada (pixi/gente/camadaDaGente.ts) tem 4 filhos: cones, ondas, pessoas e marcas.
      const pessoas = camada.container.children[2]?.children ?? []
      let naTela = 0
      for (const s of pessoas) {
        if (!s.visible) continue
        const g = s.getGlobalPosition()
        if (g.x >= 0 && g.y >= 0 && g.x <= app.screen.width && g.y <= app.screen.height) naTela += 1
      }
      return { desenhados: camada.quantas, naTela, cones: camada.quantosCones, escala: app.stage.children[0]?.scale.x ?? 0 }
    },
    { kv: p.vida, ka: p.app },
  )
}

/** Um ponto do mundo na tela (px CSS), pelo `world` do Pixi (o 1º filho do palco nas duas telas). */
async function naTela(p: Pagina, x: number, y: number): Promise<{ x: number; y: number; escala: number; w: number; h: number }> {
  return p.page.evaluate(
    ({ k, x, y }) => {
      const app = (window as unknown as JanelaDaRotina).__labSonda?.[k] // as: a sonda pendura no window
      const mundo = app?.stage.children[0]
      if (app === undefined || mundo === undefined) throw new Error(`sem ${k} na sonda`)
      const g = mundo.toGlobal({ x, y })
      const r = app.canvas.getBoundingClientRect()
      return { x: r.left + g.x, y: r.top + g.y, escala: mundo.scale.x, w: app.screen.width, h: app.screen.height }
    },
    { k: p.app, x, y },
  )
}

/** O canvas do Pixi, reduzido a `largura` px, em PNG (base64). Renderiza e copia na mesma tarefa: o buffer ainda vale. */
async function printDoCanvas(p: Pagina, largura: number): Promise<Buffer> {
  const base64 = await p.page.evaluate(
    ({ k, largura }) => {
      const app = (window as unknown as JanelaDaRotina).__labSonda?.[k] // as: a sonda pendura no window
      if (app === undefined) return ''
      app.render()
      const origem = app.canvas
      const tela = document.createElement('canvas')
      tela.width = largura
      tela.height = Math.round((origem.height * largura) / origem.width)
      tela.getContext('2d')?.drawImage(origem, 0, 0, tela.width, tela.height)
      return tela.toDataURL('image/png').split(',')[1] ?? ''
    },
    { k: p.app, largura },
  )
  return Buffer.from(base64, 'base64')
}

async function gpuDaPagina(page: Page): Promise<string> {
  return page.evaluate(() => {
    const gl = document.createElement('canvas').getContext('webgl2')
    const info = gl?.getExtension('WEBGL_debug_renderer_info')
    return gl && info ? String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)) : '?'
  })
}

// ---------------------------------------------------------------- o fio: o que o mestre manda a cada jogadora

interface Envio {
  t: number
  clientId: string
  tipo: string
  bytes: number
  gzip: number
  vida: boolean
  /** O campo `vida` sozinho depois do gzip (a parte da vida no envio); 0 sem vida. */
  vidaGzip: number
  /** Figurantes com número novo neste envio (o número não estava na lista anterior dela). */
  novos: number
  /** Só no envio com vida: os bytes (JSON, antes do gzip) de cada pedaço da mensagem (`map.tokens`, `vision`...). */
  partes: Record<string, number> | null
}

/** Os pedaços de um envio com vida e o tamanho de cada um no JSON: diz o que pesa no envio além da vida. */
function partesDoEnvio(lida: unknown): Record<string, number> {
  const partes: Record<string, number> = {}
  const somar = (nome: string, valor: unknown): void => {
    partes[nome] = (partes[nome] ?? 0) + Buffer.byteLength(JSON.stringify(valor) ?? '')
  }
  if (typeof lida !== 'object' || lida === null) return partes
  for (const [chave, valor] of Object.entries(lida)) {
    if (chave === 'type' || chave === 'rev' || chave === 'base') continue
    if (chave !== 'map' || typeof valor !== 'object' || valor === null) {
      somar(chave, valor)
      continue
    }
    for (const [sub, v] of Object.entries(valor)) {
      if (sub === 'items' && typeof v === 'object' && v !== null) for (const [lista, mudanca] of Object.entries(v)) somar(`map.items.${lista}`, mudanca)
      else if (sub === 'set' && typeof v === 'object' && v !== null) for (const [campoDoMapa, mudanca] of Object.entries(v)) somar(`map.set.${campoDoMapa}`, mudanca)
      else somar(`map.${sub}`, v)
    }
  }
  return partes
}
interface EsperaDaPorta {
  wallId: string
  aberta: boolean
  t0: number
  chegadas: Map<string, number>
  amostra: string | null
}
interface RespostaDoPasso {
  ok: boolean
  x: number
  y: number
  motivo: string
}

/** A porta (`{ id, door: { open } }`) com o estado pedido, em qualquer fundura da mensagem. */
function temAPorta(valor: unknown, id: string, aberta: boolean, fundura = 0): boolean {
  if (fundura > 8 || typeof valor !== 'object' || valor === null) return false
  if (Array.isArray(valor)) return valor.some((v: unknown) => temAPorta(v, id, aberta, fundura + 1))
  // A parede inteira (`{ id, door }`) ou a mudança dela no patch (`{ id, set: { door } }`).
  if (campo(valor, 'id') === id && (campo(campo(valor, 'door'), 'open') === aberta || campo(campo(campo(valor, 'set'), 'door'), 'open') === aberta)) return true
  return Object.values(valor).some((v: unknown) => temAPorta(v, id, aberta, fundura + 1))
}

function criarFio() {
  const envios: Envio[] = []
  const portas: EsperaDaPorta[] = []
  const respostas = new Map<string, (r: RespostaDoPasso) => void>()
  const ultimos = new Map<string, Set<number>>()
  const falhas: string[] = []
  /** Diagnóstico: o começo do 1º campo `vida` visto e quantos números distintos cada jogadora já recebeu. */
  let amostraDaVida: string | null = null
  const numerosVistos = new Map<string, Set<number>>()
  const anotar = (clientId: string, mensagem: string | Buffer): void => {
    const t = Date.now()
    const texto = typeof mensagem === 'string' ? mensagem : mensagem.toString('utf8')
    const tipo = /"type":"([^"]+)"/.exec(texto.slice(0, 80))?.[1] ?? '?'
    let lida: unknown
    const ler = (): unknown => (lida ??= JSON.parse(texto))
    let vida = false
    let vidaGzip = 0
    let novos = 0
    if (texto.includes('"vida":')) {
      const v = campo(ler(), 'vida')
      if (typeof v === 'object' && v !== null) {
        vida = true
        const doCampo = JSON.stringify(v)
        vidaGzip = gzipSync(doCampo).length
        amostraDaVida ??= doCampo.slice(0, 300)
        const gente = campo(v, 'gente')
        if (Array.isArray(gente)) {
          const antes = ultimos.get(clientId) ?? new Set<number>()
          const agora = new Set<number>()
          for (const f of gente) {
            const n = Array.isArray(f) ? Number(f[0]) : NaN
            if (Number.isFinite(n)) {
              agora.add(n)
              if (!antes.has(n)) novos += 1
              const vistos = numerosVistos.get(clientId) ?? new Set<number>()
              vistos.add(n)
              numerosVistos.set(clientId, vistos)
            }
          }
          ultimos.set(clientId, agora)
        }
      }
    }
    for (const espera of portas) {
      if (espera.chegadas.has(clientId) || t - espera.t0 > ESPERA_DA_PORTA_MS || !texto.includes(espera.wallId)) continue
      espera.amostra ??= texto.slice(0, 400)
      if (temAPorta(ler(), espera.wallId, espera.aberta)) espera.chegadas.set(clientId, t - espera.t0)
    }
    if (tipo === 'token.move.accepted' || tipo === 'token.move.rejected') {
      const reqId = String(campo(ler(), 'reqId'))
      const resolver = respostas.get(reqId)
      if (resolver !== undefined) {
        respostas.delete(reqId)
        resolver({ ok: tipo === 'token.move.accepted', x: Number(campo(ler(), 'x')), y: Number(campo(ler(), 'y')), motivo: String(campo(ler(), 'reason') ?? '') })
      }
    }
    envios.push({ t, clientId, tipo, bytes: Buffer.byteLength(texto), gzip: gzipSync(texto).length, vida, vidaGzip, novos, partes: vida ? partesDoEnvio(ler()) : null })
  }
  const diagnostico = () => ({ amostra_da_vida: amostraDaVida, numeros_distintos: Object.fromEntries(Array.from(numerosVistos, ([c, s]) => [c, s.size])) })
  return { envios, portas, respostas, anotar, falhas, diagnostico }
}
type Fio = ReturnType<typeof criarFio>

/** Embrulha o `send` do socket da jogadora (o mestre manda por ele): cada mensagem passa pelo fio antes de sair. */
function escutar(ws: WebSocketRoute, clientId: string, fio: Fio): void {
  const enviar = ws.send.bind(ws)
  ws.send = (mensagem: string | Buffer): void => {
    try {
      fio.anotar(clientId, mensagem)
    } catch (erro) {
      // A anotação nunca segura a mensagem: ela sai igual, e a falha fica contada.
      fio.falhas.push(String(erro))
    }
    enviar(mensagem)
  }
}

/** A média de bytes (JSON) de cada pedaço nos envios dados, do maior para o menor. */
function mediaDasPartes(envios: readonly Envio[]): Record<string, number> {
  const soma = new Map<string, number>()
  for (const e of envios) for (const [nome, b] of Object.entries(e.partes ?? {})) soma.set(nome, (soma.get(nome) ?? 0) + b)
  const n = Math.max(1, envios.length)
  return Object.fromEntries(Array.from(soma, ([nome, b]): [string, number] => [nome, Math.round(b / n)]).sort((a, b) => b[1] - a[1]))
}

/**
 * Carimbo de SAÍDA no mestre: cada `net_send` com a `vida`, no relógio da página do mestre (`Date.now()`, o mesmo
 * relógio do Node nesta máquina), antes de cruzar o repasse da LAN de mentira (`exposeFunction`, um vaivém do CDP).
 */
type SaidaDoMestre = [t: number, clientId: string]

/** O que saiu para uma jogadora entre dois instantes do Node, por segundo. */
function enviosDoTrecho(fio: Fio, clientId: string, de: number, ate: number, saidas: readonly SaidaDoMestre[]) {
  const segundos = Math.max(1, Math.round((ate - de) / 1000))
  const doTrecho = fio.envios.filter((e) => e.clientId === clientId && e.t >= de && e.t < ate)
  const comVida = doTrecho.filter((e) => e.vida)
  const vidaNaSaidaPorSegundo = Array.from({ length: segundos }, () => 0)
  for (const [t, c] of saidas) if (c === clientId && t >= de && t < ate) vidaNaSaidaPorSegundo[Math.min(segundos - 1, Math.floor((t - de) / 1000))] += 1
  const ordenados = [...comVida].sort((a, b) => b.gzip - a.gzip)
  const vidaPorSegundo = Array.from({ length: segundos }, () => 0)
  const todosPorSegundo = Array.from({ length: segundos }, () => 0)
  const novosPorSegundo = Array.from({ length: segundos }, () => 0)
  const maiorPorSegundo = Array.from({ length: segundos }, () => 0)
  for (const e of comVida) {
    const s = Math.min(segundos - 1, Math.floor((e.t - de) / 1000))
    vidaPorSegundo[s] += 1
    novosPorSegundo[s] += e.novos
  }
  for (const e of doTrecho) {
    const s = Math.min(segundos - 1, Math.floor((e.t - de) / 1000))
    maiorPorSegundo[s] = Math.max(maiorPorSegundo[s], e.gzip)
    todosPorSegundo[s] += 1
  }
  const tipos: Record<string, number> = {}
  for (const e of doTrecho) tipos[e.tipo] = (tipos[e.tipo] ?? 0) + 1
  return {
    envios_n: doTrecho.length,
    vida_n: comVida.length,
    /** Contados na CHEGADA ao repasse (relógio do Node): somam o atraso variável do vaivém do CDP. */
    vida_por_segundo_max: Math.max(0, ...vidaPorSegundo),
    segundos_acima_da_meta: vidaPorSegundo.filter((n) => n > META.vidaPorSegundo).length,
    vida_por_segundo: vidaPorSegundo,
    /** Contados na SAÍDA do mestre (o `net_send`): é o que o mestre manda. A meta dos 5 por segundo lê este. */
    vida_na_saida_por_segundo_max: Math.max(0, ...vidaNaSaidaPorSegundo),
    segundos_acima_da_meta_na_saida: vidaNaSaidaPorSegundo.filter((n) => n > META.vidaPorSegundo).length,
    vida_na_saida_por_segundo: vidaNaSaidaPorSegundo,
    vida_na_saida_n: vidaNaSaidaPorSegundo.reduce((s, n) => s + n, 0),
    /** O que pesa no envio com vida: bytes de cada pedaço (JSON), na média e nos 5% maiores (pelo gzip). */
    partes_media_bytes: mediaDasPartes(comVida),
    partes_nos_maiores_bytes: mediaDasPartes(ordenados.slice(0, Math.max(1, Math.ceil(ordenados.length * 0.05)))),
    /** O envio inteiro que leva a `vida` (a meta de 1,5 KB é sobre ele). */
    vida_gzip_bytes: resumo(comVida.map((e) => e.gzip)),
    vida_bruto_bytes: resumo(comVida.map((e) => e.bytes)),
    /** Só o campo `vida` desses envios: quanto do envio é a vida. */
    vida_campo_gzip_bytes: resumo(comVida.map((e) => e.vidaGzip)),
    envios_por_segundo_max: Math.max(0, ...todosPorSegundo),
    todos_gzip_bytes: resumo(doTrecho.map((e) => e.gzip)),
    maior_envio_gzip_bytes: Math.max(0, ...doTrecho.map((e) => e.gzip)),
    novos_por_segundo: novosPorSegundo,
    maior_envio_por_segundo_gzip: maiorPorSegundo,
    tipos,
  }
}

// ---------------------------------------------------------------- o robô de cada jogadora

const VIZINHOS: ReadonlyArray<readonly [number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]

interface RelatorioDoRobo {
  nome: string
  enviados: number
  aceitos: number
  recusados: Record<string, number>
}

/** Manda o `token.move` dela ao mestre como o socket entregaria: `net:message`, na fila das mensagens dela. */
function emitirPasso(rede: RedeDeMentira, clientId: string, msg: { type: 'token.move'; reqId: string; tokenId: string; x: number; y: number }): void {
  rede.fila = rede.fila
    .then(() =>
      rede.mestre.evaluate(({ c, m }) => {
        window.__apEmitirTauri?.('net:message', { clientId: c, msg: m })
      }, { c: clientId, m: msg }),
    )
    .catch(() => undefined)
}

/** Anda casa a casa até um alvo sorteado na caixa dela; recusa ou alvo alcançado = alvo novo. */
async function andarComRobo(j: JogadoraDaRotina, inicio: { x: number; y: number }, rede: RedeDeMentira, fio: Fio, indice: number, ativo: () => boolean): Promise<RelatorioDoRobo> {
  const g = GRADE_DA_ROTINA
  const sorte = aleatorio(SEMENTE + indice)
  const rel: RelatorioDoRobo = { nome: j.nome, enviados: 0, aceitos: 0, recusados: {} }
  const sortear = (): { col: number; lin: number } => ({ col: j.caixa.x0 + Math.floor(sorte() * (j.caixa.x1 - j.caixa.x0 + 1)), lin: j.caixa.y0 + Math.floor(sorte() * (j.caixa.y1 - j.caixa.y0 + 1)) })
  let pos = { col: Math.floor(inicio.x / g), lin: Math.floor(inicio.y / g) }
  let alvo = sortear()
  await esperar(sorte() * 400)
  while (ativo()) {
    await esperar(REACAO_MS + (sorte() - 0.5) * 2 * VARIACAO_DA_REACAO_MS + (sorte() < HESITA ? HESITACAO_MS : 0))
    if (!ativo()) break
    if (pos.col === alvo.col && pos.lin === alvo.lin) alvo = sortear()
    let passo: readonly [number, number] = [Math.sign(alvo.col - pos.col), Math.sign(alvo.lin - pos.lin)]
    if (sorte() < ERRO_DE_MAO) {
      const i = VIZINHOS.findIndex(([a, b]) => a === passo[0] && b === passo[1])
      if (i >= 0) passo = VIZINHOS[(i + (sorte() < 0.5 ? 1 : 7)) % VIZINHOS.length]
    }
    const para = { col: Math.min(j.caixa.x1, Math.max(j.caixa.x0, pos.col + passo[0])), lin: Math.min(j.caixa.y1, Math.max(j.caixa.y0, pos.lin + passo[1])) }
    if (para.col === pos.col && para.lin === pos.lin) {
      alvo = sortear()
      continue
    }
    rel.enviados += 1
    const reqId = `robo-${j.clientId}-${rel.enviados}`
    const resposta = new Promise<RespostaDoPasso>((ok) => {
      fio.respostas.set(reqId, ok)
      setTimeout(() => {
        if (fio.respostas.delete(reqId)) ok({ ok: false, x: 0, y: 0, motivo: 'sem_resposta' })
      }, 3000)
    })
    emitirPasso(rede, j.clientId, { type: 'token.move', reqId, tokenId: j.tokenId, x: para.col * g + g / 2, y: para.lin * g + g / 2 })
    const r = await resposta
    if (r.ok && Number.isFinite(r.x) && Number.isFinite(r.y)) {
      rel.aceitos += 1
      pos = { col: Math.floor(r.x / g), lin: Math.floor(r.y / g) }
    } else {
      rel.recusados[r.motivo] = (rel.recusados[r.motivo] ?? 0) + 1
      alvo = sortear()
    }
  }
  return rel
}

// ---------------------------------------------------------------- câmera

const PASSO_DO_GESTO_MS = 16

async function arrastarComOMeio(page: Page, de: { x: number; y: number }, para: { x: number; y: number }, duracao: number): Promise<void> {
  await page.mouse.move(de.x, de.y)
  await page.mouse.down({ button: 'middle' })
  const inicio = Date.now()
  for (;;) {
    const t = Math.min(1, (Date.now() - inicio) / duracao)
    await page.mouse.move(de.x + (para.x - de.x) * t, de.y + (para.y - de.y) * t)
    if (t >= 1) break
    await page.waitForTimeout(PASSO_DO_GESTO_MS)
  }
  await page.mouse.up({ button: 'middle' })
}

/** Jogadora medida: afasta com a roda, no centro do pátio, até o pátio inteiro (com 2 casas de folga) caber na tela. */
async function afastarAteOPatioCaber(p: Pagina): Promise<void> {
  const g = GRADE_DA_ROTINA
  const patio = salaDaRotina('sala-patio')
  const meio = centroDoPatio()
  for (let i = 0; i < 40; i++) {
    const a = await naTela(p, (patio.x0 - 2) * g, (patio.y0 - 2) * g)
    const b = await naTela(p, (patio.x1 + 2) * g, (patio.y1 + 2) * g)
    if (a.x >= 0 && a.y >= 0 && b.x <= a.w && b.y <= a.h) return
    const c = await naTela(p, meio.x, meio.y)
    await p.page.mouse.move(Math.min(a.w - 10, Math.max(10, c.x)), Math.min(a.h - 10, Math.max(10, c.y)))
    await p.page.mouse.wheel(0, 100)
    await p.page.waitForTimeout(120)
  }
}

/** Mestre: traz o centro do pátio ao meio da tela e aproxima até a casa ter `alvo` px (para a folha de contato). */
async function aproximarNoPatio(p: Pagina, alvo: number): Promise<number> {
  const meio = centroDoPatio()
  for (let i = 0; i < 6; i++) {
    const c = await naTela(p, meio.x, meio.y)
    const centro = { x: c.w / 2, y: c.h / 2 }
    if (Math.hypot(centro.x - c.x, centro.y - c.y) < 40) break
    const dx = Math.max(-c.w * 0.4, Math.min(c.w * 0.4, centro.x - c.x))
    const dy = Math.max(-c.h * 0.4, Math.min(c.h * 0.4, centro.y - c.y))
    await arrastarComOMeio(p.page, { x: centro.x - dx / 2, y: centro.y - dy / 2 }, { x: centro.x + dx / 2, y: centro.y + dy / 2 }, 250)
    await p.page.waitForTimeout(100)
  }
  for (let i = 0; i < 60; i++) {
    const c = await naTela(p, meio.x, meio.y)
    if (GRADE_DA_ROTINA * c.escala >= alvo) return c.escala
    await p.page.mouse.move(c.x, c.y)
    await p.page.mouse.wheel(0, -100)
    await p.page.waitForTimeout(60)
  }
  return (await naTela(p, meio.x, meio.y)).escala
}

/**
 * FOLHA DE CONTATO do balanço ao andar: um boneco que anda (mudou de lugar em 150 ms), perto do meio da tela do
 * mestre, 12 recortes a ~60 ms, cada um com o tempo decorrido embaixo, numa imagem só. Tudo na página: o recorte é
 * copiado do canvas logo depois de um `render()`, na mesma tarefa.
 */
async function folhaDoBalanco(p: Pagina, lado: number): Promise<{ png: Buffer; tempos: number[] } | null> {
  const r = await p.page.evaluate(
    async ({ lado, quadros, intervalo }) => {
      const sonda = (window as unknown as JanelaDaRotina).__labSonda // as: a sonda pendura no window
      const app = sonda?.appMestre
      const camada = sonda?.vidaMestre
      if (app === undefined || camada === undefined) return null
      const pessoas = camada.container.children[2]?.children ?? []
      const posicoes = () => pessoas.map((s) => (s.visible ? s.getGlobalPosition() : null))
      const meio = { x: app.screen.width / 2, y: app.screen.height / 2 }
      let escolhido = -1
      for (let tentativa = 0; tentativa < 30 && escolhido < 0; tentativa++) {
        const a = posicoes()
        await new Promise((ok) => setTimeout(ok, 150))
        const b = posicoes()
        let melhor = Infinity
        for (let i = 0; i < b.length; i++) {
          const pa = a[i]
          const pb = b[i]
          if (pa === null || pb === null || pa === undefined || pb === undefined) continue
          const dentro = pb.x > lado && pb.y > lado && pb.x < app.screen.width - lado && pb.y < app.screen.height - lado
          const dist = Math.hypot(pb.x - meio.x, pb.y - meio.y)
          if (Math.hypot(pb.x - pa.x, pb.y - pa.y) > 0.5 && dentro && dist < melhor) {
            melhor = dist
            escolhido = i
          }
        }
      }
      const sprite = pessoas[escolhido]
      if (sprite === undefined) return null
      const res = app.renderer.resolution
      const colunas = 4
      const faixa = 24
      const topo = 30
      const folha = document.createElement('canvas')
      folha.width = colunas * lado
      folha.height = topo + Math.ceil(quadros / colunas) * (lado + faixa)
      const ctx = folha.getContext('2d')
      if (ctx === null) return null
      ctx.fillStyle = '#151515'
      ctx.fillRect(0, 0, folha.width, folha.height)
      ctx.fillStyle = '#f0f0f0'
      ctx.font = '15px sans-serif'
      ctx.fillText(`Balanço do boneco andando: ${quadros} recortes do mestre, um a cada ~${intervalo} ms (tempo decorrido embaixo)`, 10, 20)
      const tempos: number[] = []
      const t0 = performance.now()
      for (let i = 0; i < quadros; i++) {
        if (i > 0) await new Promise((ok) => setTimeout(ok, Math.max(0, t0 + i * intervalo - performance.now())))
        app.render()
        const pos = sprite.getGlobalPosition()
        const dt = Math.round(performance.now() - t0)
        tempos.push(dt)
        const cx = (i % colunas) * lado
        const cy = topo + Math.floor(i / colunas) * (lado + faixa)
        ctx.drawImage(app.canvas, (pos.x - lado / 2) * res, (pos.y - lado * 0.6) * res, lado * res, lado * res, cx, cy, lado, lado)
        ctx.fillStyle = '#f0f0f0'
        ctx.fillText(`${dt} ms`, cx + 8, cy + lado + 17)
      }
      return { png: folha.toDataURL('image/png').split(',')[1] ?? '', tempos }
    },
    { lado, quadros: 12, intervalo: 60 },
  )
  return r === null ? null : { png: Buffer.from(r.png, 'base64'), tempos: r.tempos }
}

/**
 * PROVA DO DESLIZE (`LAB_ROTINA_DESLIZE=1`, escada do R0.3, degrau 3): um boneco que anda, perto do meio da tela, com
 * a posição na tela a cada quadro por `segundos` (o gráfico) e 12 recortes FIXOS a cada ~100 ms (a folha: o recorte
 * não segue o boneco, então o andar aparece). Sai em %TEMP%/labirinto-desempenho/deslize, com `rotulo` no nome.
 */
async function provaDoDeslize(p: Pagina, rotulo: string, segundos: number): Promise<void> {
  const r = await p.page.evaluate(
    async ({ vida, app: chaveDoApp, segundos, quadros, intervalo, lado }) => {
      const sonda = (window as unknown as JanelaDaRotina).__labSonda // as: a sonda pendura no window
      const app = sonda?.[chaveDoApp]
      const camada = sonda?.[vida]
      if (app === undefined || camada === undefined) return null
      const pessoas = camada.container.children[2]?.children ?? []
      const posicoes = () => pessoas.map((s) => (s.visible ? s.getGlobalPosition() : null))
      const meio = { x: app.screen.width / 2, y: app.screen.height / 2 }
      // Um que anda há 1 s seguido (3 olhadas), o mais perto do meio.
      let escolhido = -1
      for (let tentativa = 0; tentativa < 40 && escolhido < 0; tentativa++) {
        const olhadas = [posicoes()]
        for (let k = 0; k < 3; k++) {
          await new Promise((ok) => setTimeout(ok, 330))
          olhadas.push(posicoes())
        }
        let melhor = Infinity
        for (let i = 0; i < pessoas.length; i++) {
          const ps = olhadas.map((o) => o[i])
          if (ps.some((q) => q === null || q === undefined)) continue
          const anda = ps.slice(1).every((q, k) => q !== null && q !== undefined && ps[k] !== null && ps[k] !== undefined && Math.hypot(q.x - (ps[k]?.x ?? 0), q.y - (ps[k]?.y ?? 0)) > 2)
          const ultimo = ps[ps.length - 1]
          if (!anda || ultimo === null || ultimo === undefined) continue
          const dentro = ultimo.x > lado && ultimo.y > lado && ultimo.x < app.screen.width - lado && ultimo.y < app.screen.height - lado
          const dist = Math.hypot(ultimo.x - meio.x, ultimo.y - meio.y)
          if (dentro && dist < melhor) {
            melhor = dist
            escolhido = i
          }
        }
      }
      const sprite = pessoas[escolhido]
      if (sprite === undefined) return null
      // O gráfico: a posição a cada quadro (o relógio da página).
      const amostras: Array<[number, number, number]> = []
      const t0 = performance.now()
      await new Promise<void>((fim) => {
        const passo = (agora: number) => {
          const pos = sprite.getGlobalPosition()
          amostras.push([Math.round((agora - t0) * 10) / 10, Math.round(pos.x * 100) / 100, Math.round(pos.y * 100) / 100])
          if (agora - t0 < segundos * 1000) requestAnimationFrame(passo)
          else fim()
        }
        requestAnimationFrame(passo)
      })
      // A folha: o recorte fica parado, centrado onde o boneco está ao começar.
      const res = app.renderer.resolution
      const colunas = 4
      const faixa = 24
      const topo = 30
      const folha = document.createElement('canvas')
      folha.width = colunas * lado
      folha.height = topo + Math.ceil(quadros / colunas) * (lado + faixa)
      const ctx = folha.getContext('2d')
      if (ctx === null) return null
      ctx.fillStyle = '#151515'
      ctx.fillRect(0, 0, folha.width, folha.height)
      ctx.fillStyle = '#f0f0f0'
      ctx.font = '15px sans-serif'
      const centro = sprite.getGlobalPosition()
      const tempos: number[] = []
      const t1 = performance.now()
      for (let i = 0; i < quadros; i++) {
        if (i > 0) await new Promise((ok) => setTimeout(ok, Math.max(0, t1 + i * intervalo - performance.now())))
        app.render()
        const dt = Math.round(performance.now() - t1)
        tempos.push(dt)
        const cx = (i % colunas) * lado
        const cy = topo + Math.floor(i / colunas) * (lado + faixa)
        ctx.drawImage(app.canvas, (centro.x - lado / 2) * res, (centro.y - lado / 2) * res, lado * res, lado * res, cx, cy, lado, lado)
        // Uma cruz no ponto de partida: a régua para ver o boneco sair dela.
        ctx.strokeStyle = 'rgba(255,80,80,0.8)'
        ctx.beginPath()
        ctx.moveTo(cx + lado / 2 - 6, cy + lado / 2)
        ctx.lineTo(cx + lado / 2 + 6, cy + lado / 2)
        ctx.moveTo(cx + lado / 2, cy + lado / 2 - 6)
        ctx.lineTo(cx + lado / 2, cy + lado / 2 + 6)
        ctx.stroke()
        ctx.fillStyle = '#f0f0f0'
        ctx.fillText(`${dt} ms`, cx + 8, cy + lado + 17)
      }
      return { png: folha.toDataURL('image/png').split(',')[1] ?? '', tempos, amostras }
    },
    { vida: p.vida, app: p.app, segundos, quadros: 12, intervalo: 100, lado: 140 },
  )
  if (r === null) throw new Error(`${p.nome}: a prova do deslize não achou boneco andando`)
  const pasta = resolve(process.env.TEMP ?? process.cwd(), 'labirinto-desempenho', 'deslize')
  mkdirSync(pasta, { recursive: true })
  writeFileSync(resolve(pasta, `${rotulo}-${p.nome.toLowerCase()}-folha.png`), Buffer.from(r.png, 'base64'))
  writeFileSync(resolve(pasta, `${rotulo}-${p.nome.toLowerCase()}-amostras.json`), JSON.stringify({ tempos_da_folha: r.tempos, amostras: r.amostras }))
}

// ---------------------------------------------------------------- o registro

type Tela = Awaited<ReturnType<typeof trecho>>['tela']
type EnviosDaJogadora = ReturnType<typeof enviosDoTrecho> & { jogadora: string; cena: string }

interface Pico {
  janela: number
  segundos: number
  tiros: Array<{ cena: string; gente: number; fichas: number }>
  /** A conta de quem ouviu o tiro (ms), uma por cena. */
  ouvir_ms: Resumo
  tique_ms: Resumo
  cones_ms: Resumo
  telas: Tela[]
  envios: EnviosDaJogadora[]
}

interface Janela {
  janela: number
  com_pico: boolean
  duracao_s: number
  telas: Array<Tela & { figurantes_na_tela: Resumo; figurantes_na_tela_min: number }>
  tique_ms: Resumo
  cones_ms: Resumo
  envios: EnviosDaJogadora[]
  porta: { alternada: number; latencia_ms: Resumo; por_jogadora: Array<{ jogadora: string; ms: Array<number | null> }>; amostra: string | null }
  prints: Record<string, string>
}

// ---------------------------------------------------------------- a mesa

const contextos: BrowserContext[] = []
test.afterEach(async () => {
  await fecharAsJogadoras()
  await Promise.all(contextos.splice(0).map((c) => c.close()))
})

/** Espera a vida aparecer numa página; sem ela, o erro diz o que a sonda tem (o código-fonte é de outro agente). */
async function esperarAVida(p: Pagina, erros: readonly string[]): Promise<void> {
  const fim = Date.now() + 45_000
  for (;;) {
    const c = await contarNaTela(p)
    if (c.desenhados > 0) return
    if (Date.now() > fim) {
      const chaves = await p.page.evaluate(() => Object.keys((window as unknown as JanelaDaRotina).__labSonda ?? {})) // as: a sonda pendura no window
      throw new Error(`${p.nome}: nenhum figurante desenhado em 45 s (camada ${c.desenhados === -1 ? 'ausente' : 'vazia'}; sonda: ${chaves.join(', ')}; erros: ${erros.join(' | ') || 'nenhum'})`)
    }
    await p.page.waitForTimeout(500)
  }
}

let folhaFeita = false

for (const caso of CASOS) {
  test(`peso da rotina ${caso.id}`, async ({ browser, baseURL }) => {
    test.setTimeout(30 * 60_000)
    if (baseURL === undefined) throw new Error('sem baseURL')
    const inicioDoCaso = Date.now()
    const marco = (texto: string): void => console.log(`[${caso.id} ${((Date.now() - inicioDoCaso) / 1000).toFixed(1)}s] ${texto}`)
    mkdirSync(PROVAS, { recursive: true })
    const { arquivos, mapas } = discoDaRotina(caso.cenas)
    const mapaA = mapas.get(CENA_A)
    if (mapaA === undefined) throw new Error('sem a cena A')
    const portaId = portaNoPonto(mapaA, pontoDaPortaNorte())
    const jogadoras = jogadorasDaRotina(caso.cenas)
    const erros: string[] = []

    // ---- o mestre abre a mesa
    const ctxMestre = await browser.newContext({ baseURL, viewport: { width: caso.tela.largura, height: caso.tela.altura }, deviceScaleFactor: caso.tela.dpr })
    contextos.push(ctxMestre)
    await ctxMestre.addInitScript(coletor)
    const mestrePage = await ctxMestre.newPage()
    mestrePage.on('pageerror', (e) => erros.push(`mestre: ${e.message}`))
    const rede = await mestreAbreAMesa(mestrePage, { arquivos, aventura: AVENTURA_DA_ROTINA, codigo: CODIGO, guardaAsGravacoes: false })
    await carimbarASaida(mestrePage)
    marco('mestre: mesa aberta')
    const temSonda = await mestrePage.evaluate(() => {
      const s = (window as unknown as JanelaDaRotina).__labSonda // as: a sonda pendura no window
      return { vidaStore: s?.vidaStore !== undefined, medidas: s?.medidasDaVida !== undefined, camada: s?.vidaMestre !== undefined }
    })
    if (!temSonda.vidaStore || !temSonda.medidas || !temSonda.camada) throw new Error(`a sonda do mestre está incompleta: ${JSON.stringify(temSonda)} (build sem VITE_LAB_SONDA=1, ou o R0.3 ainda não registrou)`)
    const cdpMestre = await ctxMestre.newCDPSession(mestrePage)
    await cdpMestre.send('Performance.enable', { timeDomain: 'threadTicks' })
    const mestre: Pagina = { page: mestrePage, papel: 'mestre', nome: 'mestre', cena: CENA_A, cdp: cdpMestre, vida: 'vidaMestre', app: 'appMestre' }

    // ---- as 5 jogadoras entram e ganham a ficha
    const fio = criarFio()
    const medidas: Pagina[] = []
    const sockets = new Map<string, WebSocketRoute>()
    const paginasDasJogadoras: Array<{ nome: string; page: Page }> = []
    for (const j of jogadoras) {
      const viewport = j.medida ? { width: caso.tela.largura, height: caso.tela.altura } : { width: 1024, height: 640 }
      const page = await jogadoraEntra(browser, baseURL, rede, { clientId: j.clientId, nome: j.nome, viewport, espera: 20_000, antesDeAbrir: j.medida ? async (pg) => { await pg.addInitScript(coletor) } : undefined })
      paginasDasJogadoras.push({ nome: j.nome, page })
      page.on('pageerror', (e) => erros.push(`${j.nome}: ${e.message}`))
      const ws = rede.sockets.get(j.clientId)
      if (ws === undefined) throw new Error(`${j.nome}: sem socket na LAN de mentira`)
      escutar(ws, j.clientId, fio)
      sockets.set(j.clientId, ws)
      await expect.poll(() => mestrePage.locator('#lb-rail-panel-room').innerText(), { timeout: 20_000 }).toContain(j.nome)
      await mestreAtribui(mestrePage, j.nome, j.ficha)
      await expect(page.locator('canvas').first()).toBeVisible({ timeout: 30_000 })
      if (j.medida) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
        medidas.push({ page, papel: 'jogador', nome: j.nome, cena: j.sceneId, cdp, vida: 'vidaJogador', app: 'appJogador' })
      }
      marco(`${j.nome}: entrou na ${j.sceneId}`)
    }
    // Com 2 cenas, a vida da cena B só anda com ela carregada no mestre: abre e volta, se ainda não andou.
    const cenasComGente = async (): Promise<string[]> => mestrePage.evaluate(() => Array.from((window as unknown as JanelaDaRotina).__labSonda?.vidaStore?.getState().gente.keys() ?? [])) // as: a sonda pendura no window
    let abriuACenaB = false
    if (caso.cenas === 2) {
      await mestrePage.waitForTimeout(3000)
      if (!(await cenasComGente()).includes(CENA_B)) {
        abriuACenaB = true
        for (const id of [CENA_B, CENA_A]) {
          await mestrePage.evaluate((cena) => (window as unknown as JanelaDaRotina).__labSonda?.adventureStore?.getState().switchScene(cena), id) // as: a sonda pendura no window
          await mestrePage.waitForTimeout(3000)
        }
      }
    }
    await esperarAVida(mestre, erros)
    for (const p of medidas) await esperarAVida(p, erros)
    marco(`vida à vista; cenas com gente no mestre: ${(await cenasComGente()).join(', ')}`)

    // ---- as telas medidas: o zoom afastado das jogadoras e a resolução de cada uma
    for (const p of medidas) await afastarAteOPatioCaber(p)
    const telas: Array<Record<string, string | number>> = []
    for (const p of [mestre, ...medidas]) {
      const c = await contarNaTela(p)
      const res = await p.page.evaluate(() => ({ largura: window.innerWidth, altura: window.innerHeight, dpr: window.devicePixelRatio }))
      telas.push({ papel: p.papel, nome: p.nome, cena: p.cena, resolucao: `${res.largura}x${res.altura}`, dpr: res.dpr, zoom: r1(c.escala * 1000) / 1000, casa_px: r1(GRADE_DA_ROTINA * c.escala), figurantes_desenhados: c.desenhados, figurantes_na_tela: c.naTela, cones: c.cones })
    }
    marco(`telas: ${JSON.stringify(telas)}`)
    // As poças (`LAB_ROTINA_POCAS`) que cada tela desenhou: o mestre, as da cena; cada jogadora, as que ela conhece.
    const contarAsPocas = async (): Promise<Array<{ nome: string; desenhadas: number | null }>> =>
      Promise.all([{ nome: mestre.nome, page: mestrePage }, ...paginasDasJogadoras].map(async ({ nome, page }) => ({ nome, desenhadas: await pocasDesenhadas(page) })))
    const pocasAoComecar = await contarAsPocas()
    marco(`poças desenhadas ao começar: ${JSON.stringify(pocasAoComecar)}`)

    // `LAB_ROTINA_DESLIZE=antes|depois`: só a prova do deslize (gráfico e folha), sem as janelas.
    const rotuloDoDeslize = process.env.LAB_ROTINA_DESLIZE ?? ''
    if (rotuloDoDeslize !== '') {
      const ana = medidas[0]
      if (ana === undefined) throw new Error('sem jogadora medida para a prova do deslize')
      await provaDoDeslize(ana, `${rotuloDoDeslize}-${caso.id}`, 4)
      await provaDoDeslize(mestre, `${rotuloDoDeslize}-${caso.id}`, 4)
      marco('prova do deslize gravada')
      return
    }

    // ---- os robôs andam até o fim das janelas
    let robosAtivos = true
    const robos = jogadoras.map((j, i) => {
      const ficha = mapas.get(j.sceneId)?.tokens.find((t) => t.id === j.tokenId)
      if (ficha === undefined) throw new Error(`${j.nome}: a ficha não está no mapa`)
      return andarComRobo(j, ficha, rede, fio, i, () => robosAtivos)
    })
    await esperar(5000)
    marco('robôs andando; começam as janelas')

    let portaAberta = false
    const alternarPorta = async (): Promise<EsperaDaPorta> => {
      const espera: EsperaDaPorta = { wallId: portaId, aberta: !portaAberta, t0: Date.now(), chegadas: new Map(), amostra: null }
      fio.portas.push(espera)
      const ficou = await mestrePage.evaluate((id) => {
        const loja = (window as unknown as JanelaDaRotina).__labSonda?.mapStore?.getState() // as: a sonda pendura no window
        const parede = loja?.map.walls.find((w) => w.id === id)
        if (loja === undefined || parede === undefined || parede.door === null) return null
        loja.setWallDoor(id, { ...parede.door, open: !parede.door.open })
        return !parede.door.open
      }, portaId)
      if (ficou === null) throw new Error(`a porta ${portaId} não está no mapa do mestre`)
      portaAberta = ficou
      return espera
    }

    const paginas = [mestre, ...medidas]
    const janelas: Janela[] = []
    const cenarios: Array<Tela & { cenario: string }> = []
    let pico: Pico | null = null
    for (let n = 1; n <= JANELAS; n++) {
      const comPico = n === 2
      const inicio = await Promise.all(paginas.map(marcar))
      const t0 = Date.now()
      const contagens = new Map<string, number[]>(paginas.map((p) => [p.nome, []]))
      const portasDaJanela: EsperaDaPorta[] = []
      const segundosDaPorta = Array.from({ length: PORTAS_POR_JANELA }, (_, k) => Math.floor(((k + 0.5) * JANELA_S) / PORTAS_POR_JANELA))
      let picoInicio: Marca[] = []
      let tiros: Array<{ cena: string; gente: number; fichas: number }> = []
      for (let s = 0; s < JANELA_S; s++) {
        // `LAB_ROTINA_PERFIL=1`: o perfil de CPU do mestre nos primeiros `PICO_S` de cada janela (fora do repo, em %TEMP%).
        if (PERFIL && s === 0) {
          await cdpMestre.send('Profiler.enable')
          await cdpMestre.send('Profiler.setSamplingInterval', { interval: 250 })
          await cdpMestre.send('Profiler.start')
        }
        if (PERFIL && s === PICO_S) {
          const { profile } = await cdpMestre.send('Profiler.stop')
          const pasta = resolve(process.env.TEMP ?? process.cwd(), 'labirinto-desempenho', 'perfis')
          mkdirSync(pasta, { recursive: true })
          writeFileSync(resolve(pasta, `${caso.id}-janela-${n}.cpuprofile`), JSON.stringify(profile))
          marco(`perfil da janela ${n} gravado em ${pasta}`)
        }
        if (comPico && s === 0) {
          picoInicio = await Promise.all(paginas.map(marcar))
          const cenas = caso.cenas === 2 ? [CENA_A, CENA_B] : [CENA_A]
          tiros = await mestrePage.evaluate(
            ({ cenas, origem, alcance }) => cenas.map((cena) => ({ cena, ...((window as unknown as JanelaDaRotina).__labSonda?.vidaStore?.getState().tiro(origem, { sceneId: cena, alcance }) ?? { gente: -1, fichas: -1 }) })), // as: a sonda pendura no window
            { cenas, origem: centroDoPatio(), alcance: ALCANCE_QUE_TODOS_OUVEM },
          )
          marco(`tiro no pátio: ${JSON.stringify(tiros)}`)
        }
        if (comPico && s === PICO_S && picoInicio.length > 0) {
          const picoFim = await Promise.all(paginas.map(marcar))
          const telasDoPico = await Promise.all(paginas.map((p, i) => trecho(p, picoInicio[i], picoFim[i])))
          const saidasDoPico = await lerSaidas(mestrePage)
          pico = {
            janela: n,
            segundos: PICO_S,
            tiros,
            ouvir_ms: resumo(telasDoPico[0].ouvir),
            tique_ms: resumo(telasDoPico[0].tique),
            cones_ms: resumo(telasDoPico[0].cones),
            telas: telasDoPico.map((x) => x.tela),
            envios: jogadoras.map((j) => ({ jogadora: j.nome, cena: j.sceneId, ...enviosDoTrecho(fio, j.clientId, picoInicio[0].node, picoFim[0].node, saidasDoPico) })),
          }
          for (const x of telasDoPico) cenarios.push({ cenario: `pico-${PICO_S}s ${x.tela.nome}`, ...x.tela })
        }
        if (segundosDaPorta.includes(s)) portasDaJanela.push(await alternarPorta())
        for (const p of paginas) {
          const c = await contarNaTela(p)
          contagens.get(p.nome)?.push(c.naTela)
        }
        await esperar(t0 + (s + 1) * 1000 - Date.now())
      }
      const fim = await Promise.all(paginas.map(marcar))
      const trechos = await Promise.all(paginas.map((p, i) => trecho(p, inicio[i], fim[i])))
      const saidasDaJanela = await lerSaidas(mestrePage)
      for (const x of trechos) cenarios.push({ cenario: `janela-${n} ${x.tela.nome}`, ...x.tela })
      // Os prints depois da janela: a cópia do canvas não entra na medida.
      const prints: Record<string, string> = {}
      for (const p of [mestre, medidas[0]]) {
        if (p === undefined) continue
        const nomeDoArquivo = `${caso.id}-janela-${n}-${p.nome.toLowerCase()}.png`
        writeFileSync(resolve(PROVAS, nomeDoArquivo), await printDoCanvas(p, 800))
        prints[p.nome] = nomeDoArquivo
      }
      await esperar(ESPERA_DA_PORTA_MS - (Date.now() - (portasDaJanela[portasDaJanela.length - 1]?.t0 ?? 0)))
      const latencias = portasDaJanela.flatMap((e) => Array.from(e.chegadas.values()))
      janelas.push({
        janela: n,
        com_pico: comPico,
        duracao_s: JANELA_S,
        telas: trechos.map((x) => ({ ...x.tela, figurantes_na_tela: resumo(contagens.get(x.tela.nome) ?? []), figurantes_na_tela_min: Math.min(...(contagens.get(x.tela.nome) ?? [0])) })),
        tique_ms: resumo(trechos[0].tique),
        cones_ms: resumo(trechos[0].cones),
        envios: jogadoras.map((j) => ({ jogadora: j.nome, cena: j.sceneId, ...enviosDoTrecho(fio, j.clientId, inicio[0].node, fim[0].node, saidasDaJanela) })),
        porta: {
          alternada: portasDaJanela.length,
          latencia_ms: resumo(latencias),
          por_jogadora: jogadoras.map((j) => ({ jogadora: j.nome, ms: portasDaJanela.map((e) => e.chegadas.get(j.clientId) ?? null) })),
          amostra: portasDaJanela.find((e) => e.amostra !== null)?.amostra ?? null,
        },
        prints,
      })
      marco(`janela ${n}: ${JSON.stringify(trechos.map((x) => [x.tela.nome, x.tela.fps, x.tela.quadro_p95_ms, x.tela.longas_max_ms]))}`)
    }
    robosAtivos = false
    const pocasAoFim = await contarAsPocas()
    const saidasDoCaso = await lerSaidas(mestrePage)
    const repasse = jogadoras.map((j) => ({ jogadora: j.nome, ...atrasoDoRepasse(fio, saidasDoCaso, j.clientId) }))
    const relatoriosDosRobos = await Promise.all(robos)
    const reconectou = jogadoras.filter((j) => rede.sockets.get(j.clientId) !== sockets.get(j.clientId)).map((j) => j.nome)

    // ---- a folha de contato do balanço (uma só, no primeiro caso que rodar)
    let folha: Record<string, unknown> | null = null
    if (!folhaFeita) {
      const escala = await aproximarNoPatio(mestre, 128)
      await mestrePage.waitForTimeout(800)
      const casa = GRADE_DA_ROTINA * escala
      const r = await folhaDoBalanco(mestre, Math.round(Math.min(320, Math.max(160, casa * 2))))
      if (r !== null) {
        writeFileSync(resolve(PROVAS, 'folha-do-balanco.png'), r.png)
        folhaFeita = true
        folha = { arquivo: 'folha-do-balanco.png', zoom: r1(escala * 100) / 100, casa_px: r1(casa), tempos_ms: r.tempos }
      } else folha = { erro: 'nenhum boneco andando perto do meio da tela do mestre em 30 tentativas' }
      marco(`folha: ${JSON.stringify(folha)}`)
    }

    // ---- as metas
    const metas: Array<{ meta: string; valor: number | string; passou: boolean }> = []
    const todas = [...janelas.map((j) => ({ rotulo: `janela ${j.janela}`, telas: j.telas, envios: j.envios })), ...(pico === null ? [] : [{ rotulo: 'pico', telas: pico.telas, envios: pico.envios }])]
    for (const { rotulo, telas: ts, envios } of todas) {
      for (const t of ts) {
        metas.push({ meta: `${rotulo} ${t.nome}: quadro p95 <= ${META.quadroP95Ms} ms`, valor: t.quadro_p95_ms, passou: t.quadro_p95_ms <= META.quadroP95Ms })
        metas.push({ meta: `${rotulo} ${t.nome}: nenhuma tarefa >= ${META.longaMs} ms`, valor: t.longas_max_ms, passou: t.longas_max_ms < META.longaMs })
      }
      for (const e of envios) {
        // Contados na saída do mestre: a chegada ao repasse soma o atraso do vaivém do CDP (`repasse`, no registro).
        metas.push({ meta: `${rotulo} ${e.jogadora}: <= ${META.vidaPorSegundo} envios da vida em todo segundo (saída do mestre)`, valor: e.vida_na_saida_por_segundo_max, passou: e.vida_na_saida_por_segundo_max <= META.vidaPorSegundo })
        metas.push({ meta: `${rotulo} ${e.jogadora}: envio da vida p95 <= ${META.gzipP95Bytes} B (gzip)`, valor: e.vida_gzip_bytes.p95, passou: e.vida_gzip_bytes.p95 <= META.gzipP95Bytes })
      }
    }
    const latenciasDaPorta = janelas.flatMap((j) => j.porta.por_jogadora.flatMap((x) => x.ms.filter((v): v is number => v !== null)))
    const porta = resumo(latenciasDaPorta)
    metas.push({ meta: `porta aberta pelo mestre chega à jogadora p95 <= ${META.portaP95Ms} ms (${porta.n} chegadas)`, valor: porta.p95, passou: porta.n > 0 && porta.p95 <= META.portaP95Ms })
    for (const j of janelas) for (const t of j.telas.filter((x) => x.papel === 'jogador')) metas.push({ meta: `janela ${j.janela} ${t.nome}: >= ${META.naTelaMin} figurantes na tela o tempo todo (condição da medida)`, valor: t.figurantes_na_tela_min, passou: t.figurantes_na_tela_min >= META.naTelaMin })
    const tiques = janelas.map((j) => j.tique_ms.p95)
    const tiqueMax = Math.max(0, ...janelas.map((j) => j.tique_ms.max))

    const navegador = { executavel: process.env.LAB_NAVEGADOR || 'chromium do Playwright', versao: browser.version(), gpu: await gpuDaPagina(mestrePage), nota: NOTA }
    const registro = {
      // Com janela (`LAB_DES_JANELA=1`) ou sem (headless): o headless pode esconder custo de GPU e de composição.
      modo_do_navegador: test.info().project.use.headless === false ? 'com janela' : 'headless',
      caso,
      mapa: { nome: `${AVENTURA_DA_ROTINA} (sintético, desempenho/mapaDaRotina.ts)`, lado: `${mapaA.width}x${mapaA.height}`, grade: mapaA.grid, paredes: mapaA.walls.length, salas: mapaA.regions.length, fichas: mapaA.tokens.length, luzes: mapaA.lights.length, pocas: (mapaA.pocas ?? []).length, gente: (mapaA.gente ?? []).reduce((s, a) => s + a.quantidade, 0), cenas: caso.cenas },
      gpu: navegador.gpu,
      abrir_mestre: null,
      cenarios,
      rotina: {
        navegador,
        janela_s: JANELA_S,
        pico_s: PICO_S,
        jogadoras: jogadoras.map((j) => ({ nome: j.nome, cena: j.sceneId, sala: j.sala, medida: j.medida })),
        abriu_a_cena_b_para_carregar: abriuACenaB,
        telas,
        /** As poças desenhadas em cada tela (`data-pocas`), ao começar e ao fim das janelas; `null` = a tela não pintou poça. */
        pocas: { ao_comecar: pocasAoComecar, ao_fim: pocasAoFim },
        janelas,
        pico,
        porta: { wall: portaId, latencia_ms: porta },
        tique_p95_por_janela_ms: tiques,
        tique_max_ms: tiqueMax,
        tique_acima_do_gatilho_do_worker: Math.max(0, ...tiques) > META.tiqueWorkerMs,
        robos: relatoriosDosRobos,
        reconectou,
        falhas_do_fio: fio.falhas.slice(0, 5),
        /** O atraso do repasse da LAN de mentira em cada envio com a vida: chegada no Node menos saída no mestre. */
        repasse,
        diagnostico_do_fio: fio.diagnostico(),
        folha,
        metas,
        passou: metas.every((m) => m.passou),
      },
      erros_de_pagina: erros,
    }
    if (SAIDA !== '') appendFileSync(SAIDA, `${JSON.stringify(registro)}\n`)
    console.log(`DESEMPENHO ${caso.id} ${JSON.stringify({ passou: registro.rotina.passou, reprovas: metas.filter((m) => !m.passou).map((m) => `${m.meta} = ${m.valor}`), erros })}`)
    expect(erros, 'erros de página durante a medida').toEqual([])
  })
}
