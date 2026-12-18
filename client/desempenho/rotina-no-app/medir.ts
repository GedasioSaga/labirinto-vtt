// PESO DA MULTIDÃO NO APP DE VERDADE (R0.4 de docs/planos/imersao/ROTINA-ARQUITETURA.md, §4 item 4; 15/12/2026).
//
// A mesma mesa do R0.3 (`peso-da-rotina.spec.ts`: 8 salas, 80 figurantes, 30 fichas em ronda, 5 jogadoras andando por
// robô), mas o mestre é o APP DE PROVA (Tauri + WebView2), lido pela depuração remota (porta 9333), e as 5 jogadoras
// são páginas do Chromium nesta mesma máquina, entrando pela LAN do app (o servidor Rust de verdade).
//
// COMO RODA (bash, da raiz; o app montado por `tmp/noite-0640/montar-app.sh` com VITE_LAB_SONDA=1, numa CÓPIA da
// campanha semeada por `semear.ts`):
//   node_modules/.bin/esbuild client/desempenho/rotina-no-app/medir.ts --bundle --platform=node --format=cjs \
//     --external:playwright --outfile=<scratch>/medir.cjs
//   node scripts/pesado.cjs -- node <scratch>/medir.cjs --exe <labirinto.exe> --modo peso|fora --saida <pasta>
// Opções: `--freio-desligado` abre o WebView2 com os argumentos que desligam o freio de segundo plano (os mesmos que
// iriam no `additionalBrowserArgs` da janela no tauri.conf.json); `--janela-s N` encurta as janelas para depurar.
//
// O QUE MEDE. `--modo peso`: 3 janelas de 60 s (a 2ª abre com o tiro no pátio; os 10 s do pico saem à parte):
// quadros e tarefas longas no mestre (o app) e em 2 jogadoras (Ana e Bia, 1920x1080, zoom de prova); por jogadora e por
// segundo, os envios com `vida` na SAÍDA do mestre (o `invoke('net_send')`, relógio da página) e na chegada à página
// dela (o quadro do WebSocket, relógio do Node), e o tamanho de cada um depois do gzip; o tique da vida (a sonda); a
// porta que o mestre abre e fecha 5 vezes por janela, do clique à 1ª mensagem dela com a porta mudada.
// Cidade viva (17/12/2026): também o TRABALHO de cada quadro (script e desenho do Pixi, a `performance.measure` da sonda
// em volta do ticker), no mestre e nas jogadoras medidas, os quadros perdidos e os bytes gzip da vida por segundo. A
// mesa da cidade cheia (`cidadeCheia.ts`, com `--casas 0|10`) é semeada no lugar do `semear.ts` e medida por aqui.
// `--modo fora`: o mestre fora de foco, 6 min minimizado e 6 min atrás de outra janela, com os robôs andando: o
// intervalo entre tiques (o `darPasso` embrulhado) e a porta a cada 20 s.
import { spawn, type ChildProcess } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { networkInterfaces } from 'node:os'
import { resolve } from 'node:path'
import { gzipSync } from 'node:zlib'
import { chromium, type Browser, type CDPSession, type Page } from 'playwright'
import { AVENTURA_DA_ROTINA, CENA_A, centroDoPatio, discoDaRotina, GRADE_DA_ROTINA, jogadorasDaRotina, pontoDaPortaNorte, salaDaRotina, type JogadoraDaRotina } from '../mapaDaRotina'
import { cobrirAJanela, levarAoMonitor, naJanela } from './janela'

// ---------------------------------------------------------------- argumentos

function arg(nome: string, padrao = ''): string {
  const i = process.argv.indexOf(`--${nome}`)
  return i >= 0 ? (process.argv[i + 1] ?? padrao) : padrao
}
const EXE = arg('exe')
const MODO = arg('modo', 'peso') as 'peso' | 'fora'
const SAIDA = arg('saida', resolve(process.cwd(), 'tmp', 'r04'))
const FREIO_DESLIGADO = process.argv.includes('--freio-desligado')
const JANELA_S = Math.max(4, Number(arg('janela-s', '60')))
const FORA_S = Math.max(20, Number(arg('fora-s', '360')))
const NAVEGADOR = process.env.LAB_NAVEGADOR || 'C:/Users/gedasio.filho/AppData/Local/ms-playwright/chromium-1243/chrome-win64/chrome.exe'
const PORTA_CDP = 9333
/** O que o tauri.conf.json levaria em `additionalBrowserArgs` (o wry já põe o `--disable-features` de fábrica). */
const SEM_FREIO = '--disable-features=msWebOOUI,msPdfOOUI,msSmartScreenProtection,CalculateNativeWinOcclusion,IntensiveWakeUpThrottling --disable-background-timer-throttling --disable-backgrounding-occluded-windows --disable-renderer-backgrounding'

const META = { quadroP95Ms: 17, longaMs: 200, vidaPorSegundo: 5, gzipP95Bytes: 1536, tiqueP95Ms: 8, portaP95Ms: 250, intervaloMs: 250 }
const JANELAS = 3
const PICO_S = Math.min(10, Math.floor(JANELA_S / 2))
const PORTAS_POR_JANELA = 5
const ESPERA_DA_PORTA_MS = 3000
const ALCANCE_QUE_TODOS_OUVEM = 400
const REACAO_MS = 250
const VARIACAO_DA_REACAO_MS = 80
const ERRO_DE_MAO = 0.12
const HESITA = 0.1
const HESITACAO_MS = 300
const SEMENTE = 20261214

if (EXE === '') throw new Error('--exe <labirinto.exe do app de prova>')
mkdirSync(SAIDA, { recursive: true })

// ---------------------------------------------------------------- utilidades

const comeco = Date.now()
const diz = (...t: unknown[]): void => console.log(`[+${((Date.now() - comeco) / 1000).toFixed(1)}s]`, ...t)
const esperar = (ms: number): Promise<void> => new Promise((ok) => setTimeout(ok, Math.max(0, ms)))
const r1 = (n: number): number => Math.round(n * 10) / 10
const pct = (o: readonly number[], p: number): number => (o.length === 0 ? 0 : o[Math.min(o.length - 1, Math.floor((o.length - 1) * p))])
function resumo(valores: readonly number[]) {
  const o = [...valores].sort((a, b) => a - b)
  return { n: o.length, media: r1(o.reduce((s, v) => s + v, 0) / Math.max(1, o.length)), p50: r1(pct(o, 0.5)), p95: r1(pct(o, 0.95)), max: r1(o[o.length - 1] ?? 0) }
}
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
const campo = (v: unknown, k: string): unknown => (typeof v === 'object' && v !== null ? Reflect.get(v, k) : undefined)
function ipDaRede(): string {
  for (const lista of Object.values(networkInterfaces())) for (const i of lista ?? []) if (i.family === 'IPv4' && !i.internal && /^(192\.168|10\.|172\.(1[6-9]|2\d|3[01]))/.test(i.address)) return i.address
  return '127.0.0.1'
}

// ---------------------------------------------------------------- o que roda nas páginas

/**
 * Quadros (rAF), tarefas longas e o TRABALHO de cada quadro (Cidade viva: a `performance.measure` 'lab-quadro' que a
 * sonda do app grava em volta do ticker do Pixi, `src/pixi/sondaDoQuadro.ts`; o nome vai escrito aqui porque esta função
 * roda na página). Na jogadora entra antes do script dela; no mestre, logo depois de abrir.
 */
function coletor(): void {
  const w = window as unknown as { __des?: { quadros: number[]; longas: number[][]; trabalho: number[][] } } // as: campo nosso pendurado no window (sem tipo no DOM)
  if (w.__des !== undefined) return
  const des = { quadros: [] as number[], longas: [] as number[][], trabalho: [] as number[][] } // as: só dá o tipo às listas vazias
  w.__des = des
  const laco = (t: number): void => {
    des.quadros.push(t)
    if (des.quadros.length > 40000) des.quadros.splice(0, 20000)
    requestAnimationFrame(laco)
  }
  requestAnimationFrame(laco)
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) des.longas.push([e.startTime, e.duration])
    }).observe({ type: 'longtask', buffered: true })
  } catch {
    // sem a API
  }
  try {
    new PerformanceObserver((l) => {
      for (const e of l.getEntries()) if (e.name === 'lab-quadro') des.trabalho.push([e.startTime, e.duration])
      if (des.trabalho.length > 40000) des.trabalho.splice(0, 20000)
    }).observe({ type: 'measure' })
  } catch {
    // sem a API
  }
}

/** Jogadora: guarda o socket da mesa (o robô manda o passo por ele, como a página mandaria). */
function guardarOSocket(): void {
  const Original = window.WebSocket
  class Guardado extends Original {
    constructor(url: string | URL, protocolos?: string | string[]) {
      super(url, protocolos)
      Reflect.set(window, '__wsDaMesa', this)
    }
  }
  window.WebSocket = Guardado
}

interface Pagina {
  page: Page
  papel: 'mestre' | 'jogador'
  nome: string
  cdp: CDPSession
  vida: 'vidaMestre' | 'vidaJogador'
  app: 'appMestre' | 'appJogador'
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
    const s = Reflect.get(window, '__labSonda')
    const m = s?.medidasDaVida
    return { t: performance.now(), mostrar: s?.[k]?.mostrarMs?.length ?? 0, tique: m?.tiqueMs.length ?? 0, cones: m?.conesMs.length ?? 0, ouvir: m?.ouvirMs.length ?? 0 }
  }, p.vida)
  const { metrics } = await p.cdp.send('Performance.getMetrics')
  return { ...lido, node: Date.now(), met: new Map(metrics.map((x) => [x.name, x.value])) }
}

async function trecho(p: Pagina, de: Marca, ate: Marca) {
  const lido = await p.page.evaluate(
    ({ a, b, k }) => {
      const des = Reflect.get(window, '__des') as { quadros: number[]; longas: number[][]; trabalho: number[][] } // as: o coletor acima pendurou este formato
      const tempos = des.quadros.filter((t) => t >= a.t && t <= b.t)
      const intervalos = tempos.slice(1).map((t, i) => t - tempos[i])
      const longas = des.longas.filter(([t]) => t >= a.t && t <= b.t).map(([, d]) => d)
      const trabalho = des.trabalho.filter(([t]) => t >= a.t && t <= b.t).map(([, d]) => d)
      const s = Reflect.get(window, '__labSonda')
      const m = s?.medidasDaVida
      return {
        intervalos,
        longas,
        trabalho,
        mostrar: (s?.[k]?.mostrarMs ?? []).slice(a.mostrar, b.mostrar) as number[],
        avisos: (s?.[k]?.avisosMs ?? []).slice(a.mostrar, b.mostrar) as number[],
        tique: (m?.tiqueMs ?? []).slice(a.tique, b.tique) as number[],
        cones: (m?.conesMs ?? []).slice(a.cones, b.cones) as number[],
        ouvir: (m?.ouvirMs ?? []).slice(a.ouvir, b.ouvir) as number[],
        visivel: document.visibilityState,
      }
    },
    { a: { t: de.t, mostrar: de.mostrar, tique: de.tique, cones: de.cones, ouvir: de.ouvir }, b: { t: ate.t, mostrar: ate.mostrar, tique: ate.tique, cones: ate.cones, ouvir: ate.ouvir }, k: p.vida },
  )
  const dur = ate.t - de.t
  const delta = (n: string): number => ((ate.met.get(n) ?? 0) - (de.met.get(n) ?? 0)) * 1000
  const q = [...lido.intervalos].sort((x, y) => x - y)
  // Quadro perdido: um intervalo de mais de 1,5 vez o normal da tela (a mediana; 60 Hz ou 144 Hz, tanto faz).
  const perdidos = lido.intervalos.filter((v) => v > 1.5 * pct(q, 0.5)).length
  return {
    tela: {
      papel: p.papel,
      nome: p.nome,
      visibilidade_no_fim: lido.visivel,
      duracao_ms: Math.round(dur),
      quadros: q.length,
      fps: r1((q.length * 1000) / Math.max(1, q.reduce((s, v) => s + v, 0))),
      quadro_p50_ms: r1(pct(q, 0.5)),
      quadro_p95_ms: r1(pct(q, 0.95)),
      quadro_p99_ms: r1(pct(q, 0.99)),
      quadro_max_ms: r1(q[q.length - 1] ?? 0),
      quadros_perdidos: perdidos,
      // O trabalho do quadro (script e desenho do Pixi, pela sonda): a medida que conta na cota da Cidade viva.
      trabalho_do_quadro_ms: resumo(lido.trabalho),
      trabalho_do_quadro_cru_ms: lido.trabalho.map((d) => Math.round(d * 100) / 100),
      longas_n: lido.longas.length,
      longas_max_ms: r1(Math.max(0, ...lido.longas)),
      longas_ms: lido.longas.map((d) => Math.round(d)),
      longas_por_min: r1((lido.longas.length * 60_000) / Math.max(1, dur)),
      cpu_ms_por_s: r1((delta('TaskDuration') * 1000) / Math.max(1, dur)),
      script_ms_por_s: r1((delta('ScriptDuration') * 1000) / Math.max(1, dur)),
      desenho_da_vida_ms: resumo(lido.mostrar),
      desenho_dos_cones_e_avisos_ms: resumo(lido.avisos),
    },
    tique: lido.tique,
    cones: lido.cones,
    ouvir: lido.ouvir,
  }
}

async function contarNaTela(p: Pagina): Promise<{ desenhados: number; naTela: number; escala: number }> {
  return p.page.evaluate(
    ({ kv, ka }) => {
      const s = Reflect.get(window, '__labSonda')
      const camada = s?.[kv]
      const app = s?.[ka]
      if (camada === undefined || app === undefined) return { desenhados: -1, naTela: -1, escala: 0 }
      const pessoas = camada.container.children[2]?.children ?? []
      let naTela = 0
      for (const sp of pessoas) {
        if (!sp.visible) continue
        const g = sp.getGlobalPosition()
        if (g.x >= 0 && g.y >= 0 && g.x <= app.screen.width && g.y <= app.screen.height) naTela += 1
      }
      return { desenhados: camada.quantas as number, naTela, escala: (app.stage.children[0]?.scale.x ?? 0) as number }
    },
    { kv: p.vida, ka: p.app },
  )
}

async function naTela(p: Pagina, x: number, y: number): Promise<{ x: number; y: number; escala: number; w: number; h: number }> {
  return p.page.evaluate(
    ({ k, x, y }) => {
      const app = Reflect.get(window, '__labSonda')?.[k]
      const mundo = app?.stage.children[0]
      if (app === undefined || mundo === undefined) throw new Error(`sem ${k} na sonda`)
      const g = mundo.toGlobal({ x, y })
      const r = app.canvas.getBoundingClientRect()
      return { x: r.left + g.x, y: r.top + g.y, escala: mundo.scale.x as number, w: app.screen.width as number, h: app.screen.height as number }
    },
    { k: p.app, x, y },
  )
}

async function printDoCanvas(p: Pagina, largura: number): Promise<Buffer> {
  const base64 = await p.page.evaluate(
    ({ k, largura }) => {
      const app = Reflect.get(window, '__labSonda')?.[k]
      if (app === undefined) return ''
      app.render()
      const origem = app.canvas as HTMLCanvasElement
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

// ---------------------------------------------------------------- o fio: o que chega a cada jogadora

interface Envio {
  t: number
  clientId: string
  tipo: string
  bytes: number
  gzip: number
  vida: boolean
  vidaGzip: number
}
interface EsperaDaPorta {
  wallId: string
  aberta: boolean
  t0: number
  chegadas: Map<string, number>
}
function temAPorta(valor: unknown, id: string, aberta: boolean, fundura = 0): boolean {
  if (fundura > 8 || typeof valor !== 'object' || valor === null) return false
  if (Array.isArray(valor)) return valor.some((v: unknown) => temAPorta(v, id, aberta, fundura + 1))
  if (campo(valor, 'id') === id && (campo(campo(valor, 'door'), 'open') === aberta || campo(campo(campo(valor, 'set'), 'door'), 'open') === aberta)) return true
  return Object.values(valor).some((v: unknown) => temAPorta(v, id, aberta, fundura + 1))
}

function criarFio() {
  const envios: Envio[] = []
  const portas: EsperaDaPorta[] = []
  const respostas = new Map<string, (r: { ok: boolean; x: number; y: number; motivo: string }) => void>()
  const anotar = (clientId: string, texto: string): void => {
    const t = Date.now()
    const tipo = /"type":"([^"]+)"/.exec(texto.slice(0, 80))?.[1] ?? '?'
    let lida: unknown
    const ler = (): unknown => (lida ??= JSON.parse(texto))
    let vida = false
    let vidaGzip = 0
    if (texto.includes('"vida":')) {
      const v = campo(ler(), 'vida')
      if (typeof v === 'object' && v !== null) {
        vida = true
        vidaGzip = gzipSync(JSON.stringify(v)).length
      }
    }
    for (const espera of portas) {
      if (espera.chegadas.has(clientId) || t - espera.t0 > ESPERA_DA_PORTA_MS || !texto.includes(espera.wallId)) continue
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
    envios.push({ t, clientId, tipo, bytes: Buffer.byteLength(texto), gzip: gzipSync(texto).length, vida, vidaGzip })
  }
  return { envios, portas, respostas, anotar }
}
type Fio = ReturnType<typeof criarFio>

/** [t, clientId, leva a vida (1/0), tipo]: cada `invoke('net_send')` do mestre, no relógio da página dele. */
type Saida = [number, string, number, string]

/**
 * Por segundo do trecho [de, ate): o último segundo é o pedaço que sobrar (menos de 1 s), nunca somado ao anterior.
 * (O R0.3 arredondava a duração e jogava os 35 a 100 ms finais no último segundo: os "6 e 7 envios" do R1.3 caíam todos
 * no segundo 59, o de 1,03 a 1,10 s.)
 */
function porSegundo(tempos: readonly number[], de: number, ate: number): number[] {
  const segundos = Math.max(1, Math.ceil((ate - de) / 1000))
  const conta = Array.from({ length: segundos }, () => 0)
  for (const t of tempos) if (t >= de && t < ate) conta[Math.floor((t - de) / 1000)] += 1
  return conta
}

/** O menor intervalo entre duas saídas da vida seguidas para a mesma jogadora, e quantos ficaram abaixo de 200 ms. */
function intervalosDaVida(tempos: readonly number[]) {
  const o = [...tempos].sort((a, b) => a - b)
  const gaps = o.slice(1).map((t, i) => t - o[i])
  return { menor_ms: gaps.length === 0 ? 0 : Math.min(...gaps), abaixo_de_200: gaps.filter((g) => g < 200).length, resumo_ms: resumo(gaps) }
}

function enviosDoTrecho(fio: Fio, saidas: readonly Saida[], tiques: readonly number[], clientId: string, de: number, ate: number) {
  const doTrecho = fio.envios.filter((e) => e.clientId === clientId && e.t >= de && e.t < ate)
  const comVida = doTrecho.filter((e) => e.vida)
  const saidasDaVida = saidas.filter(([t, c, v]) => c === clientId && v === 1 && t >= de && t < ate).map(([t]) => t)
  const naSaida = porSegundo(saidasDaVida, de, ate)
  const naChegada = porSegundo(comVida.map((e) => e.t), de, ate)
  // Cada saída da vida e o tique de antes dela: quanto depois do começo do tique ela saiu (a vida só muda no tique).
  const tiquesOrdenados = [...tiques].sort((a, b) => a - b)
  const depoisDoTique = saidasDaVida.map((t) => {
    let ultimo = -Infinity
    for (const x of tiquesOrdenados) {
      if (x > t) break
      ultimo = x
    }
    return t - ultimo
  })
  return {
    vida_na_saida_n: saidasDaVida.length,
    vida_na_saida_por_segundo_max: Math.max(0, ...naSaida),
    segundos_acima_da_meta_na_saida: naSaida.filter((n) => n > META.vidaPorSegundo).length,
    vida_na_saida_por_segundo: naSaida,
    vida_na_chegada_por_segundo_max: Math.max(0, ...naChegada),
    vida_na_chegada_por_segundo: naChegada,
    intervalo_entre_saidas: intervalosDaVida(saidasDaVida),
    saida_depois_do_tique_ms: resumo(depoisDoTique.filter(Number.isFinite)),
    vida_gzip_bytes: resumo(comVida.map((e) => e.gzip)),
    vida_gzip_bytes_por_segundo: Math.round(comVida.reduce((s, e) => s + e.gzip, 0) / Math.max(0.001, (ate - de) / 1000)),
    vida_bruto_bytes: resumo(comVida.map((e) => e.bytes)),
    vida_campo_gzip_bytes: resumo(comVida.map((e) => e.vidaGzip)),
    envios_n: doTrecho.length,
    maior_envio_gzip_bytes: Math.max(0, ...doTrecho.map((e) => e.gzip)),
  }
}

/** A placa de vídeo em uso por um navegador (o WebView2 do app ou o Chromium das jogadoras), pelo CDP. */
async function placaDe(navegador: Browser): Promise<string> {
  try {
    const s = await navegador.newBrowserCDPSession()
    const info = (await s.send('SystemInfo.getInfo')) as { gpu: { devices: Array<{ deviceString: string; active?: boolean }>; auxAttributes?: Record<string, unknown> } }
    const ativa = info.gpu.devices.find((d) => d.active) ?? info.gpu.devices[0]
    const angle = info.gpu.auxAttributes?.glRenderer
    return `${ativa?.deviceString ?? '?'}${typeof angle === 'string' ? ` (${angle})` : ''}`
  } catch (e) {
    return `? (${String(e).slice(0, 80)})`
  }
}

// ---------------------------------------------------------------- o app (mestre)

async function abrirApp(): Promise<{ processo: ChildProcess; navegador: Browser; janela: Page; erros: string[] }> {
  // `--webview2-extra "<args>"`: argumentos a mais para o WebView2 (o que iria no `additionalBrowserArgs` da janela).
  const extra = arg('webview2-extra', '')
  const args = [`--remote-debugging-port=${PORTA_CDP}`, ...(FREIO_DESLIGADO ? [SEM_FREIO] : []), ...(extra === '' ? [] : [extra])].join(' ')
  const processo = spawn(EXE, [], { env: { ...process.env, WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS: args }, stdio: 'ignore' })
  processo.on('error', (e) => diz('o app não abriu:', e.message))
  let navegador: Browser | null = null
  for (let i = 0; i < 120 && navegador === null; i += 1) {
    await esperar(500)
    navegador = await chromium.connectOverCDP(`http://127.0.0.1:${PORTA_CDP}`).catch(() => null)
  }
  if (navegador === null) throw new Error('o WebView2 não abriu a porta de depuração')
  const contexto = navegador.contexts()[0]
  let janela: Page | null = null
  for (let i = 0; i < 60 && janela === null; i += 1) {
    janela = contexto.pages().find((p) => /tauri\.localhost|tauri:\/\//.test(p.url())) ?? null
    if (janela === null) await esperar(500)
  }
  if (janela === null) throw new Error(`sem a janela principal: ${contexto.pages().map((p) => p.url()).join(' | ')}`)
  janela.setDefaultTimeout(30_000)
  const erros: string[] = []
  janela.on('pageerror', (e) => erros.push(`mestre: ${e.message}`))
  diz(`app aberto (pid ${processo.pid}); WebView2 com: ${args}`)
  return { processo, navegador, janela, erros }
}

/** Embrulha o `invoke` do Tauri (o `net_send`) e o `darPasso` da vida: as saídas e os tiques, no relógio do mestre. */
async function instrumentarOMestre(janela: Page): Promise<void> {
  const ok = await janela.evaluate(() => {
    // O `__TAURI_INTERNALS__.invoke` não é gravável; no Windows o IPC do Tauri 2 sai por `fetch` ao `ipc.localhost`
    // (lido a cada chamada), com o corpo em JSON: `{"clientId":"...","msg":{...}}`. Só procura texto.
    const w = window as unknown as Record<string, unknown>
    const saidas: Array<[number, string, number, string]> = []
    w.__saidas = saidas
    const marcas: Array<[string, string]> = []
    w.__marcas = marcas
    const original = window.fetch
    const embrulho: typeof fetch = (entrada, init) => {
      const url = typeof entrada === 'string' ? entrada : entrada instanceof URL ? entrada.href : entrada.url
      const corpo = init?.body
      if (url.includes('ipc.localhost/net_send') && typeof corpo === 'string') {
        const cliente = /"clientId":"([^"]+)"/.exec(corpo)?.[1] ?? '?'
        const i = corpo.indexOf('"msg":')
        const tipo = i < 0 ? '?' : (/"type":"([^"]+)"/.exec(corpo.slice(i, i + 4000))?.[1] ?? '?')
        saidas.push([Date.now(), cliente, corpo.includes('"vida":{') ? 1 : 0, tipo])
        // A resposta ao passo-sonda de cada jogadora diz qual conexão é dela.
        const sonda = /"reqId":"(sonda-[^"]+)"/.exec(corpo)?.[1]
        if (sonda !== undefined) marcas.push([cliente, sonda])
      }
      return original.call(window, entrada, init)
    }
    window.fetch = embrulho
    const tiques: number[] = []
    w.__tiques = tiques
    const loja = (w.__labSonda as { vidaStore: { getState: () => { darPasso: (...a: unknown[]) => unknown }; setState: (s: unknown) => void } }).vidaStore
    const darPasso = loja.getState().darPasso
    loja.setState({
      darPasso: (...a: unknown[]) => {
        tiques.push(Date.now())
        return darPasso(...a)
      },
    })
    return window.fetch === embrulho
  })
  if (!ok) throw new Error('o fetch do IPC não pôde ser embrulhado')
  // Prova de que o IPC passa pelo fetch embrulhado: um `invoke` qualquer de leitura tem de aparecer.
  const viu = await janela.evaluate(async () => {
    const w = window as unknown as Record<string, unknown>
    let visto = false
    const antes = window.fetch
    window.fetch = (e, i) => {
      if (String(typeof e === 'string' ? e : e instanceof URL ? e.href : e.url).includes('ipc.localhost')) visto = true
      return antes.call(window, e, i)
    }
    const internos = w.__TAURI_INTERNALS__ as { invoke: (cmd: string, args?: unknown) => Promise<unknown> }
    await internos.invoke('plugin:app|version').catch(() => undefined)
    window.fetch = antes
    return visto
  })
  if (!viu) throw new Error('o IPC do Tauri não passa pelo fetch nesta janela: a saída do mestre não seria medida')
}

const lerSaidas = (janela: Page): Promise<Saida[]> => janela.evaluate(() => (Reflect.get(window, '__saidas') ?? []) as Array<[number, string, number, string]>)
const lerTiques = (janela: Page): Promise<number[]> => janela.evaluate(() => (Reflect.get(window, '__tiques') ?? []) as number[])

async function abrirAMesa(janela: Page): Promise<{ codigo: string; base: string }> {
  await janela.getByRole('button', { name: /Carregar Mapa existente/ }).click({ timeout: 90_000 })
  await janela.getByRole('button', { name: new RegExp(AVENTURA_DA_ROTINA) }).first().click()
  await janela.waitForSelector('canvas', { timeout: 60_000 })
  await janela.getByRole('tab', { name: 'Grupo' }).click()
  await janela.getByRole('button', { name: 'Abrir mesa online' }).click()
  const pergunta = janela.getByText('Retomar a mesa?')
  if (await pergunta.isVisible({ timeout: 2000 }).catch(() => false)) await janela.getByRole('button', { name: /Mesa nova|nova/ }).first().click()
  const painel = janela.locator('#lb-rail-panel-room')
  let texto = ''
  for (let i = 0; i < 60; i += 1) {
    texto = await painel.innerText()
    if (/\b[A-Z0-9]{6}\b/.test(texto)) break
    await esperar(500)
  }
  const codigo = /\b([A-Z0-9]{6})\b/.exec(texto)?.[1]
  if (codigo === undefined) throw new Error(`sem código da mesa no painel: ${texto.slice(0, 300)}`)
  const porta = /:(77[78]\d)\b/.exec(texto)?.[1] ?? '7777'
  return { codigo, base: `http://${ipDaRede()}:${porta}` }
}

// ---------------------------------------------------------------- as jogadoras e o robô

async function jogadoraEntra(navegador: Browser, base: string, codigo: string, j: JogadoraDaRotina, viewport: { width: number; height: number }, fio: Fio, clientIdDe: () => string | undefined) {
  const contexto = await navegador.newContext({ viewport })
  await contexto.addInitScript(guardarOSocket)
  if (j.medida) await contexto.addInitScript(coletor)
  const page = await contexto.newPage()
  page.setDefaultTimeout(30_000)
  page.on('websocket', (ws) => {
    ws.on('framereceived', ({ payload }) => {
      const id = clientIdDe()
      if (id === undefined) return
      try {
        fio.anotar(id, typeof payload === 'string' ? payload : payload.toString('utf8'))
      } catch {
        // a anotação nunca segura a página
      }
    })
  })
  await page.goto(`${base}/player`)
  await page.getByLabel('Código da mesa online').fill(codigo)
  await page.getByLabel('Seu nome').fill(j.nome)
  await page.getByRole('button', { name: 'Entrar' }).click()
  return page
}

async function mestreAtribui(janela: Page, jogador: string, ficha: string): Promise<void> {
  await janela.getByRole('tab', { name: 'Grupo' }).click()
  const card = janela.locator('#lb-rail-panel-room .lb-field').filter({ hasText: `${jogador} —` })
  await card.getByRole('button', { name: `Atribuir ${ficha}` }).click()
  await card.getByRole('button', { name: `Remover ${ficha}` }).waitFor({ timeout: 20_000 })
}

const VIZINHOS: ReadonlyArray<readonly [number, number]> = [[1, 0], [1, 1], [0, 1], [-1, 1], [-1, 0], [-1, -1], [0, -1], [1, -1]]

async function andarComRobo(j: JogadoraDaRotina, page: Page, inicio: { x: number; y: number }, fio: Fio, indice: number, ativo: () => boolean) {
  const g = GRADE_DA_ROTINA
  const sorte = aleatorio(SEMENTE + indice)
  const rel = { nome: j.nome, enviados: 0, aceitos: 0, recusados: {} as Record<string, number> }
  const sortear = () => ({ col: j.caixa.x0 + Math.floor(sorte() * (j.caixa.x1 - j.caixa.x0 + 1)), lin: j.caixa.y0 + Math.floor(sorte() * (j.caixa.y1 - j.caixa.y0 + 1)) })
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
    const resposta = new Promise<{ ok: boolean; x: number; y: number; motivo: string }>((ok) => {
      fio.respostas.set(reqId, ok)
      setTimeout(() => {
        if (fio.respostas.delete(reqId)) ok({ ok: false, x: 0, y: 0, motivo: 'sem_resposta' })
      }, 3000)
    })
    const msg = { type: 'token.move', reqId, tokenId: j.tokenId, x: para.col * g + g / 2, y: para.lin * g + g / 2 }
    await page.evaluate((m) => (Reflect.get(window, '__wsDaMesa') as WebSocket | undefined)?.send(JSON.stringify(m)), msg).catch(() => undefined)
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

// ---------------------------------------------------------------- a mesa

async function esperarAVida(p: Pagina): Promise<void> {
  const fim = Date.now() + 60_000
  for (;;) {
    const c = await contarNaTela(p)
    if (c.desenhados > 0) return
    if (Date.now() > fim) throw new Error(`${p.nome}: nenhum figurante desenhado em 60 s (camada ${c.desenhados === -1 ? 'ausente' : 'vazia'})`)
    await esperar(500)
  }
}

async function principal(): Promise<void> {
  const { mapas } = discoDaRotina(1)
  const mapaA = mapas.get(CENA_A)
  if (mapaA === undefined) throw new Error('sem a cena A')
  // O id da porta nasce sorteado: o certo é o do mapa que o mestre abriu (lido depois de abrir a mesa).
  let portaId = ''
  const jogadoras = jogadorasDaRotina(1)
  const app = await abrirApp()
  const pid = app.processo.pid ?? 0
  let navegadorDasJogadoras: Browser | null = null
  let robosAtivos = true
  const robos: Array<Promise<unknown>> = []
  try {
    // `--monitor-x X`: a janela vai ao monitor que contém o ponto X (a placa e a taxa de quadros mudam com o monitor).
    const monitorX = arg('monitor-x', '')
    if (monitorX !== '') levarAoMonitor(pid, Number(monitorX))
    naJanela(MODO === 'peso' ? 'max' : 'normal', pid)
    const { janela } = app
    const { codigo, base } = await abrirAMesa(janela)
    diz(`mesa aberta: ${codigo} em ${base}`)
    const temSonda = await janela.evaluate(() => {
      const s = Reflect.get(window, '__labSonda')
      return { vidaStore: s?.vidaStore !== undefined, medidas: s?.medidasDaVida !== undefined, camada: s?.vidaMestre !== undefined, mapStore: s?.mapStore !== undefined }
    })
    if (!temSonda.vidaStore || !temSonda.medidas || !temSonda.mapStore) throw new Error(`a sonda do mestre está incompleta: ${JSON.stringify(temSonda)} (app montado sem VITE_LAB_SONDA=1?)`)
    await janela.evaluate(coletor)
    await instrumentarOMestre(janela)
    const ponto = pontoDaPortaNorte()
    portaId = await janela.evaluate(({ x, y }) => {
      const walls = Reflect.get(window, '__labSonda').mapStore.getState().map.walls as Array<{ id: string; door: unknown; x1: number; y1: number; x2: number; y2: number }>
      return walls.find((w) => w.door !== null && Math.hypot((w.x1 + w.x2) / 2 - x, (w.y1 + w.y2) / 2 - y) < 2)?.id ?? ''
    }, ponto)
    if (portaId === '') throw new Error('a porta norte do pátio não está no mapa do mestre')
    const cdpMestre = await janela.context().newCDPSession(janela)
    await cdpMestre.send('Performance.enable', { timeDomain: 'threadTicks' })
    const mestre: Pagina = { page: janela, papel: 'mestre', nome: 'mestre', cdp: cdpMestre, vida: 'vidaMestre', app: 'appMestre' }

    // ---- as 5 jogadoras entram (Chromium nesta máquina, pela LAN do app) e o mestre dá a ficha de cada uma
    // Os mesmos argumentos do R0.3 (`playwright.desempenho.config.ts`): ANGLE em D3D11 na placa de alto desempenho.
    navegadorDasJogadoras = await chromium.launch({ executablePath: NAVEGADOR, args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu-rasterization', '--force-high-performance-gpu'] })
    const fio = criarFio()
    const medidas: Pagina[] = []
    const paginasDasJogadoras = new Map<string, Page>()
    const idDaJogadora = new Map<string, string>()
    for (const j of jogadoras) {
      const viewport = j.medida ? { width: 1920, height: 1080 } : { width: 1024, height: 640 }
      const page = await jogadoraEntra(navegadorDasJogadoras, base, codigo, j, viewport, fio, () => idDaJogadora.get(j.nome))
      page.on('pageerror', (e) => app.erros.push(`${j.nome}: ${e.message}`))
      for (let i = 0; i < 60 && !(await janela.locator('#lb-rail-panel-room').innerText()).includes(`${j.nome} —`); i += 1) await esperar(500)
      await mestreAtribui(janela, j.nome, j.ficha)
      await page.locator('canvas').first().waitFor({ timeout: 30_000 })
      // Qual conexão é dela: um passo-sonda pelo socket dela (para a casa onde a ficha já está); a resposta do mestre
      // leva o `reqId` de volta à conexão dela, e o `fetch` embrulhado anota as duas coisas juntas.
      const ficha = mapaA.tokens.find((t) => t.id === j.tokenId)
      for (let i = 0; i < 40 && !idDaJogadora.has(j.nome); i += 1) {
        if (i % 10 === 0) await page.evaluate((m) => (Reflect.get(window, '__wsDaMesa') as WebSocket | undefined)?.send(JSON.stringify(m)), { type: 'token.move', reqId: `sonda-${j.nome}-${i}`, tokenId: j.tokenId, x: ficha?.x ?? 0, y: ficha?.y ?? 0 })
        await esperar(300)
        const achada = (await janela.evaluate(() => (Reflect.get(window, '__marcas') ?? []) as Array<[string, string]>)).find(([, r]) => r.startsWith(`sonda-${j.nome}-`))
        if (achada !== undefined) idDaJogadora.set(j.nome, achada[0])
      }
      const id = idDaJogadora.get(j.nome)
      if (id === undefined) throw new Error(`${j.nome}: o passo-sonda não voltou do mestre (conexão não achada)`)
      paginasDasJogadoras.set(j.nome, page)
      if (j.medida) {
        const cdp = await page.context().newCDPSession(page)
        await cdp.send('Performance.enable', { timeDomain: 'threadTicks' })
        medidas.push({ page, papel: 'jogador', nome: j.nome, cdp, vida: 'vidaJogador', app: 'appJogador' })
      }
      diz(`${j.nome} entrou (${id})`)
    }
    // `--sem-gente`: a mesma mesa com as áreas desligadas (a prova de quanto do peso é a multidão).
    const semGente = process.argv.includes('--sem-gente')
    if (semGente) await esperar(5000)
    else {
      await esperarAVida(mestre)
      for (const p of medidas) await esperarAVida(p)
    }
    const genteNoMestre = await janela.evaluate((c) => (Reflect.get(window, '__labSonda').vidaStore.getState().gente.get(c) ?? []).length as number, CENA_A)
    diz(`vida à vista; figurantes no mestre: ${genteNoMestre}`)

    // ---- prints da Ana: zoom normal (o de quem entra) e o zoom de prova
    const ana = medidas[0]
    if (ana === undefined) throw new Error('sem a Ana')
    const prints: Record<string, string> = {}
    if (MODO === 'peso') {
      await esperar(1500)
      writeFileSync(resolve(SAIDA, 'ana-zoom-de-entrada.png'), await printDoCanvas(ana, 1280))
      prints.ana_zoom_de_entrada = 'ana-zoom-de-entrada.png'
      prints.ana_zoom_de_entrada_contagem = JSON.stringify(await contarNaTela(ana))
    }
    for (const p of medidas) await afastarAteOPatioCaber(p)
    // O mestre afasta até a multidão inteira caber na tela (como no R0.3: as 80 à vista, o caso mais pesado).
    // `--zoom-mestre Z`: afasta até a escala Z (a da medida com 80), para comparar a mesma vista sem a multidão.
    const zoomAlvo = Number(arg('zoom-mestre', '0'))
    for (let i = 0; i < 30; i++) {
      const c = await contarNaTela(mestre)
      if (zoomAlvo > 0 ? (await naTela(mestre, 0, 0)).escala <= zoomAlvo : c.naTela >= c.desenhados) break
      const meio = centroDoPatio()
      const m = await naTela(mestre, meio.x, meio.y)
      await janela.mouse.move(Math.min(m.w - 10, Math.max(10, m.x)), Math.min(m.h - 10, Math.max(10, m.y)))
      await janela.mouse.wheel(0, 100)
      await esperar(150)
    }
    const telas: Array<Record<string, unknown>> = []
    for (const p of [mestre, ...medidas]) {
      const c = await contarNaTela(p)
      const res = await p.page.evaluate(() => ({ largura: window.innerWidth, altura: window.innerHeight, dpr: window.devicePixelRatio, visivel: document.visibilityState, ua: navigator.userAgent, monitor: `${screen.width}x${screen.height}`, x: window.screenX }))
      telas.push({ nome: p.nome, resolucao: `${res.largura}x${res.altura}`, dpr: res.dpr, zoom: Math.round(c.escala * 1000) / 1000, casa_px: r1(GRADE_DA_ROTINA * c.escala * res.dpr), figurantes_desenhados: c.desenhados, figurantes_na_tela: c.naTela, visivel: res.visivel, navegador: res.ua, monitor: res.monitor, x_da_janela: res.x })
    }
    diz(`telas: ${JSON.stringify(telas)}`)
    if (MODO === 'peso') {
      writeFileSync(resolve(SAIDA, 'ana-zoom-de-prova.png'), await printDoCanvas(ana, 1280))
      prints.ana_zoom_de_prova = 'ana-zoom-de-prova.png'
    }

    // ---- os robôs andam até o fim
    for (const [i, j] of jogadoras.entries()) {
      const ficha = mapaA.tokens.find((t) => t.id === j.tokenId)
      const page = paginasDasJogadoras.get(j.nome)
      if (ficha === undefined || page === undefined) throw new Error(`${j.nome}: sem ficha ou página`)
      robos.push(andarComRobo(j, page, ficha, fio, i, () => robosAtivos))
    }
    await esperar(5000)
    diz('robôs andando')
    // `--perfil`: 10 s de perfil de CPU do mestre ANTES das janelas (fora da medida), gravado na pasta de saída.
    if (process.argv.includes('--perfil')) {
      await cdpMestre.send('Profiler.enable')
      await cdpMestre.send('Profiler.setSamplingInterval', { interval: 250 })
      await cdpMestre.send('Profiler.start')
      await esperar(10_000)
      const { profile } = await cdpMestre.send('Profiler.stop')
      writeFileSync(resolve(SAIDA, `mestre-${MODO}.cpuprofile`), JSON.stringify(profile))
      await cdpMestre.send('Profiler.disable')
      diz('perfil do mestre gravado')
    }

    let portaAberta = false
    const alternarPorta = async (): Promise<EsperaDaPorta> => {
      const espera: EsperaDaPorta = { wallId: portaId, aberta: !portaAberta, t0: Date.now(), chegadas: new Map() }
      fio.portas.push(espera)
      const ficou = await janela.evaluate((id) => {
        const loja = Reflect.get(window, '__labSonda').mapStore.getState()
        const parede = loja.map.walls.find((w: { id: string }) => w.id === id)
        if (parede === undefined || parede.door === null) return null
        loja.setWallDoor(id, { ...parede.door, open: !parede.door.open })
        return !parede.door.open as boolean
      }, portaId)
      if (ficou === null) throw new Error(`a porta ${portaId} não está no mapa do mestre`)
      portaAberta = ficou
      return espera
    }
    const latencias = (es: readonly EsperaDaPorta[]) => es.flatMap((e) => [...e.chegadas.values()])
    const perdidas = (es: readonly EsperaDaPorta[]) => es.reduce((s, e) => s + (jogadoras.length - e.chegadas.size), 0)
    const resultado: Record<string, unknown> = {
      gerado_em: new Date().toISOString(),
      modo: MODO,
      exe: EXE,
      freio_desligado: FREIO_DESLIGADO,
      webview2_args: [FREIO_DESLIGADO ? SEM_FREIO : '', arg('webview2-extra', '')].filter((x) => x !== '').join(' ') || '(só a porta de depuração)',
      navegador_das_jogadoras: `${NAVEGADOR} (${navegadorDasJogadoras.version()})`,
      placa_do_mestre: await placaDe(app.navegador),
      placa_das_jogadoras: await placaDe(navegadorDasJogadoras),
      webview2: app.navegador.version(),
      nota: 'o mestre é o app de prova (WebView2 do Tauri); as 5 jogadoras são páginas do Chromium nesta mesma máquina, pela LAN do app',
      figurantes_no_mestre: genteNoMestre,
      telas,
      prints,
      ids: Object.fromEntries(idDaJogadora),
    }

    if (MODO === 'peso') {
      naJanela('topo', pid)
      naJanela('frente', pid)
      const paginas = [mestre, ...medidas]
      const janelas: unknown[] = []
      for (let n = 1; n <= JANELAS; n++) {
        const comPico = n === 2
        const inicio = await Promise.all(paginas.map(marcar))
        const t0 = Date.now()
        const portas: EsperaDaPorta[] = []
        const segundosDaPorta = Array.from({ length: PORTAS_POR_JANELA }, (_, k) => Math.floor(((k + 0.5) * JANELA_S) / PORTAS_POR_JANELA))
        const contagens = new Map<string, number[]>(paginas.map((p) => [p.nome, []]))
        let pico: unknown = null
        let picoInicio: Marca[] = []
        let tiro: unknown = null
        for (let s = 0; s < JANELA_S; s++) {
          if (comPico && s === 0) {
            picoInicio = await Promise.all(paginas.map(marcar))
            tiro = await janela.evaluate(({ c, o, a }) => Reflect.get(window, '__labSonda').vidaStore.getState().tiro(o, { sceneId: c, alcance: a }), { c: CENA_A, o: centroDoPatio(), a: ALCANCE_QUE_TODOS_OUVEM })
            diz(`tiro no pátio: ${JSON.stringify(tiro)}`)
          }
          if (comPico && s === PICO_S) {
            const picoFim = await Promise.all(paginas.map(marcar))
            const trechos = await Promise.all(paginas.map((p, i) => trecho(p, picoInicio[i], picoFim[i])))
            const [saidas, tiques] = await Promise.all([lerSaidas(janela), lerTiques(janela)])
            pico = {
              segundos: PICO_S,
              tiro,
              tique_ms: resumo(trechos[0].tique),
              ouvir_ms: resumo(trechos[0].ouvir),
              telas: trechos.map((x) => x.tela),
              envios: jogadoras.map((j) => ({ jogadora: j.nome, ...enviosDoTrecho(fio, saidas, tiques, idDaJogadora.get(j.nome) ?? '', picoInicio[0].node, picoFim[0].node) })),
            }
          }
          if (segundosDaPorta.includes(s)) portas.push(await alternarPorta())
          for (const p of paginas) contagens.get(p.nome)?.push((await contarNaTela(p)).naTela)
          await esperar(t0 + (s + 1) * 1000 - Date.now())
        }
        const fim = await Promise.all(paginas.map(marcar))
        const trechos = await Promise.all(paginas.map((p, i) => trecho(p, inicio[i], fim[i])))
        const [saidas, tiques] = await Promise.all([lerSaidas(janela), lerTiques(janela)])
        const printsDaJanela: Record<string, string> = {}
        for (const p of [mestre, ana]) {
          const nome = `janela-${n}-${p.nome.toLowerCase()}.png`
          writeFileSync(resolve(SAIDA, nome), await printDoCanvas(p, 800))
          printsDaJanela[p.nome] = nome
        }
        await esperar(ESPERA_DA_PORTA_MS - (Date.now() - (portas[portas.length - 1]?.t0 ?? 0)))
        const tiquesDaJanela = tiques.filter((t) => t >= inicio[0].node && t < fim[0].node)
        janelas.push({
          janela: n,
          com_pico: comPico,
          duracao_ms: fim[0].node - inicio[0].node,
          telas: trechos.map((x) => ({ ...x.tela, figurantes_na_tela: resumo(contagens.get(x.tela.nome) ?? []) })),
          tique_ms: resumo(trechos[0].tique),
          cones_ms: resumo(trechos[0].cones),
          intervalo_entre_tiques_ms: resumo(tiquesDaJanela.slice(1).map((t, i) => t - tiquesDaJanela[i])),
          envios: jogadoras.map((j) => ({ jogadora: j.nome, ...enviosDoTrecho(fio, saidas, tiques, idDaJogadora.get(j.nome) ?? '', inicio[0].node, fim[0].node) })),
          porta: { alternada: portas.length, latencia_ms: resumo(latencias(portas)), perdidas: perdidas(portas) },
          pico,
          prints: printsDaJanela,
        })
        diz(`janela ${n}: ${JSON.stringify(trechos.map((x) => [x.tela.nome, x.tela.quadro_p95_ms, x.tela.trabalho_do_quadro_ms.p95, x.tela.longas_max_ms]))} tique p95 ${resumo(trechos[0].tique).p95}`)
      }
      // O perfil do FIM (10 s depois das janelas, fora da medida): o mestre fica mais pesado com o tempo de mesa,
      // e este perfil, comparado ao do começo (`--perfil`), diz o que cresceu.
      await cdpMestre.send('Profiler.enable')
      await cdpMestre.send('Profiler.setSamplingInterval', { interval: 250 })
      await cdpMestre.send('Profiler.start')
      await esperar(10_000)
      writeFileSync(resolve(SAIDA, 'mestre-peso-fim.cpuprofile'), JSON.stringify((await cdpMestre.send('Profiler.stop')).profile))
      await cdpMestre.send('Profiler.disable')
      naJanela('solto', pid)
      resultado.janelas = janelas
      // O print no zoom NORMAL de jogo (casa de ~64 px, a escala 1 do mapa), depois das janelas: fora da medida.
      const meio = centroDoPatio()
      for (let i = 0; i < 40; i++) {
        const c = await naTela(ana, meio.x, meio.y)
        if (GRADE_DA_ROTINA * c.escala >= 60) break
        await ana.page.mouse.move(Math.min(c.w - 10, Math.max(10, c.x)), Math.min(c.h - 10, Math.max(10, c.y)))
        await ana.page.mouse.wheel(0, -100)
        await ana.page.waitForTimeout(120)
      }
      await esperar(800)
      writeFileSync(resolve(SAIDA, 'ana-zoom-de-jogo.png'), await printDoCanvas(ana, 1280))
      prints.ana_zoom_de_jogo = 'ana-zoom-de-jogo.png'
      prints.ana_zoom_de_jogo_contagem = JSON.stringify(await contarNaTela(ana))
      // As saídas e os tiques crus de toda a medida, para achar quem manda fora do tique.
      resultado.saidas_cruas = (await lerSaidas(janela)).filter(([, , v]) => v === 1)
      resultado.tiques_crus = await lerTiques(janela)
    } else {
      // ---- o mestre fora de foco: 60 s na frente, 6 min minimizado, 30 s de volta, 6 min atrás de outra janela
      const fases: Array<{ nome: string; de: number; ate: number; visibilidade: string[]; portas: EsperaDaPorta[] }> = []
      const fase = async (nome: string, segundos: number, antes: () => void, depois: () => void): Promise<void> => {
        antes()
        const f = { nome, de: Date.now(), ate: 0, visibilidade: [] as string[], portas: [] as EsperaDaPorta[] }
        for (let s = 0; s < segundos; s++) {
          if (s % 20 === 10) f.portas.push(await alternarPorta())
          if (s % 10 === 0) f.visibilidade.push(await janela.evaluate(() => `${document.visibilityState}${document.hasFocus() ? '+foco' : ''}`))
          await esperar(f.de + (s + 1) * 1000 - Date.now())
        }
        f.ate = Date.now()
        depois()
        fases.push(f)
        diz(`fase ${nome}: ${f.visibilidade.join(' ')}`)
      }
      await fase('na frente', 60, () => naJanela('frente', pid), () => undefined)
      await fase('minimizada', FORA_S, () => naJanela('min', pid), () => naJanela('normal', pid))
      await fase('de volta', 30, () => naJanela('frente', pid), () => undefined)
      let capa: ChildProcess | null = null
      await fase('atrás de outra janela', FORA_S, () => {
        capa = cobrirAJanela(pid, FORA_S + 5)
      }, () => {
        capa?.kill()
      })
      await esperar(ESPERA_DA_PORTA_MS)
      const tiques = await lerTiques(janela)
      resultado.fases = fases.map((f) => {
        const t = tiques.filter((x) => x >= f.de && x < f.ate)
        const intervalos = t.slice(1).map((x, i) => x - t[i])
        return {
          fase: f.nome,
          duracao_s: Math.round((f.ate - f.de) / 1000),
          visibilidade: f.visibilidade,
          tiques: t.length,
          intervalo_ms: resumo(intervalos),
          ate_250_ms: intervalos.length === 0 ? 0 : r1((100 * intervalos.filter((x) => x <= META.intervaloMs).length) / intervalos.length),
          porta_ms: resumo(latencias(f.portas)),
          porta_perdida: perdidas(f.portas),
        }
      })
      resultado.tiques_crus = tiques
      resultado.fases_cruas = fases.map((f) => ({ nome: f.nome, de: f.de, ate: f.ate }))
    }
    robosAtivos = false
    resultado.robos = await Promise.all(robos)
    resultado.erros = app.erros.slice(0, 40)
    const arquivo = resolve(SAIDA, `medida-${MODO}${FREIO_DESLIGADO ? '-sem-freio' : ''}.json`)
    writeFileSync(arquivo, `${JSON.stringify(resultado, null, 1)}\n`)
    diz(`gravado ${arquivo}`)
  } finally {
    robosAtivos = false
    await Promise.allSettled(robos)
    try {
      naJanela('solto', pid)
    } catch {
      // a janela já fechou
    }
    await navegadorDasJogadoras?.close().catch(() => undefined)
    await app.navegador.close().catch(() => undefined)
    app.processo.kill()
  }
}

principal().catch((e: unknown) => {
  console.error(e)
  process.exitCode = 1
})
