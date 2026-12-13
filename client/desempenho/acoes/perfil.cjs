'use strict'
/**
 * O perfil de CPU de uma rodada (`--perfil`): as 15 funções de maior tempo próprio, com arquivo e linha do código-fonte
 * pelo `.map` do build. Roda numa rodada à parte: o perfil pesa e não entra nos números. O `.cpuprofile` inteiro (abre no
 * DevTools) fica no %TEMP%.
 */
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { RAIZ, TEMP, r1 } = require('./comum.cjs')

const FUNCOES = 15

/** Traduz url:linha:coluna do pacote para arquivo:linha de `src/`. Sem `.map`, devolve a posição no pacote. */
async function criarTradutor(dist) {
  const { TraceMap, originalPositionFor } = await import(pathToFileURL(path.join(RAIZ, 'node_modules', '@jridgewell', 'trace-mapping', 'dist', 'trace-mapping.mjs')).href)
  const mapas = new Map()
  return (url, linha, coluna) => {
    if (!/^https?:/.test(url)) return '(nativo)'
    const arquivo = path.join(dist, 'assets', path.basename(new URL(url).pathname))
    if (!mapas.has(arquivo)) mapas.set(arquivo, fs.existsSync(`${arquivo}.map`) ? new TraceMap(fs.readFileSync(`${arquivo}.map`, 'utf8')) : null)
    const mapa = mapas.get(arquivo)
    const fonte = mapa === null ? null : originalPositionFor(mapa, { line: linha + 1, column: coluna })
    if (fonte === null || fonte.source === null) return `${path.basename(arquivo)}:${linha + 1}:${coluna}`
    return `${fonte.source.replace(/^.*?\/(src|node_modules)\//, '$1/')}:${fonte.line}`
  }
}

async function comecarPerfil(cdp) {
  await cdp.send('Profiler.enable')
  await cdp.send('Profiler.setSamplingInterval', { interval: 500 })
  await cdp.send('Profiler.start')
}

/** Para o perfil, guarda o arquivo inteiro e devolve as funções mais caras. */
async function terminarPerfil(cdp, dist, nome) {
  const { profile } = await cdp.send('Profiler.stop')
  const pasta = path.join(TEMP, 'perfis')
  fs.mkdirSync(pasta, { recursive: true })
  const arquivo = path.join(pasta, `${nome}.cpuprofile`)
  fs.writeFileSync(arquivo, JSON.stringify(profile))

  const proprio = new Map()
  profile.samples.forEach((id, i) => proprio.set(id, (proprio.get(id) ?? 0) + (profile.timeDeltas[i] ?? 0) / 1000))
  const funcoes = new Map()
  let total = 0
  for (const no of profile.nodes) {
    const ms = proprio.get(no.id) ?? 0
    const { functionName, url, lineNumber, columnNumber } = no.callFrame
    if (ms === 0 || functionName === '(idle)') continue
    total += ms
    const chave = `${functionName}|${url}|${lineNumber}|${columnNumber}`
    const f = funcoes.get(chave) ?? { funcao: functionName || '(anônima)', url, linha: lineNumber, coluna: columnNumber, ms: 0 }
    f.ms += ms
    funcoes.set(chave, f)
  }
  const traduzir = await criarTradutor(dist)
  const maiores = [...funcoes.values()].sort((a, b) => b.ms - a.ms).slice(0, FUNCOES)
  return {
    arquivo,
    ocupado_ms: r1(total),
    funcoes: maiores.map((f) => ({ funcao: f.funcao, onde: traduzir(f.url, f.linha, f.coluna), proprio_ms: r1(f.ms), pct: r1((100 * f.ms) / Math.max(1, total)) })),
  }
}

module.exports = { comecarPerfil, terminarPerfil }
