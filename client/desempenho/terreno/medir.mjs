// O PESO DO TERRENO (caverna, relevo e vulcão) sem navegador:
//   node desempenho/terreno/medir.mjs <lado do mapa> jogadora [caverna] [niveis] [relevo] [vulcao]
//   node desempenho/terreno/medir.mjs <lado do mapa> [vazio] [caverna] [relevo] [editar] [vulcao] [--json arquivo] [--perfil]
// Sem partes, mede todas. `vazio` = mapa sem Chão, em que a rocha nasce no mapa todo.
import { tmpdir, setPriority, constants } from 'node:os'
import { join } from 'node:path'
import { readFileSync, rmSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { serialize, setFlagsFromString } from 'node:v8'
import { runInNewContext } from 'node:vm'
import { Session } from 'node:inspector'
import { SourceMap } from 'node:module'
import { JSDOM } from 'jsdom'
import { empacotar } from './empacotar.mjs'

setPriority(constants.priority.PRIORITY_BELOW_NORMAL)
const pedidos = process.argv.slice(2)
const perfil = pedidos.includes('--perfil') && pedidos.splice(pedidos.indexOf('--perfil'), 1).length > 0
const json = pedidos.includes('--json') ? pedidos.splice(pedidos.indexOf('--json'), 2)[1] : null
const lado = Number(pedidos.shift() ?? 200)

const { window } = new JSDOM('<!doctype html><body></body>', { url: 'http://localhost/', pretendToBeVisual: false })
for (const nome of Object.getOwnPropertyNames(window)) if (!(nome in globalThis)) Object.defineProperty(globalThis, nome, { value: window[nome], configurable: true, writable: true })
globalThis.window = globalThis
Object.defineProperty(globalThis, 'navigator', { value: window.navigator, configurable: true })
for (const nome of ['Event', 'EventTarget', 'KeyboardEvent', 'MouseEvent', 'WheelEvent', 'addEventListener', 'removeEventListener', 'dispatchEvent']) Object.defineProperty(globalThis, nome, { value: typeof window[nome] === 'function' && /^[a-z]/.test(nome) ? window[nome].bind(window) : window[nome], configurable: true, writable: true })
// O papel 2D que não pinta: quem mede letra recebe um tamanho, e quem lê pixel, transparente.
const papel = (canvas) => new Proxy({ canvas }, {
  get: (o, k) => k in o ? o[k] : k === 'measureText' ? (t) => ({ width: t.length * 8, actualBoundingBoxAscent: 10, actualBoundingBoxDescent: 3, actualBoundingBoxLeft: 0, actualBoundingBoxRight: t.length * 8, fontBoundingBoxAscent: 11, fontBoundingBoxDescent: 4 })
    : k === 'getImageData' || k === 'createImageData' ? (_x, _y, w = 1, h = 1) => ({ width: w, height: h, data: new Uint8ClampedArray(w * h * 4) })
      : /^create/.test(String(k)) ? () => ({ addColorStop() {}, setTransform() {} }) : () => undefined,
  set: (o, k, v) => ((o[k] = v), true),
})
const papeis = new WeakMap()
window.HTMLCanvasElement.prototype.getContext = function (tipo) {
  if (tipo !== '2d') return null
  if (!papeis.has(this)) papeis.set(this, papel(this))
  return papeis.get(this)
}
globalThis.Worker = class {} // o de verdade entra com o roteiro; os módulos só perguntam se existe
globalThis.CanvasRenderingContext2D ??= class {}
globalThis.ImageData ??= class { constructor(data, width, height) { Object.assign(this, { data, width, height: height ?? data.length / 4 / width }) } }
globalThis.ResizeObserver = class { observe() {} unobserve() {} disconnect() {} }
globalThis.matchMedia = () => ({ matches: false, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} })
setFlagsFromString('--expose_gc')
const limpar = runInNewContext('gc')
globalThis.__medir = { tamanho: (v) => serialize(v).length, rss: () => {
    limpar()
    return Math.round((process.memoryUsage().arrayBuffers + process.memoryUsage().heapUsed) / 1048576)
  }, aoMudarDeFase: perfil ? trocarDeFase : () => undefined }
process.on('unhandledRejection', (e) => console.error('rejeitado:', String(e?.stack ?? e).slice(0, 400)))

// ---------------------------------------------------------------- `--perfil`: as funções mais caras de cada fase
const sessao = new Session()
const perfis = new Map()
let aberta = null
function trocarDeFase(nome) {
  if (aberta === null) {
    sessao.connect()
    sessao.post('Profiler.enable')
    sessao.post('Profiler.setSamplingInterval', { interval: 400 })
  } else {
    const era = aberta
    sessao.post('Profiler.stop', (_e, { profile }) => perfis.set(era, profile))
  }
  aberta = nome
  sessao.post('Profiler.start')
}
function maisCaras({ nodes, samples, timeDeltas }, quantas, mapa) {
  const porId = new Map(nodes.map((n) => [n.id, n]))
  const pai = new Map(nodes.flatMap((n) => (n.children ?? []).map((c) => [c, n.id])))
  const proprio = new Map()
  samples.forEach((id, i) => proprio.set(id, (proprio.get(id) ?? 0) + timeDeltas[i] / 1000))
  const [so, com] = [new Map(), new Map()]
  const nome = ({ functionName, url, lineNumber, columnNumber }) => {
    if (!url.includes('terreno-')) return `${functionName} (nativo)`
    const o = mapa.findEntry(lineNumber, columnNumber)
    return `${functionName.replace(/\d+$/, '') || '(anônima)'} ${(o.originalSource ?? '?').replace(/^.*?\/(src|node_modules)\//, '')}:${(o.originalLine ?? 0) + 1}`
  }
  for (const [id, ms] of proprio) {
    const vistos = new Set()
    for (let q = id; q !== undefined; q = pai.get(q)) {
      const n = nome(porId.get(q).callFrame)
      if (q === id) so.set(n, (so.get(n) ?? 0) + ms)
      if (!vistos.has(n)) com.set(n, (com.get(n) ?? 0) + ms)
      vistos.add(n)
    }
  }
  const fora = /\((idle|root|program|garbage collector)\)|\(nativo\)|pixi\.js|react-dom|editor\.tsx|medir/
  const topo = (m, f) => [...m].filter(([n]) => f(n)).sort((a, b) => b[1] - a[1]).slice(0, quantas).map(([n, ms]) => `${ms.toFixed(0).padStart(6)} ms  ${n}`)
  return { so: topo(so, (n) => !/\((idle|root|program)\)/.test(n)), com: topo(com, (n) => !fora.test(n)) }
}

const pacote = join(tmpdir(), `terreno-${process.pid}.mjs`)
const daJogadora = pedidos.includes('jogadora')
await empacotar(daJogadora ? 'jogadora.ts' : 'editor.tsx', pacote)
const roteiro = await import(pathToFileURL(pacote).href)
const r = daJogadora ? await roteiro.medirJogadora(lado, new Set(pedidos), globalThis.__medir) : await roteiro.medirEditor(lado, new Set(pedidos))
const p95 = (v) => [...v].sort((a, b) => a - b)[Math.max(0, Math.ceil(v.length * 0.95) - 1)] ?? 0
const linhas = r.fases.filter((f) => f.nome !== 'fora').map((f) => ({ fase: f.nome, 'p95 do quadro': +p95(f.quadros).toFixed(1), 'maior tarefa': +Math.max(0, ...f.tarefas).toFixed(0), 'soma ms': +f.tarefas.reduce((a, b) => a + b, 0).toFixed(0), 'MB aos workers': +(f.bytes / 1048576).toFixed(1), envios: f.envios }))
console.log(`mapa de ${lado} x ${lado}, ${pedidos.join(' ') || 'tudo'}; em worker: ${JSON.stringify(r.naMao)}; memória (MB): ${r.memoria.join(', ')}`)
console.table(linhas)
if (json !== null) writeFileSync(json, JSON.stringify({ lado, pedidos, linhas, memoria: r.memoria, naMao: r.naMao }, null, 1))
if (perfil) {
  trocarDeFase('fim')
  await new Promise((r) => setTimeout(r, 200))
  const texto = readFileSync(pacote, 'utf8')
  const mapa = new SourceMap(JSON.parse(Buffer.from(texto.slice(texto.lastIndexOf('base64,') + 7).trim(), 'base64').toString('utf8')))
  for (const f of linhas) {
    if (f['maior tarefa'] < 25 || !perfis.has(f.fase)) continue
    const { so, com } = maisCaras(perfis.get(f.fase), 16, mapa)
    console.log(`\n== ${f.fase} (maior tarefa ${f['maior tarefa']} ms)\n-- só ela\n${so.slice(0, 9).join('\n')}\n-- com o que ela chama\n${com.join('\n')}`)
  }
}
rmSync(pacote, { force: true })
process.exit(0)
