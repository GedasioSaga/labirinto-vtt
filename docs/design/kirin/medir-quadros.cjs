// Mede a cena "Kirin" quadro a quadro, sem gravar vídeo:
//
//   1. Tempo de desenho por quadro em 1920x1080 (a meta do plano é p95 até 20 ms), com o trecho mais pesado
//      separado por meio segundo de cena, para saber ONDE pesa.
//   2. Luma média de cada quadro a 60 fps (Rec. 709, 0 a 255, já com a cortina do fade), o maior salto de um
//      quadro para o outro fora das JANELAS_DE_CLARAO_DO_KIRIN (a meta é até 7,65) e as variações de tela
//      cheia (luma média mudando mais de 20% do branco em 1/6 s), que têm de cair dentro das janelas.
//
// Rodar da raiz do repo:
//   node docs/design/kirin/medir-quadros.cjs [--ate 7.5] [--saida <pasta>] [--reduzir-movimento]
//
// Mesmo navegador e mesmas opções do scripts/gravar-cena.cjs (Edge headless, ANGLE D3D11, antialias ligado,
// gerenciamento de cor desligado). O tempo é o do desenho de verdade: ler 1 pixel espera a GPU terminar.
// Cada quadro é medido 3 vezes e vale a MENOR (a máquina tem outras coisas rodando; o que se quer é o custo
// da cena, não o soluço do sistema). Medir não é assistir: isto só diz que a cena cabe na regra.
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { pathToFileURL } = require('url')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const CLIENT = path.join(RAIZ, 'client')
const CENA = path.join(CLIENT, 'src', 'animacoes', 'golpe', 'kirin.ts').split(path.sep).join('/')
const FPS = 60
const LARGURA = 1920
const ALTURA = 1080
/** A luma é medida num quadro pequeno: a média não depende do tamanho. */
const LARGURA_DA_LUMA = 480
const ALTURA_DA_LUMA = 270
const REPETICOES = 3
const META_P95_MS = 20
const SALTO_MAX = 7.65
/** Variação de tela cheia: a luma média muda mais de 20% do branco dentro de 1/6 s. */
const VARIACAO_DE_CLARAO = 0.2 * 255
const QUADROS_DA_VARIACAO = 10
const ARGS_DO_NAVEGADOR = ['--use-angle=d3d11', '--ignore-gpu-blocklist']

function acharModulo(nome) {
  for (const base of [path.join(CLIENT, 'node_modules'), path.join(RAIZ, 'node_modules')]) {
    const p = path.join(base, nome)
    if (fs.existsSync(p)) return p
  }
  throw new Error(`não achei ${nome} em client/node_modules nem em node_modules (rode npm install)`)
}

// Roda no navegador (vai como texto para o pacote).
function paginaDaMedida(THREE, modulo) {
  THREE.ColorManagement.enabled = false
  const criar = modulo.default
  function montar(largura, altura, reduzirMovimento) {
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    renderer.setClearColor(0x000000, 1)
    renderer.setPixelRatio(1)
    renderer.setSize(largura, altura, false)
    const cena = criar(THREE, { reduzirMovimento })
    cena.ajustarTela(largura / altura)
    return { renderer, cena, gl: renderer.getContext() }
  }
  async function medir({ largura, altura, larguraDaLuma, alturaDaLuma, fps, quadros, repeticoes, reduzirMovimento, pausaMs }) {
    const grande = montar(largura, altura, reduzirMovimento)
    const ext = grande.gl.getExtension('WEBGL_debug_renderer_info')
    const gpu = String(ext ? grande.gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : grande.gl.getParameter(grande.gl.RENDERER))
    grande.cena.atualizar(5)
    await grande.renderer.compileAsync(grande.cena.scene, grande.cena.camera).catch(() => undefined)
    const pixel = new Uint8Array(4)
    const desenhar = (t) => {
      const inicio = performance.now()
      grande.cena.atualizar(t)
      grande.renderer.render(grande.cena.scene, grande.cena.camera)
      grande.gl.readPixels(0, 0, 1, 1, grande.gl.RGBA, grande.gl.UNSIGNED_BYTE, pixel)
      return performance.now() - inicio
    }
    // Aquece: os primeiros desenhos pagam a subida das texturas e dos programas.
    for (const t of [0.5, 2.6, 3.6, 4.5, 6.5]) desenhar(t)
    const ms = new Array(quadros).fill(Infinity)
    for (let r = 0; r < repeticoes; r++) {
      for (let i = 0; i < quadros; i++) {
        ms[i] = Math.min(ms[i], desenhar(i / fps))
        // Com pausa, a placa descansa entre um quadro e outro, como num app de verdade (ou no gravador, que para
        // ~150 ms por quadro para copiar o PNG): placa de notebook baixa o relógio e o mesmo quadro custa mais.
        if (pausaMs > 0) await new Promise((ok) => setTimeout(ok, pausaMs))
      }
      // Devolve a vez entre uma passada e outra: o navegador não pode achar que a página travou.
      await new Promise((ok) => setTimeout(ok, 0))
    }
    grande.cena.descartar()
    grande.renderer.dispose()

    const pequena = montar(larguraDaLuma, alturaDaLuma, reduzirMovimento)
    const tela = new Uint8Array(larguraDaLuma * alturaDaLuma * 4)
    const luma = []
    for (let i = 0; i < quadros; i++) {
      const { fade } = pequena.cena.atualizar(i / fps)
      pequena.renderer.render(pequena.cena.scene, pequena.cena.camera)
      pequena.gl.readPixels(0, 0, larguraDaLuma, alturaDaLuma, pequena.gl.RGBA, pequena.gl.UNSIGNED_BYTE, tela)
      let soma = 0
      for (let k = 0; k < tela.length; k += 4) soma += 0.2126 * tela[k] + 0.7152 * tela[k + 1] + 0.0722 * tela[k + 2]
      // A cortina do app é um preto por cima com opacidade = fade.
      luma.push((soma / (larguraDaLuma * alturaDaLuma)) * (1 - Math.min(1, Math.max(0, fade))))
    }
    pequena.cena.descartar()
    pequena.renderer.dispose()
    // Com movimento reduzido a cena não tem painel nem branco seco: nenhuma janela vale, e todo salto é medido.
    const janelas = reduzirMovimento ? [] : modulo.JANELAS_DE_CLARAO_DO_KIRIN.map((j) => ({ inicio: j.inicio, fim: j.fim }))
    return { gpu, ms, luma, janelas }
  }
  window.__medida = { medir }
}

function percentil(valores, p) {
  const ordenados = [...valores].sort((a, b) => a - b)
  return ordenados[Math.min(ordenados.length - 1, Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1))]
}
const arred = (v, casas = 2) => Math.round(v * 10 ** casas) / 10 ** casas

async function principal() {
  const args = process.argv.slice(2)
  const valor = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined)
  const ate = Number(valor('--ate') ?? 7.5)
  if (!(ate > 0 && ate <= 14)) throw new Error('--ate pede segundos entre 0 e 14')
  const reduzirMovimento = args.includes('--reduzir-movimento')
  const saida = valor('--saida')
  const quadros = Math.round(ate * FPS)
  // --pausa <ms>: descanso entre quadros (16 = ritmo de 60 fps; 150 = ritmo do gravador). Com pausa, uma passada só e o tempo cru.
  const pausaMs = Number(valor('--pausa') ?? 0)
  if (!(pausaMs >= 0 && pausaMs <= 1000)) throw new Error('--pausa pede milissegundos entre 0 e 1000')
  const repeticoes = pausaMs > 0 ? 1 : REPETICOES
  // --largura/--altura: só para conferir que o tempo medido cresce com os pixels (a meta é em 1920x1080).
  const largura = Number(valor('--largura') ?? LARGURA)
  const altura = Number(valor('--altura') ?? ALTURA)
  if (!(largura >= 16 && largura <= 7680 && altura >= 16 && altura <= 4320)) throw new Error('--largura/--altura fora do que o WebGL desenha')

  const esbuild = require(acharModulo('esbuild'))
  const pacote = esbuild.buildSync({
    stdin: {
      contents: [`import * as THREE from 'three'`, `import * as modulo from ${JSON.stringify(CENA)}`, `;(${paginaDaMedida.toString()})(THREE, modulo)`].join('\n'),
      resolveDir: CLIENT,
      sourcefile: 'medida.js',
      loader: 'js',
    },
    bundle: true,
    format: 'iife',
    target: 'es2022',
    charset: 'utf8',
    legalComments: 'none',
    logLevel: 'silent',
    write: false,
  })
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kirin-medida-'))
  fs.writeFileSync(path.join(pasta, 'medida.js'), pacote.outputFiles[0].text)
  fs.writeFileSync(path.join(pasta, 'index.html'), '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>medir-quadros</title><link rel="icon" href="data:,"></head><body style="margin:0;background:#000"><script src="./medida.js"></script></body></html>\n')

  const { chromium } = require(acharModulo('playwright'))
  let navegador
  for (const channel of ['msedge', 'chrome']) {
    navegador = await chromium.launch({ channel, headless: true, args: ARGS_DO_NAVEGADOR }).catch(() => undefined)
    if (navegador) break
  }
  if (!navegador) throw new Error('não abri o Edge nem o Chrome')
  let r
  try {
    const pagina = await navegador.newPage({ viewport: { width: 640, height: 360 } })
    const erros = []
    pagina.on('pageerror', (e) => erros.push(e.message))
    pagina.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
    await pagina.goto(pathToFileURL(path.join(pasta, 'index.html')).href)
    await pagina.waitForFunction(() => window.__medida !== undefined, null, { timeout: 60000 })
    r = await pagina.evaluate((o) => window.__medida.medir(o), { largura, altura, larguraDaLuma: LARGURA_DA_LUMA, alturaDaLuma: ALTURA_DA_LUMA, fps: FPS, quadros, repeticoes, reduzirMovimento, pausaMs })
    if (erros.length) throw new Error(`a página reclamou: ${erros.join(' | ')}`)
  } finally {
    await navegador.close()
    fs.rmSync(pasta, { recursive: true, force: true })
  }

  const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(r.gpu)
  // Tempo por meio segundo de cena: onde pesa.
  const porTrecho = []
  for (let de = 0; de < quadros; de += FPS / 2) {
    const fatia = r.ms.slice(de, de + FPS / 2)
    porTrecho.push({ deS: de / FPS, p50: arred(percentil(fatia, 50)), max: arred(Math.max(...fatia)) })
  }
  // Saltos de luma de um quadro para o outro, fora das janelas de clarão.
  const naJanela = (t) => r.janelas.some((j) => t >= j.inicio && t <= j.fim)
  let maiorSalto = { salto: 0, t: 0 }
  const saltosAcima = []
  for (let i = 1; i < quadros; i++) {
    const t = i / FPS
    if (naJanela(t) || naJanela((i - 1) / FPS)) continue
    const salto = Math.abs(r.luma[i] - r.luma[i - 1])
    if (salto > maiorSalto.salto) maiorSalto = { salto: arred(salto), t: arred(t, 3) }
    if (salto > SALTO_MAX) saltosAcima.push({ t: arred(t, 3), salto: arred(salto) })
  }
  // Variações de tela cheia fora das janelas (não pode haver nenhuma).
  const variacoesFora = []
  const janelasComClarao = new Set()
  for (let i = QUADROS_DA_VARIACAO; i < quadros; i++) {
    const t = i / FPS
    const variacao = Math.abs(r.luma[i] - r.luma[i - QUADROS_DA_VARIACAO])
    if (variacao <= VARIACAO_DE_CLARAO) continue
    // A variação é medida em 1/6 s: pertence a uma janela se esse intervalo toca nela (o painel pode ter acabado há
    // menos de 1/6 s; até a etapa 2 não havia janela nenhuma e a conta olhava só o instante t).
    const janela = r.janelas.findIndex((j) => t - QUADROS_DA_VARIACAO / FPS <= j.fim && t >= j.inicio)
    if (janela < 0) variacoesFora.push({ t: arred(t, 3), variacao: arred(variacao) })
    else janelasComClarao.add(janela)
  }
  // Clarões de tela cheia MEDIDOS (janelas onde a luma média mudou mais de 20%): quantos caem em 1 s e o menor intervalo.
  const claroes = [...janelasComClarao].sort((a, b) => a - b).map((k) => r.janelas[k].inicio)
  const claroesDeTelaCheia = {
    quantos: claroes.length,
    inicios: claroes,
    maximoEmUmSegundo: claroes.reduce((maior, de) => Math.max(maior, claroes.filter((x) => x >= de && x < de + 1).length), 0),
    menorIntervaloS: claroes.length > 1 ? arred(Math.min(...claroes.slice(1).map((x, k) => x - claroes[k])), 3) : null,
    limite: 'no máximo 3 em 1 s e 0,34 s ou mais entre eles',
  }
  console.log(`clarões de tela cheia medidos: ${claroesDeTelaCheia.quantos} (${claroes.join(', ') || 'nenhum'}) · máximo em 1 s: ${claroesDeTelaCheia.maximoEmUmSegundo} · menor intervalo: ${claroesDeTelaCheia.menorIntervaloS ?? '-'} s`)
  const medida = {
    cena: 'golpe/kirin',
    geradoEm: new Date().toISOString(),
    ateS: ate,
    fps: FPS,
    reduzirMovimento,
    gpu: r.gpu,
    webglPorSoftware: software,
    desenho: {
      largura,
      altura,
      repeticoes,
      pausaEntreQuadrosMs: pausaMs,
      p50Ms: arred(percentil(r.ms, 50)),
      p95Ms: arred(percentil(r.ms, 95)),
      maxMs: arred(Math.max(...r.ms)),
      metaP95Ms: META_P95_MS,
      porMeioSegundo: porTrecho,
    },
    luma: {
      media: arred(r.luma.reduce((a, b) => a + b, 0) / r.luma.length),
      maxima: arred(Math.max(...r.luma)),
      maiorSaltoForaDasJanelas: maiorSalto,
      saltoMax: SALTO_MAX,
      saltosAcimaDoLimite: saltosAcima,
      variacoesDeTelaCheiaForaDasJanelas: variacoesFora,
      janelasDeClarao: r.janelas,
      aCadaDecimoDeSegundo: r.luma.filter((_, i) => i % (FPS / 10) === 0).map((v) => arred(v, 1)),
    },
  }
  if (saida) {
    fs.mkdirSync(saida, { recursive: true })
    const nome = `quadros${reduzirMovimento ? '-reduzido' : ''}${pausaMs > 0 ? `-pausa${pausaMs}` : ''}${largura === LARGURA ? '' : `-${largura}x${altura}`}.json`
    fs.writeFileSync(path.join(saida, nome), `${JSON.stringify(medida, null, 2)}\n`)
  }
  const d = medida.desenho
  console.log(`GPU: ${r.gpu}${software ? ' (POR SOFTWARE)' : ''}`)
  console.log(`desenho em ${largura}x${altura}, ${quadros} quadros a ${FPS} fps, ${pausaMs > 0 ? `pausa de ${pausaMs} ms entre quadros, tempo cru` : `sem pausa, menor de ${repeticoes}`}: p50 ${d.p50Ms} ms · p95 ${d.p95Ms} ms · máx ${d.maxMs} ms (meta p95 ${META_P95_MS} ms)`)
  console.log(`por meio segundo (p50/máx): ${porTrecho.map((x) => `${x.deS}s ${x.p50}/${x.max}`).join(' · ')}`)
  console.log(`luma: média ${medida.luma.media} · máxima ${medida.luma.maxima} · maior salto fora das janelas ${maiorSalto.salto} em ${maiorSalto.t} s (limite ${SALTO_MAX})`)
  console.log(`saltos acima do limite: ${saltosAcima.length} · variações de tela cheia fora das janelas: ${variacoesFora.length} · janelas de clarão: ${r.janelas.length}`)
  const reprovou = software || d.p95Ms > META_P95_MS || saltosAcima.length > 0 || variacoesFora.length > 0
  process.exitCode = reprovou ? 1 : 0
}

principal().catch((e) => {
  console.error(`medir-quadros: ${e.message}`)
  process.exitCode = 1
})
