'use strict'
/**
 * O que os roteiros de medição por ação dividem: pastas, argumentos, contas, os dois lados (antes e depois),
 * a conferência da máquina e o JSON de saída. Quem chama: `preparar.cjs`, `recorte-puro.cjs` e `medir-acoes.cjs`.
 *
 * Nada do mapa do dono sai daqui: o JSON leva número de paredes, contagens e tempos, nunca nome nem texto.
 */
const { execFileSync } = require('node:child_process')
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..')
const CLIENT = path.join(RAIZ, 'client')
const TEMP = path.join(os.tmpdir(), 'labirinto-desempenho')
const PASTA_DOS_MAPAS = path.join(TEMP, 'mapas')
const PASTA_DOS_LADOS = path.join(TEMP, 'lados')
const SAIDA = path.join(RAIZ, 'docs', 'desempenho', '0.6.39')

/** O código de antes da 0.6.39 (em client/src, igual ao da 0.6.38). */
const REF_ANTES = '4f087afb4'
const LADOS = ['antes', 'depois']
const PAREDES = [1321, 442, 240, 152, 124]
/** Acima disto a máquina está trabalhando noutra coisa e a medida não vale. */
const CPU_CALMA_PCT = 20
const ESPERA_DA_CALMA_MS = 120_000
const DISCO_MINIMO_GB = 8

// ---------------------------------------------------------------- argumentos

/**
 * `--nome valor` e `--ligado`. `padrao` diz o tipo: lista (separada por vírgula), número, texto ou booleano.
 * Argumento que não está em `padrao` para o roteiro: erro de digitação não vira medida errada.
 */
function lerArgs(argv, padrao, arquivo) {
  const args = { ...padrao }
  for (let i = 0; i < argv.length; i++) {
    const bruto = argv[i]
    if (bruto === '--help' || bruto === '-h') {
      console.log(fs.readFileSync(arquivo, 'utf8').split('*/')[0])
      process.exit(0)
    }
    const nome = bruto.replace(/^--/, '')
    if (!bruto.startsWith('--') || !(nome in padrao)) throw new Error(`argumento desconhecido: ${bruto} (veja --help)`)
    if (typeof padrao[nome] === 'boolean') {
      args[nome] = true
      continue
    }
    const valor = argv[++i]
    if (valor === undefined) throw new Error(`falta o valor de ${bruto}`)
    if (Array.isArray(padrao[nome])) args[nome] = valor.split(',').filter((v) => v !== '')
    else if (typeof padrao[nome] === 'number') {
      args[nome] = Number(valor)
      if (!Number.isFinite(args[nome])) throw new Error(`${bruto} pede um número, veio "${valor}"`)
    } else args[nome] = valor
  }
  return args
}

// ---------------------------------------------------------------- contas

const r1 = (n) => Math.round(n * 10) / 10

/** Percentil pela posição (o menor valor com pelo menos p% das amostras abaixo ou igual). Com 5 amostras, o p95 é o máximo. */
function pct(valores, p) {
  if (valores.length === 0) return null
  const ordem = [...valores].sort((a, b) => a - b)
  return ordem[Math.min(ordem.length - 1, Math.max(0, Math.ceil(p * ordem.length) - 1))]
}

function mediana(valores) {
  if (valores.length === 0) return null
  const ordem = [...valores].sort((a, b) => a - b)
  const meio = ordem.length >> 1
  return ordem.length % 2 === 1 ? ordem[meio] : (ordem[meio - 1] + ordem[meio]) / 2
}

/** Mediana, p95, extremos e quantas amostras. Amostra que não existe (`null`) não conta como zero. */
function resumo(valores) {
  const bons = valores.filter((v) => typeof v === 'number' && Number.isFinite(v))
  if (bons.length === 0) return { n: 0, mediana: null, p95: null, min: null, max: null }
  return { n: bons.length, mediana: r1(mediana(bons)), p95: r1(pct(bons, 0.95)), min: r1(Math.min(...bons)), max: r1(Math.max(...bons)) }
}

/**
 * Antes x depois de uma medida em ms (menor é melhor). `pares` são as medianas de cada rodada, na ordem: a rodada i do
 * antes e a do depois correram uma atrás da outra, então a comparação par a par não leva a culpa da máquina esquentar.
 */
function comparar(antes, depois, pares) {
  if (antes.mediana === null || depois.mediana === null) return null
  const melhores = pares.filter(([a, d]) => d < a).length
  return {
    mediana_ganho_pct: antes.mediana === 0 ? null : r1((1 - depois.mediana / antes.mediana) * 100),
    p95_ganho_pct: antes.p95 === 0 ? null : r1((1 - depois.p95 / antes.p95) * 100),
    pares_em_que_o_depois_foi_mais_rapido: `${melhores} de ${pares.length}`,
  }
}

// ---------------------------------------------------------------- git e lados

function git(...args) {
  return execFileSync('git', ['-C', RAIZ, ...args], { encoding: 'utf8', maxBuffer: 512 * 1024 * 1024 })
}

/** A marca do que está na árvore agora: o commit e o resumo do que falta commitar em client/src (nome de arquivo novo conta). */
function marcaDaArvore() {
  const diff = git('diff', 'HEAD', '--', 'client/src')
  const novos = git('ls-files', '--others', '--exclude-standard', '--', 'client/src').split('\n').filter(Boolean)
  const resumoDoDiff = crypto.createHash('sha256').update(diff)
  for (const novo of novos) resumoDoDiff.update(novo).update(fs.readFileSync(path.join(RAIZ, novo)))
  const suja = diff !== '' || novos.length > 0
  return { ref: 'arvore', commit: git('rev-parse', 'HEAD').trim(), suja, diff_sha256: suja ? resumoDoDiff.digest('hex') : null }
}

function marcaDoRef(ref) {
  if (ref === 'arvore') return marcaDaArvore()
  return { ref, commit: git('rev-parse', `${ref}^{commit}`).trim(), suja: false, diff_sha256: null }
}

const arquivoDoLado = (lado) => path.join(PASTA_DOS_LADOS, `${lado}.json`)

/** O que o `preparar.cjs` deixou pronto para o lado; para o roteiro se a árvore já mudou desde o build. */
function ladoPronto(lado) {
  const arquivo = arquivoDoLado(lado)
  if (!fs.existsSync(arquivo)) throw new Error(`o lado "${lado}" não foi preparado: node client/desempenho/acoes/preparar.cjs --builds --lados ${lado}`)
  const info = JSON.parse(fs.readFileSync(arquivo, 'utf8'))
  if (info.marca.ref === 'arvore') {
    const agora = marcaDaArvore()
    if (agora.commit !== info.marca.commit || agora.diff_sha256 !== info.marca.diff_sha256) {
      throw new Error(`a árvore mudou desde o build do lado "${lado}": node client/desempenho/acoes/preparar.cjs --builds --lados ${lado}`)
    }
  }
  return info
}

// ---------------------------------------------------------------- mapas

const pastaDoMapa = (paredes) => path.join(PASTA_DOS_MAPAS, `p${paredes}`)

/** O mapa da cópia de trabalho, com o nome trocado por um neutro. O arquivo não muda. */
function lerMapa(paredes) {
  const arquivo = path.join(pastaDoMapa(paredes), 'map.json')
  if (!fs.existsSync(arquivo)) throw new Error(`falta a cópia do mapa de ${paredes} paredes: node client/desempenho/acoes/preparar.cjs --mapas`)
  const texto = fs.readFileSync(arquivo, 'utf8')
  const map = JSON.parse(texto)
  if (map.walls.length !== Number(paredes)) throw new Error(`a cópia p${paredes} tem ${map.walls.length} paredes`)
  return { map: { ...map, name: `mapa-${paredes}` }, sha256: crypto.createHash('sha256').update(texto).digest('hex') }
}

/** Só contagens: é o que identifica o mapa no JSON. */
function formaDoMapa(map) {
  const n = (lista) => (Array.isArray(lista) ? lista.length : 0)
  return {
    paredes: n(map.walls), casas: `${map.width}x${map.height}`, grade_px: map.grid, salas: n(map.regions), objetos: n(map.props), fichas: n(map.tokens), chaos: n(map.floor),
    desenhos: n(map.drawings), texturas: n(map.texturas), carimbos: n(map.carimbos), luzes: n(map.lights), zonas_ocultas: n(map.concealZones), visao_casas: map.visionCells ?? null,
  }
}

// ---------------------------------------------------------------- máquina

const dormir = (ms) => new Promise((resolver) => setTimeout(resolver, ms))

/** Quanto da CPU está ocupada (todos os núcleos) durante `ms`. */
async function cpuOcupadaPct(ms = 3000) {
  const foto = () => os.cpus().reduce((s, c) => ({ ocioso: s.ocioso + c.times.idle, total: s.total + Object.values(c.times).reduce((a, b) => a + b, 0) }), { ocioso: 0, total: 0 })
  const a = foto()
  await dormir(ms)
  const b = foto()
  return r1(100 * (1 - (b.ocioso - a.ocioso) / Math.max(1, b.total - a.total)))
}

/**
 * Para a medida se a máquina está ocupada (`--mesmo-assim` mede e deixa escrito no JSON). O comando que soltou a trava ainda
 * está terminando, e o gancho do commit roda alguns segundos: antes de desistir, espera a CPU acalmar.
 */
async function exigirMaquinaCalma(mesmoAssim) {
  const fim = Date.now() + ESPERA_DA_CALMA_MS
  let pctOcupada = await cpuOcupadaPct()
  while (pctOcupada > CPU_CALMA_PCT && !mesmoAssim && Date.now() < fim) pctOcupada = await cpuOcupadaPct()
  if (pctOcupada > CPU_CALMA_PCT && !mesmoAssim) {
    throw new Error(`a máquina está com ${pctOcupada}% da CPU ocupada (limite ${CPU_CALMA_PCT}%): espere a suíte acabar ou passe --mesmo-assim`)
  }
  return pctOcupada
}

function discoLivreGB(pasta) {
  const { bavail, bsize } = fs.statfsSync(pasta)
  return r1((bavail * bsize) / 1024 ** 3)
}

function exigirDisco() {
  fs.mkdirSync(TEMP, { recursive: true })
  const livre = discoLivreGB(TEMP)
  if (livre < DISCO_MINIMO_GB) throw new Error(`só ${livre} GB livres no disco do %TEMP% (piso ${DISCO_MINIMO_GB} GB)`)
  return livre
}

function maquina(cpuAntesPct) {
  return { cpu: os.cpus()[0]?.model.trim() ?? '?', nucleos: os.cpus().length, memoria_gb: Math.round(os.totalmem() / 1024 ** 3), node: process.version, cpu_ocupada_antes_pct: cpuAntesPct }
}

// ---------------------------------------------------------------- saída

/**
 * Grava `docs/desempenho/0.6.39/<acao>-<paredes>.json`. Só o lado antes medido: `<acao>-<paredes>.base.json`, para a
 * medida antes x depois (os dois lados na mesma sessão) não apagar a linha de base.
 */
function gravar(acao, paredes, lados, conteudo) {
  fs.mkdirSync(SAIDA, { recursive: true })
  const sufixo = lados.length === 2 ? '' : lados[0] === 'antes' ? '.base' : '.so-depois'
  const destino = path.join(SAIDA, `${acao}-${paredes}${sufixo}.json`)
  fs.writeFileSync(destino, `${JSON.stringify(conteudo, null, 1)}\n`)
  return destino
}

/** A tabela do terminal: uma linha por medida, com os dois lados quando há dois. */
function imprimir(titulo, medidas) {
  console.log(`\n== ${titulo}`)
  for (const [nome, m] of Object.entries(medidas)) {
    const lado = (r) => (r === undefined || r.n === 0 ? 'sem amostra' : `${r.mediana} (p95 ${r.p95}, n ${r.n})`)
    const ganho = m.comparacao ? `   ganho ${m.comparacao.mediana_ganho_pct}% (${m.comparacao.pares_em_que_o_depois_foi_mais_rapido})` : ''
    console.log(`${nome.padEnd(44)} ${m.antes ? `antes ${lado(m.antes)}` : ''}${m.depois ? `   depois ${lado(m.depois)}` : ''}${ganho}`)
  }
}

/**
 * Junta as amostras das rodadas. `rodadas`: `[{ lado, par, medidas: { nome: número ou lista } }]`, já sem as de aquecimento.
 * Devolve, por medida, o resumo de cada lado, as amostras cruas e a comparação par a par.
 */
function juntar(rodadas, lados) {
  const nomes = [...new Set(rodadas.flatMap((r) => Object.keys(r.medidas)))]
  const listaDe = (v) => (Array.isArray(v) ? v : v === null || v === undefined ? [] : [v])
  const saida = {}
  for (const nome of nomes) {
    const doLado = (lado) => rodadas.filter((r) => r.lado === lado).flatMap((r) => listaDe(r.medidas[nome]))
    const m = { amostras: {} }
    for (const lado of lados) {
      m.amostras[lado] = doLado(lado).map(r1)
      m[lado] = resumo(doLado(lado))
    }
    if (lados.length === 2) {
      const doPar = (lado, par) => mediana(rodadas.filter((r) => r.lado === lado && r.par === par).flatMap((r) => listaDe(r.medidas[nome])))
      const pares = [...new Set(rodadas.map((r) => r.par))].map((par) => [doPar('antes', par), doPar('depois', par)]).filter(([a, d]) => a !== null && d !== null)
      m.comparacao = comparar(m.antes, m.depois, pares)
    }
    saida[nome] = m
  }
  return saida
}

module.exports = {
  RAIZ, CLIENT, TEMP, PASTA_DOS_MAPAS, PASTA_DOS_LADOS, SAIDA, REF_ANTES, LADOS, PAREDES,
  lerArgs, r1, pct, mediana, resumo, juntar, git, marcaDoRef, arquivoDoLado, ladoPronto, pastaDoMapa, lerMapa, formaDoMapa,
  dormir, exigirMaquinaCalma, exigirDisco, maquina, gravar, imprimir,
}
