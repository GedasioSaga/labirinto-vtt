// Mede a bola de raio da cena "Kirin" (etapa A1, 17/11/2026), sem gravar vídeo:
//
//   --grafico <pasta>   Gráfico do movimento: o estado puro amostrado a cada 0,1 s de 0 a 14 s, sem renderizar
//                       (raio, centro, carga, pulso, faísca). Grava grafico.json, grafico.svg e grafico.png.
//   --luma <quadro.png> --t <s>
//                       Luma média (Rec. 709, 0 a 1) do miolo e da borda da bola num quadro tirado com
//                       tirar-quadros.cjs no instante t, mais o perfil do centro para fora. O centro e o raio em
//                       pixel saem do estado da cena (câmera em (cameraX, cameraY), 10 unidades de altura na vista).
//                       Miolo = até 0,6 do raio; borda = de 0,92 a 0,99 do raio (fora do antisserrilhado da beira).
//
// Rodar da raiz do repo:
//   node docs/design/kirin/medir-bola.cjs --grafico <pasta>
//   node docs/design/kirin/medir-bola.cjs --luma <pasta>/6.500.png --t 6.5
//
// Precisa de ffmpeg no PATH (lê o PNG) e do Edge ou do Chrome (desenha o PNG do gráfico), como os outros scripts daqui.
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { spawnSync } = require('child_process')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const CLIENT = path.join(RAIZ, 'client')
const CENA = path.join(CLIENT, 'src', 'animacoes', 'golpe', 'kirin.ts').split(path.sep).join('/')

const PASSO_DO_GRAFICO_S = 0.1
const MIOLO_ATE = 0.6
const BORDA_DE = 0.92
const BORDA_ATE = 0.99
const FAIXAS_DO_PERFIL = 24
const PERFIL_ATE = 1.2

function acharModulo(nome) {
  for (const base of [path.join(CLIENT, 'node_modules'), path.join(RAIZ, 'node_modules')]) {
    const p = path.join(base, nome)
    if (fs.existsSync(p)) return p
  }
  throw new Error(`não achei ${nome} em client/node_modules nem em node_modules (rode npm install)`)
}

/** O módulo da cena, empacotado para o Node (só o estado puro é usado: nada de WebGL). */
function carregarCena() {
  const esbuild = require(acharModulo('esbuild'))
  const pacote = esbuild.buildSync({
    stdin: { contents: `export * from ${JSON.stringify(CENA)}`, resolveDir: CLIENT, sourcefile: 'bola.js', loader: 'js' },
    bundle: true,
    format: 'cjs',
    platform: 'node',
    target: 'es2022',
    charset: 'utf8',
    logLevel: 'silent',
    write: false,
  })
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kirin-bola-'))
  const arquivo = path.join(pasta, 'bola.cjs')
  fs.writeFileSync(arquivo, pacote.outputFiles[0].text)
  return require(arquivo)
}

function valor(nome) {
  const i = process.argv.indexOf(nome)
  return i >= 0 ? process.argv[i + 1] : undefined
}

// ── Gráfico do movimento ─────────────────────────────────────────────────────

function amostrar(cena) {
  const fim = cena.ROTEIRO_DO_KIRIN.fim
  const n = Math.round(fim / PASSO_DO_GRAFICO_S)
  return Array.from({ length: n + 1 }, (_, i) => {
    const t = Number((i * PASSO_DO_GRAFICO_S).toFixed(1))
    const { bola, clarao } = cena.estadoDoKirin(t, false)
    return { t, raio: bola.raio, centroX: bola.centro.x, centroY: bola.centro.y, carga: bola.carga, pulso: bola.pulso, faisca: bola.faisca, clarao }
  })
}

const COR = { fundo: '#ffffff', tinta: '#1f2328', tintaFraca: '#59636e', grade: '#e6e8eb', serie: '#2563c9', marco: '#9aa3ad', chao: '#b4541a' }
const LARGURA = 960
const ALTURA_DO_PAINEL = 170
const MARGEM = { esquerda: 64, direita: 24, topo: 56, entre: 44, baixo: 40 }

function escapar(texto) {
  return String(texto).replace(/&/g, '&amp;').replace(/</g, '&lt;')
}

/** Três painéis (uma escala cada: medidas diferentes não dividem eixo), uma série por painel, marcos do roteiro. */
function desenharGrafico(amostras, cena) {
  const R = cena.ROTEIRO_DO_KIRIN
  const chao = cena.PONTO_DO_IMPACTO_DO_KIRIN.y
  const paineis = [
    { chave: 'raio', titulo: 'Raio da bola (mundo; a vista tem 10 de altura)', min: 0, max: Math.ceil(Math.max(...amostras.map((a) => a.raio))) },
    { chave: 'centroY', titulo: 'Centro da bola, y (mundo)', min: Math.floor(chao) - 1, max: Math.ceil(Math.max(...amostras.map((a) => a.centroY))) + 1, linha: { y: chao, rotulo: `chão (ponto do impacto, y = ${chao})` } },
    { chave: 'carga', titulo: 'Carga (0 a 1)', min: 0, max: 1 },
  ]
  const marcos = [
    [R.bolsaoInicio, 'bolsão'],
    [R.olhosAcendem, 'faísca'],
    [R.cresceFim, 'cheia'],
    [R.recuoInicio, 'recuo'],
    [R.impacto, 'toque'],
  ]
  const plotX0 = MARGEM.esquerda
  const plotX1 = LARGURA - MARGEM.direita
  const altura = MARGEM.topo + paineis.length * ALTURA_DO_PAINEL + (paineis.length - 1) * MARGEM.entre + MARGEM.baixo
  const x = (t) => plotX0 + (t / R.fim) * (plotX1 - plotX0)
  const partes = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${altura}" viewBox="0 0 ${LARGURA} ${altura}" font-family="Segoe UI, system-ui, sans-serif">`,
    `<rect width="100%" height="100%" fill="${COR.fundo}"/>`,
    `<text x="${plotX0}" y="24" font-size="16" font-weight="600" fill="${COR.tinta}">Bola de raio, etapas A1 e A2: estado puro a cada 0,1 s (sem renderizar)</text>`,
  ]
  paineis.forEach((p, k) => {
    const topo = MARGEM.topo + k * (ALTURA_DO_PAINEL + MARGEM.entre)
    const base = topo + ALTURA_DO_PAINEL
    const y = (v) => base - ((v - p.min) / (p.max - p.min)) * ALTURA_DO_PAINEL
    partes.push(`<text x="${plotX0}" y="${topo - 10}" font-size="13" font-weight="600" fill="${COR.tinta}">${escapar(p.titulo)}</text>`)
    for (let s = 0; s <= R.fim; s++) partes.push(`<line x1="${x(s)}" y1="${topo}" x2="${x(s)}" y2="${base}" stroke="${COR.grade}" stroke-width="1"/>`)
    for (const v of [p.min, (p.min + p.max) / 2, p.max]) {
      partes.push(`<line x1="${plotX0}" y1="${y(v)}" x2="${plotX1}" y2="${y(v)}" stroke="${COR.grade}" stroke-width="1"/>`)
      partes.push(`<text x="${plotX0 - 8}" y="${y(v) + 4}" font-size="11" text-anchor="end" fill="${COR.tintaFraca}">${Number(v.toFixed(2))}</text>`)
    }
    marcos.forEach(([t, rotulo], m) => {
      partes.push(`<line x1="${x(t)}" y1="${topo}" x2="${x(t)}" y2="${base}" stroke="${COR.marco}" stroke-width="1" stroke-dasharray="4 3"/>`)
      // Marcos vizinhos (3,0 e 3,5 s; 9,5 e 10,3 s) ficam em linhas alternadas para o rótulo não encavalar.
      if (k === 0) partes.push(`<text x="${x(t) + 3}" y="${topo + 12 + (m % 2) * 14}" font-size="11" fill="${COR.tintaFraca}">${escapar(rotulo)} ${t}s</text>`)
    })
    if (p.linha) {
      partes.push(`<line x1="${plotX0}" y1="${y(p.linha.y)}" x2="${plotX1}" y2="${y(p.linha.y)}" stroke="${COR.chao}" stroke-width="1" stroke-dasharray="6 3"/>`)
      partes.push(`<text x="${plotX1 - 4}" y="${y(p.linha.y) - 6}" font-size="11" text-anchor="end" fill="${COR.tintaFraca}">${escapar(p.linha.rotulo)}</text>`)
    }
    const caminho = amostras.map((a, i) => `${i ? 'L' : 'M'}${x(a.t).toFixed(1)},${y(a[p.chave]).toFixed(1)}`).join('')
    partes.push(`<path d="${caminho}" fill="none" stroke="${COR.serie}" stroke-width="2" stroke-linejoin="round"/>`)
    // Alvo de passar o mouse maior que a marca: o valor exato de cada amostra.
    for (const a of amostras) partes.push(`<circle cx="${x(a.t).toFixed(1)}" cy="${y(a[p.chave]).toFixed(1)}" r="5" fill="transparent"><title>t = ${a.t} s · ${p.chave} = ${a[p.chave].toFixed(4)}</title></circle>`)
    partes.push(`<line x1="${plotX0}" y1="${base}" x2="${plotX1}" y2="${base}" stroke="${COR.tintaFraca}" stroke-width="1"/>`)
    for (let s = 0; s <= R.fim; s += 1) partes.push(`<text x="${x(s)}" y="${base + 16}" font-size="11" text-anchor="middle" fill="${COR.tintaFraca}">${s}</text>`)
  })
  partes.push(`<text x="${plotX1}" y="${altura - 8}" font-size="11" text-anchor="end" fill="${COR.tintaFraca}">tempo da cena (s)</text>`, '</svg>')
  return { svg: partes.join('\n'), largura: LARGURA, altura }
}

async function svgParaPng(svg, largura, altura, saida) {
  const { chromium } = require(acharModulo('playwright'))
  let navegador
  for (const channel of ['msedge', 'chrome']) {
    navegador = await chromium.launch({ channel, headless: true }).catch(() => undefined)
    if (navegador) break
  }
  if (!navegador) throw new Error('não abri o Edge nem o Chrome')
  try {
    const pagina = await navegador.newPage({ viewport: { width: largura, height: altura } })
    await pagina.setContent(`<!doctype html><html><body style="margin:0">${svg}</body></html>`)
    await pagina.screenshot({ path: saida, clip: { x: 0, y: 0, width: largura, height: altura } })
  } finally {
    await navegador.close()
  }
}

async function grafico(pasta) {
  const cena = carregarCena()
  const amostras = amostrar(cena)
  fs.mkdirSync(pasta, { recursive: true })
  fs.writeFileSync(path.join(pasta, 'grafico.json'), JSON.stringify({ passoS: PASSO_DO_GRAFICO_S, amostras }, null, 1))
  const { svg, largura, altura } = desenharGrafico(amostras, cena)
  fs.writeFileSync(path.join(pasta, 'grafico.svg'), svg)
  await svgParaPng(svg, largura, altura, path.join(pasta, 'grafico.png'))
  console.log(`grafico: ${amostras.length} amostras em ${pasta} (grafico.json, grafico.svg, grafico.png)`)
}

// ── Luma do miolo e da borda ─────────────────────────────────────────────────

function lerPng(arquivo) {
  const cabeca = fs.readFileSync(arquivo).subarray(0, 24)
  if (cabeca.toString('latin1', 12, 16) !== 'IHDR') throw new Error(`${arquivo} não é PNG`)
  const largura = cabeca.readUInt32BE(16)
  const altura = cabeca.readUInt32BE(20)
  const r = spawnSync('ffmpeg', ['-v', 'error', '-i', arquivo, '-f', 'rawvideo', '-pix_fmt', 'rgb24', '-'], { maxBuffer: largura * altura * 3 + 1024, windowsHide: true })
  if (r.status !== 0) throw new Error(`ffmpeg falhou: ${String(r.stderr).trim()}`)
  return { largura, altura, rgb: r.stdout }
}

function luma(cena, arquivo, t) {
  const { largura, altura, rgb } = lerPng(arquivo)
  const e = cena.estadoDoKirin(t, false)
  const pxPorUnidade = altura / cena.VISTA_ALTURA
  const cx = largura / 2 + (e.bola.centro.x - e.cameraX) * pxPorUnidade
  const cy = altura / 2 - (e.bola.centro.y - e.cameraY) * pxPorUnidade
  const raio = e.bola.raio * pxPorUnidade
  if (!(raio > 4)) throw new Error(`em ${t} s a bola tem ${raio.toFixed(1)} px de raio: nada para medir`)
  const soma = { miolo: 0, borda: 0 }
  const conta = { miolo: 0, borda: 0 }
  const perfil = Array.from({ length: FAIXAS_DO_PERFIL }, () => ({ soma: 0, conta: 0 }))
  for (let py = 0; py < altura; py++) {
    for (let px = 0; px < largura; px++) {
      const r = Math.hypot(px + 0.5 - cx, py + 0.5 - cy) / raio
      if (r >= PERFIL_ATE) continue
      const k = 3 * (py * largura + px)
      const y = (0.2126 * rgb[k] + 0.7152 * rgb[k + 1] + 0.0722 * rgb[k + 2]) / 255
      const faixa = perfil[Math.floor((r / PERFIL_ATE) * FAIXAS_DO_PERFIL)]
      faixa.soma += y
      faixa.conta++
      if (r <= MIOLO_ATE) {
        soma.miolo += y
        conta.miolo++
      } else if (r >= BORDA_DE && r <= BORDA_ATE) {
        soma.borda += y
        conta.borda++
      }
    }
  }
  const resultado = {
    t,
    quadro: { largura, altura },
    bolaEmPixel: { cx: Number(cx.toFixed(1)), cy: Number(cy.toFixed(1)), raio: Number(raio.toFixed(1)) },
    miolo: Number((soma.miolo / conta.miolo).toFixed(4)),
    borda: Number((soma.borda / conta.borda).toFixed(4)),
    perfil: perfil.map((f, i) => ({ de: Number(((i * PERFIL_ATE) / FAIXAS_DO_PERFIL).toFixed(2)), luma: f.conta ? Number((f.soma / f.conta).toFixed(4)) : null })),
  }
  console.log(JSON.stringify(resultado, null, 1))
  return resultado
}

async function main() {
  const pastaDoGrafico = valor('--grafico')
  const quadro = valor('--luma')
  if (pastaDoGrafico) return grafico(path.resolve(pastaDoGrafico))
  if (quadro) {
    const t = Number(valor('--t'))
    if (!Number.isFinite(t)) throw new Error('--luma pede --t <segundos> (o instante do quadro)')
    return luma(carregarCena(), path.resolve(quadro), t)
  }
  console.error('uso: --grafico <pasta> | --luma <quadro.png> --t <s>')
  process.exitCode = 2
}

main().catch((erro) => {
  console.error(erro.message)
  process.exitCode = 1
})
