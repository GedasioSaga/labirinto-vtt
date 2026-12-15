'use strict'
/**
 * PROVAS DA "CABINE" (item 3c de docs/planos/mecanicas-novas/PLANO.md; regra de teste de animação:
 * print não é a prova principal).
 *
 *   node docs/design/mecanicas/cabine/gerar-provas.cjs <quadros da subida> <quadros da descida>
 *
 * Os quadros são as pastas `quadros/` do `scripts/gravar-cena.cjs ... --fps 10` (quadro i = i / 10 s).
 * Os .wav vêm do `scripts/conferir-som.cjs cabine-subindo cabine-descendo --saida <esta pasta>/provas`.
 *
 * Grava em provas/:
 *   grafico-movimento.png         a cena amostrada a cada 0,1 s SEM renderizar (as funções puras de
 *                                 `_roteiroDaCabine.ts`, as mesmas que a cena usa): altura da cabine, velocidade,
 *                                 grade, lâmpada e cortina, e a envoltória do som, no mesmo tempo
 *   medidas.json                  os números do gráfico (a tabela) e as conferências
 *   folha-de-contato-subindo.png  12 quadros com o tempo embaixo
 *   folha-de-contato-descendo.png
 */
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const AQUI = __dirname
const PROVAS = path.join(AQUI, 'provas')
const RAIZ = path.resolve(AQUI, '..', '..', '..', '..')
const ROTEIRO = path.join(RAIZ, 'client', 'src', 'animacoes', 'transicao', '_roteiroDaCabine.ts')
const PASSO = 0.1
/** Os 12 instantes da folha: a grade fechando, a partida, a viagem, a chegada e o fade. */
const INSTANTES = [0.3, 0.7, 1.0, 1.2, 1.6, 2.0, 2.4, 2.8, 3.2, 3.6, 4.1, 4.5]

function modulo(nome) {
  for (const base of [RAIZ, path.join(RAIZ, 'client')]) {
    try {
      return require(require.resolve(nome, { paths: [base] }))
    } catch {
      // tenta a próxima base
    }
  }
  throw new Error(`${nome} não encontrado no node_modules`)
}

/** As funções puras da cena, empacotadas pelo esbuild (só tipos de three: nada de WebGL aqui). */
function carregarRoteiro() {
  const esbuild = modulo('esbuild')
  const saida = esbuild.buildSync({ entryPoints: [ROTEIRO], bundle: true, format: 'cjs', platform: 'node', write: false, logLevel: 'silent' })
  const m = { exports: {} }
  new Function('module', 'exports', 'require', saida.outputFiles[0].text)(m, m.exports, require)
  return m.exports
}

/** .wav PCM 16 bits: a mistura mono e a taxa. */
function lerWav(arquivo) {
  const buf = fs.readFileSync(arquivo)
  let pos = 12
  let taxa = 48000
  let canais = 2
  let dados = null
  while (pos + 8 <= buf.length) {
    const id = buf.toString('ascii', pos, pos + 4)
    const tam = buf.readUInt32LE(pos + 4)
    if (id === 'fmt ') {
      canais = buf.readUInt16LE(pos + 10)
      taxa = buf.readUInt32LE(pos + 12)
    } else if (id === 'data') dados = buf.subarray(pos + 8, pos + 8 + tam)
    pos += 8 + tam + (tam % 2)
  }
  if (!dados) throw new Error(`${arquivo} sem bloco data`)
  const n = Math.floor(dados.length / (2 * canais))
  const mono = new Float32Array(n)
  for (let i = 0; i < n; i++) {
    let s = 0
    for (let c = 0; c < canais; c++) s += dados.readInt16LE((i * canais + c) * 2) / 32768
    mono[i] = s / canais
  }
  return { mono, taxa }
}

/** RMS em dBFS por janela de 0,1 s centrada em cada instante (piso -60). */
function envoltoria(wav, instantes) {
  return instantes.map((t) => {
    const a = Math.max(0, Math.round((t - PASSO / 2) * wav.taxa))
    const b = Math.min(wav.mono.length, Math.round((t + PASSO / 2) * wav.taxa))
    let soma = 0
    for (let i = a; i < b; i++) soma += wav.mono[i] * wav.mono[i]
    const rms = b > a ? Math.sqrt(soma / (b - a)) : 0
    return Math.max(-60, Math.round(20 * Math.log10(rms || 1e-9) * 10) / 10)
  })
}

const arred = (x, casas = 4) => Math.round(x * 10 ** casas) / 10 ** casas

function amostrar(R) {
  const instantes = []
  for (let i = 0; i * PASSO <= R.ROTEIRO_DA_CABINE.duracao + 1e-9; i++) instantes.push(arred(i * PASSO, 2))
  const linha = (sentido, reduzir) =>
    instantes.map((t) => ({
      t,
      altura: arred(R.alturaDaCabine(t, reduzir, sentido)),
      velocidade: arred(sentido * R.VELOCIDADE_MAXIMA * R.ritmoDaViagem(t)),
      grade: arred(R.gradeFechada(t)),
      lampada: arred(R.luzDaLampada(t, reduzir)),
      cortina: arred(R.fadeDaCabine(t)),
      ponteiro: arred(R.anguloDoPonteiro(t, reduzir, sentido)),
    }))
  return { instantes, subindo: linha(1, false), descendo: linha(-1, false), reduzidoSubindo: linha(1, true), reduzidoDescendo: linha(-1, true) }
}

/** Conferências que o gráfico mostra, em número (amostras finas de 0,01 s). */
function conferir(R) {
  const fino = []
  for (let i = 0; i * 0.01 <= R.ROTEIRO_DA_CABINE.duracao + 1e-9; i++) fino.push(i * 0.01)
  const r = R.ROTEIRO_DA_CABINE
  const por = (sentido) => {
    const alt = fino.map((t) => R.alturaDaCabine(t, false, sentido))
    let contraOSentido = 0
    fino.forEach((t, i) => {
      if (i > 0 && fino[i - 1] >= r.viagem[0] && t <= r.viagem[1]) contraOSentido = Math.max(contraOSentido, -sentido * (alt[i] - alt[i - 1]))
    })
    const passou = Math.max(...fino.map((t, i) => (t > r.viagem[1] ? sentido * (alt[i] - sentido * r.andar) : 0)))
    return {
      alturaFinal_m: arred(alt[alt.length - 1], 6),
      maiorPassoContraOSentidoNaViagem_m: arred(contraOSentido, 6),
      passouDoPisoNaChegada_cm: arred(passou * 100, 2),
      velocidadeMaxima_m_s: arred(R.VELOCIDADE_MAXIMA, 3),
    }
  }
  const reduzido = fino.map((t) => R.alturaDaCabine(t, true, 1))
  const cortes = fino.filter((t, i) => i > 0 && reduzido[i] !== reduzido[i - 1]).map((t) => arred(t, 2))
  return { subindo: por(1), descendo: por(-1), movimentoReduzido: { cortes_s: cortes, lampadaPisca: fino.some((t) => R.luzDaLampada(t, true) !== 1), cortinaNoCorte: arred(R.fadeDaCabine(R.ROTEIRO_DA_CABINE.corteReduzido, true)), cortinaPretaPor_s: arred(fino.filter((t) => R.fadeDaCabine(t, true) > 0.5 && t > 1 && t < 4).length * 0.01, 2) } }
}

// --- Gráfico (SVG -> PNG pelo Edge) ------------------------------------------------

const COR = { subindo: '#257de0', descendo: '#f47230', tinta: '#191919', tinta2: '#666666', grade: '#e6e6e6', fundo: '#ffffff' }
const L = 1200
const MARGEM = { esq: 86, dir: 150, topo: 64 }
const ALTURA_DO_PAINEL = 150
const VAO = 46

function grafico(dados, envSobe, envDesce, R) {
  const r = R.ROTEIRO_DA_CABINE
  const largura = L - MARGEM.esq - MARGEM.dir
  const x = (t) => MARGEM.esq + (t / r.duracao) * largura
  const paineis = [
    { titulo: 'Altura do piso da cabine (m)', min: -3.6, max: 3.6, ticks: [-3.4, 0, 3.4], series: [['subindo', dados.subindo.map((a) => a.altura), COR.subindo, ''], ['descendo', dados.descendo.map((a) => a.altura), COR.descendo, '7 5'], ['reduzido (corte seco)', dados.reduzidoSubindo.map((a) => a.altura), COR.tinta2, '2 4']] },
    { titulo: 'Velocidade (m/s)', min: -1.8, max: 1.8, ticks: [-1.62, 0, 1.62], series: [['subindo', dados.subindo.map((a) => a.velocidade), COR.subindo, ''], ['descendo', dados.descendo.map((a) => a.velocidade), COR.descendo, '7 5']] },
    { titulo: 'Grade, lâmpada e cortina (0 a 1)', min: 0, max: 1.05, ticks: [0, 0.5, 1], series: [['grade fechada', dados.subindo.map((a) => a.grade), COR.tinta, ''], ['lâmpada', dados.subindo.map((a) => a.lampada), COR.tinta2, '7 5'], ['cortina (1 = preto)', dados.subindo.map((a) => a.cortina), '#9c9c9c', '2 4']] },
    { titulo: 'Som: RMS por 0,1 s (dBFS)', min: -60, max: 0, ticks: [-60, -30, 0], series: [['subindo', envSobe, COR.subindo, ''], ['descendo', envDesce, COR.descendo, '7 5']] },
  ]
  const fases = [[r.grade[0], 'grade fecha'], [r.partida, 'freio solta'], [r.viagem[0], 'viagem'], [r.viagem[1], 'freio pega'], [r.fadeSaida[0], 'fade']]
  const H = MARGEM.topo + paineis.length * (ALTURA_DO_PAINEL + VAO) + 30
  const partes = [`<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${H}" font-family="Segoe UI, sans-serif">`, `<rect width="${L}" height="${H}" fill="${COR.fundo}"/>`]
  partes.push(`<text x="${MARGEM.esq}" y="28" font-size="18" font-weight="600" fill="${COR.tinta}">Cabine subindo e descendo: a cena amostrada a cada 0,1 s, sem renderizar</text>`)
  partes.push(`<text x="${MARGEM.esq}" y="48" font-size="13" fill="${COR.tinta2}">Funções puras de client/src/animacoes/transicao/_roteiroDaCabine.ts (as mesmas da cena); som dos .wav do conferir-som. Linhas finas: fases do roteiro.</text>`)
  paineis.forEach((p, k) => {
    const topo = MARGEM.topo + k * (ALTURA_DO_PAINEL + VAO) + 22
    const y = (v) => topo + ALTURA_DO_PAINEL - ((v - p.min) / (p.max - p.min)) * ALTURA_DO_PAINEL
    partes.push(`<text x="${MARGEM.esq}" y="${topo - 8}" font-size="14" font-weight="600" fill="${COR.tinta}">${p.titulo}</text>`)
    for (const v of p.ticks) {
      partes.push(`<line x1="${MARGEM.esq}" x2="${MARGEM.esq + largura}" y1="${y(v)}" y2="${y(v)}" stroke="${COR.grade}" stroke-width="1"/>`)
      partes.push(`<text x="${MARGEM.esq - 8}" y="${y(v) + 4}" font-size="12" text-anchor="end" fill="${COR.tinta2}">${String(v).replace('.', ',')}</text>`)
    }
    for (const [t] of fases) partes.push(`<line x1="${x(t)}" x2="${x(t)}" y1="${topo}" y2="${topo + ALTURA_DO_PAINEL}" stroke="#cfcfcf" stroke-width="1"/>`)
    if (k === 0) fases.forEach(([t, nome], i) => partes.push(`<text x="${x(t) + 3}" y="${topo + 12 + (i % 2) * 14}" font-size="11" fill="${COR.tinta2}">${nome}</text>`))
    const rotulos = []
    for (const [nome, valores, cor, traco] of p.series) {
      const d = valores.map((v, i) => `${i ? 'L' : 'M'}${x(dados.instantes[i]).toFixed(1)},${y(v).toFixed(1)}`).join(' ')
      partes.push(`<path d="${d}" fill="none" stroke="${cor}" stroke-width="2" stroke-linejoin="round" ${traco ? `stroke-dasharray="${traco}"` : ''}/>`)
      rotulos.push([nome, y(valores[valores.length - 1]), cor, traco])
    }
    // Rótulo direto no fim de cada linha, afastado quando dois terminam perto (identidade nunca só pela cor).
    rotulos.sort((a, b) => a[1] - b[1])
    for (let i = 1; i < rotulos.length; i++) if (rotulos[i][1] - rotulos[i - 1][1] < 16) rotulos[i][1] = rotulos[i - 1][1] + 16
    for (const [nome, yy, cor, traco] of rotulos) {
      partes.push(`<line x1="${MARGEM.esq + largura + 6}" x2="${MARGEM.esq + largura + 26}" y1="${yy}" y2="${yy}" stroke="${cor}" stroke-width="2" ${traco ? `stroke-dasharray="${traco === '2 4' ? '2 3' : '5 3'}"` : ''}/>`)
      partes.push(`<text x="${MARGEM.esq + largura + 30}" y="${yy + 4}" font-size="12" fill="${COR.tinta}">${nome}</text>`)
    }
    if (k === paineis.length - 1) {
      for (let s = 0; s <= r.duracao; s++) partes.push(`<text x="${x(s)}" y="${topo + ALTURA_DO_PAINEL + 18}" font-size="12" text-anchor="middle" fill="${COR.tinta2}">${s} s</text>`)
    }
  })
  partes.push('</svg>')
  return partes.join('\n')
}

function folha(titulo, pasta) {
  const celulas = INSTANTES.map((t) => {
    const arquivo = path.join(pasta, `${String(Math.round(t * 10)).padStart(4, '0')}.png`)
    if (!fs.existsSync(arquivo)) throw new Error(`falta o quadro ${arquivo}`)
    return `<figure><img src="${pathToFileURL(arquivo).href}"><figcaption>${t.toFixed(1).replace('.', ',')} s</figcaption></figure>`
  })
  return `<!doctype html><html><head><meta charset="utf-8"><style>
body{margin:0;background:#111418;color:#e8e8e8;font:14px "Segoe UI",sans-serif;padding:16px;width:1568px}
h1{font-size:18px;margin:0 0 4px}p{margin:0 0 12px;color:#9aa0a6;font-size:12px}
main{display:grid;grid-template-columns:repeat(4,384px);gap:12px}
figure{margin:0}img{width:384px;height:216px;display:block}figcaption{font-variant-numeric:tabular-nums;padding:4px 0 0;font-weight:600}
</style></head><body><h1>${titulo}</h1><p>12 quadros de 960x540 (gravar-cena, Edge na GPU, 10 fps); o tempo da cena embaixo de cada quadro</p><main>${celulas.join('')}</main></body></html>`
}

async function fotografar(chromium, html, saida, largura, altura) {
  const navegador = await chromium.launch({ channel: 'msedge' })
  try {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura } })
    const tmp = path.join(PROVAS, `.tmp-${path.basename(saida, '.png')}.html`)
    fs.writeFileSync(tmp, html)
    await pagina.goto(pathToFileURL(tmp).href)
    await pagina.waitForLoadState('load')
    await pagina.screenshot({ path: saida, fullPage: true })
    fs.unlinkSync(tmp)
  } finally {
    await navegador.close()
  }
}

async function main() {
  const [quadrosSubindo, quadrosDescendo] = process.argv.slice(2)
  if (!quadrosSubindo || !quadrosDescendo) {
    console.error('uso: node gerar-provas.cjs <pasta quadros/ da subida> <pasta quadros/ da descida>')
    process.exit(2)
  }
  const R = carregarRoteiro()
  const dados = amostrar(R)
  const envSobe = envoltoria(lerWav(path.join(PROVAS, 'cabine-subindo.wav')), dados.instantes)
  const envDesce = envoltoria(lerWav(path.join(PROVAS, 'cabine-descendo.wav')), dados.instantes)
  const conferencias = conferir(R)
  const tabela = dados.instantes.map((t, i) => ({
    t,
    subindo: dados.subindo[i],
    descendo: dados.descendo[i],
    reduzido: { subindo: dados.reduzidoSubindo[i].altura, descendo: dados.reduzidoDescendo[i].altura },
    somDb: { subindo: envSobe[i], descendo: envDesce[i] },
  }))
  const medidasPath = path.join(PROVAS, 'medidas.json')
  const anteriores = fs.existsSync(medidasPath) ? JSON.parse(fs.readFileSync(medidasPath, 'utf8')) : {}
  fs.writeFileSync(medidasPath, JSON.stringify({ ...anteriores, roteiro: R.ROTEIRO_DA_CABINE, conferencias, amostrasA0_1s: tabela }, null, 1))
  const { chromium } = modulo('playwright')
  const svg = grafico(dados, envSobe, envDesce, R)
  await fotografar(chromium, `<!doctype html><html><body style="margin:0">${svg}</body></html>`, path.join(PROVAS, 'grafico-movimento.png'), L, 900)
  await fotografar(chromium, folha('Cabine subindo', quadrosSubindo), path.join(PROVAS, 'folha-de-contato-subindo.png'), 1600, 800)
  await fotografar(chromium, folha('Cabine descendo', quadrosDescendo), path.join(PROVAS, 'folha-de-contato-descendo.png'), 1600, 800)
  console.log(JSON.stringify(conferencias, null, 1))
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
