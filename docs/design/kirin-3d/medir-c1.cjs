// Mede a etapa C1 do Kirin 3D (o corpo na tela), sem gravar vídeo. Três provas, gravadas em medidas-c1.json:
//
//   B5a  De frente, em repouso, com uma câmera de prova SEM perspectiva enquadrada como o quadro de referência
//        (1280 px): quantos pontos do traço 2D (kirin/traco.json, um a cada pixel de caminho) têm pixel de linha
//        do quadro renderizado a até 4 px. Meta: 90% ou mais. "Pixel de linha" = quase branco (a borda do traço).
//   B5b  A 30° de giro: só as linhas, com e sem o teste de profundidade. A diferença é o que o corpo escondeu.
//        Meta: maior que zero (e o quadro tem de ler certo: olhe b5b-*-quadro.png).
//   Desempenho  Tempo de desenho por quadro em 1920x1080, no ritmo de 60 fps (pausa de 16 ms entre quadros, tempo
//        cru), na cena de teste inteira e no trecho mais perto da câmera. Meta: p95 até 20 ms nos dois.
//
// Rodar da raiz do repo:
//   node docs/design/kirin-3d/medir-c1.cjs --saida <pasta> [--gravacao <medidas.json do gravar-cena>]
//
// Adaptado de docs/design/kirin/medir-quadros.cjs (a 2D). Mesmo navegador e mesmas opções do
// scripts/gravar-cena.cjs (Edge headless, ANGLE D3D11, antialias ligado, gerenciamento de cor desligado). O tempo
// é o do desenho de verdade: ler 1 pixel espera a GPU terminar. Medir não é assistir.
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { pathToFileURL } = require('url')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const CLIENT = path.join(RAIZ, 'client')
const GOLPE = path.join(CLIENT, 'src', 'animacoes', 'golpe').split(path.sep).join('/')
const FPS = 60
const LARGURA = 1920
const ALTURA = 1080
const DURACAO_S = 10
const PAUSA_MS = 16
const META_P95_MS = 20
const META_DA_ADERENCIA = 0.9
const TOLERANCIA_PX = 4
const GIROS_DA_OCLUSAO = [0, 30, -30]
/** O trecho mais perto da câmera: o rugido sustentado (a cena de teste põe o Kirin mais perto ali). */
const PERTO_DE_S = 6.9
const PERTO_ATE_S = 7.9
const ARGS_DO_NAVEGADOR = ['--use-angle=d3d11', '--ignore-gpu-blocklist']

function acharModulo(nome) {
  for (const base of [path.join(CLIENT, 'node_modules'), path.join(RAIZ, 'node_modules')]) {
    const p = path.join(base, nome)
    if (fs.existsSync(p)) return p
  }
  throw new Error(`não achei ${nome} em client/node_modules nem em node_modules (rode npm install)`)
}

// Roda no navegador (vai como texto para o pacote).
function paginaDaMedida(THREE, cena, corpoMod, leitor, MODELO, TRACO) {
  THREE.ColorManagement.enabled = false
  const modelo = leitor.lerModeloDoKirin3d(MODELO)
  const VISUAL = { desenho: 1, corpo: 1, brilho: 1, tremor: 0.9, espessura: 1, olho: 1, brasa: 0.12, manchas: 2, raios: 0 }
  // A câmera e a altura do Kirin da cena de teste (kirin-3d.ts).
  const FOV = 30
  const ALTURA_DO_KIRIN = 6.4

  function montar(largura, altura, fundo) {
    const canvas = document.createElement('canvas')
    canvas.width = largura
    canvas.height = altura
    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
    renderer.setClearColor(fundo, 1)
    renderer.setPixelRatio(1)
    renderer.setSize(largura, altura, false)
    renderer.debug.onShaderError = (gl, programa, vertice, fragmento) => {
      throw new Error(`shader não compilou: ${gl.getProgramInfoLog(programa)} | ${gl.getShaderInfoLog(vertice)} | ${gl.getShaderInfoLog(fragmento)}`)
    }
    return { canvas, renderer, gl: renderer.getContext() }
  }
  function nomeDaGpu(gl) {
    const ext = gl.getExtension('WEBGL_debug_renderer_info')
    return String(ext ? gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER))
  }
  function lerTela(g) {
    const pixels = new Uint8Array(g.canvas.width * g.canvas.height * 4)
    g.gl.readPixels(0, 0, g.canvas.width, g.canvas.height, g.gl.RGBA, g.gl.UNSIGNED_BYTE, pixels)
    return pixels
  }

  /** B5a: o traço 2D contra o quadro renderizado de frente, sem perspectiva, no enquadramento da referência. */
  function aderencia({ toleranciaPx, tremor }) {
    const o = TRACO.origem
    const W = o.larguraPx
    const H = o.alturaDaImagemPx
    const h = o.alturaPx
    const [cx, cy] = o.centroPx
    const g = montar(W, H, 0x070d22)
    const scene = new THREE.Scene()
    const corpo = corpoMod.criarCorpoDoKirin3d(THREE, modelo, { reduzirMovimento: false })
    scene.add(corpo.grupo)
    // Uma altura de Kirin = h pixels, com o centro do traço no pixel (cx, cy) contado de cima.
    const camera = new THREE.OrthographicCamera(-cx / h, (W - cx) / h, cy / h, -(H - cy) / h, 0.1, 20)
    camera.position.set(0, 0, 5)
    corpo.atualizar({ angulos: {}, posicao: [0, 0, 0], giro: [0, 0, 0], escala: 1 }, { ...VISUAL, tremor }, 2)
    g.renderer.render(scene, camera)
    const pixels = lerTela(g)
    const linha = new Uint8Array(W * H)
    let pixelsDeLinha = 0
    for (let i = 0; i < W * H; i++) {
      // Quase branco: a borda do traço (#F4FFFF). O corpo, o halo e a borda de fresnel são azuis ou cianos (vermelho baixo).
      if (pixels[i * 4] > 200 && pixels[i * 4 + 1] > 228 && pixels[i * 4 + 2] > 228) {
        linha[i] = 1
        pixelsDeLinha++
      }
    }
    const raio = Math.ceil(toleranciaPx)
    const temLinhaPerto = (x, yDeCima) => {
      const xi = Math.round(x)
      const yi = Math.round(H - 1 - yDeCima)
      for (let dy = -raio; dy <= raio; dy++) {
        for (let dx = -raio; dx <= raio; dx++) {
          if (dx * dx + dy * dy > toleranciaPx * toleranciaPx) continue
          const a = xi + dx
          const b = yi + dy
          if (a < 0 || b < 0 || a >= W || b >= H) continue
          if (linha[b * W + a]) return true
        }
      }
      return false
    }
    let vertices = 0
    let verticesPerto = 0
    let amostras = 0
    let amostrasPerto = 0
    for (const t of TRACO.tracos) {
      const n = t.pontos.length / 2
      for (let i = 0; i < n; i++) {
        const x = cx + t.pontos[2 * i] * h
        const y = cy - t.pontos[2 * i + 1] * h
        vertices++
        if (temLinhaPerto(x, y)) verticesPerto++
        if (i + 1 >= n) continue
        // Um ponto a cada pixel de caminho até o vértice seguinte.
        const x2 = cx + t.pontos[2 * i + 2] * h
        const y2 = cy - t.pontos[2 * i + 3] * h
        const passos = Math.max(1, Math.ceil(Math.hypot(x2 - x, y2 - y)))
        for (let k = 0; k < passos; k++) {
          amostras++
          if (temLinhaPerto(x + ((x2 - x) * k) / passos, y + ((y2 - y) * k) / passos)) amostrasPerto++
        }
      }
    }
    const png = g.canvas.toDataURL('image/png')
    corpo.descartar()
    g.renderer.dispose()
    return { largura: W, altura: H, tremor, toleranciaPx, pixelsDeLinha, vertices, verticesPerto, amostras, amostrasPerto, png }
  }

  /** B5b: só as linhas, com e sem o corpo na profundidade, num giro dado. */
  function oclusao({ giroGraus, largura, altura }) {
    const g = montar(largura, altura, 0x000000)
    const scene = new THREE.Scene()
    const corpo = corpoMod.criarCorpoDoKirin3d(THREE, modelo, { reduzirMovimento: false })
    scene.add(corpo.grupo)
    const camera = new THREE.PerspectiveCamera(FOV, largura / altura, 0.5, 120)
    camera.position.set(0, 0, 5 / Math.tan((FOV * Math.PI) / 360))
    // Sem tremor: as duas contagens têm de ser do mesmo traço, parado.
    corpo.atualizar({ angulos: {}, posicao: [0, 0, 0], giro: [0, (giroGraus * Math.PI) / 180, 0], escala: ALTURA_DO_KIRIN }, { ...VISUAL, tremor: 0 }, 2)
    const so = (nomes) => {
      for (const nome of corpoMod.MALHAS_DO_CORPO_DO_KIRIN_3D) corpo.grupo.getObjectByName(nome).visible = nomes.includes(nome)
    }
    const acesos = () => {
      g.renderer.render(scene, camera)
      const pixels = lerTela(g)
      let conta = 0
      for (let i = 0; i < pixels.length; i += 4) if (Math.max(pixels[i], pixels[i + 1], pixels[i + 2]) > 60) conta++
      return conta
    }
    so(['profundidade', 'corpo', 'aura', 'linhas', 'brasa', 'olho'])
    g.renderer.render(scene, camera)
    const quadro = g.canvas.toDataURL('image/png')
    so(['profundidade', 'linhas'])
    const comProfundidade = acesos()
    const comPng = g.canvas.toDataURL('image/png')
    so(['linhas'])
    const semProfundidade = acesos()
    const semPng = g.canvas.toDataURL('image/png')
    corpo.descartar()
    g.renderer.dispose()
    return { giroGraus, pixelsDeLinhaComProfundidade: comProfundidade, pixelsDeLinhaSemProfundidade: semProfundidade, quadro, comPng, semPng }
  }

  /** Tempo de desenho da cena de teste, quadro a quadro, com a placa descansando entre um e outro como num app. */
  async function desempenho({ largura, altura, fps, duracaoS, pausaMs, pertoDe, pertoAte, voltasDePerto }) {
    const g = montar(largura, altura, 0x000000)
    const viva = cena.default(THREE, { reduzirMovimento: false })
    viva.ajustarTela(largura / altura)
    viva.atualizar(5)
    await g.renderer.compileAsync(viva.scene, viva.camera).catch(() => undefined)
    const pixel = new Uint8Array(4)
    const desenhar = (t) => {
      const inicio = performance.now()
      viva.atualizar(t)
      g.renderer.render(viva.scene, viva.camera)
      g.gl.readPixels(0, 0, 1, 1, g.gl.RGBA, g.gl.UNSIGNED_BYTE, pixel)
      return performance.now() - inicio
    }
    const pausa = () => new Promise((ok) => setTimeout(ok, pausaMs))
    // O primeiro desenho paga a subida das geometrias e das texturas (os programas já compilaram): é o maior quadro
    // de uma gravação. Fica medido à parte, com o segundo ao lado para comparar.
    const primeiroQuadroMs = desenhar(0)
    const segundoQuadroMs = desenhar(0)
    // Aquece o resto.
    for (const t of [0.5, 2, 3.5, 5, 7.3]) desenhar(t)
    const ms = []
    const quadros = Math.round(duracaoS * fps)
    for (let i = 0; i < quadros; i++) {
      ms.push(desenhar(i / fps))
      await pausa()
    }
    const perto = []
    for (let volta = 0; volta < voltasDePerto; volta++) {
      for (let t = pertoDe; t < pertoAte - 1e-9; t += 1 / fps) {
        perto.push(desenhar(t))
        await pausa()
      }
    }
    const gpu = nomeDaGpu(g.gl)
    viva.descartar()
    g.renderer.dispose()
    return { gpu, ms, perto, primeiroQuadroMs, segundoQuadroMs }
  }

  window.__medida = { aderencia, oclusao, desempenho }
}

function percentil(valores, p) {
  const ordenados = [...valores].sort((a, b) => a - b)
  return ordenados[Math.min(ordenados.length - 1, Math.max(0, Math.ceil((p / 100) * ordenados.length) - 1))]
}
const arred = (v, casas = 2) => Math.round(v * 10 ** casas) / 10 ** casas
const png = (dados) => Buffer.from(dados.split(',')[1], 'base64')

async function principal() {
  const args = process.argv.slice(2)
  const valor = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined)
  const saida = valor('--saida')
  if (!saida) throw new Error('--saida pede a pasta das medidas')
  const gravacao = valor('--gravacao')

  const esbuild = require(acharModulo('esbuild'))
  const pacote = esbuild.buildSync({
    stdin: {
      contents: [
        `import * as THREE from 'three'`,
        `import * as cena from ${JSON.stringify(`${GOLPE}/kirin-3d.ts`)}`,
        `import * as corpoMod from ${JSON.stringify(`${GOLPE}/_corpoDoKirin3d.ts`)}`,
        `import * as leitor from ${JSON.stringify(`${GOLPE}/_modeloDoKirin3d.ts`)}`,
        `import MODELO from ${JSON.stringify(`${GOLPE}/kirin-3d/modelo.json`)}`,
        `import TRACO from ${JSON.stringify(`${GOLPE}/kirin/traco.json`)}`,
        `;(${paginaDaMedida.toString()})(THREE, cena, corpoMod, leitor, MODELO, TRACO)`,
      ].join('\n'),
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
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kirin3d-medida-'))
  fs.writeFileSync(path.join(pasta, 'medida.js'), pacote.outputFiles[0].text)
  fs.writeFileSync(path.join(pasta, 'index.html'), '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>medir-c1</title><link rel="icon" href="data:,"></head><body style="margin:0;background:#000"><script src="./medida.js"></script></body></html>\n')

  const { chromium } = require(acharModulo('playwright'))
  let navegador
  for (const channel of ['msedge', 'chrome']) {
    navegador = await chromium.launch({ channel, headless: true, args: ARGS_DO_NAVEGADOR }).catch(() => undefined)
    if (navegador) break
  }
  if (!navegador) throw new Error('não abri o Edge nem o Chrome')
  let aderencias
  let oclusoes
  let tempos
  try {
    const pagina = await navegador.newPage({ viewport: { width: 640, height: 360 } })
    const erros = []
    pagina.on('pageerror', (e) => erros.push(e.message))
    pagina.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
    await pagina.goto(pathToFileURL(path.join(pasta, 'index.html')).href)
    await pagina.waitForFunction(() => window.__medida !== undefined, null, { timeout: 60000 })
    const rodar = (funcao, o) =>
      pagina.evaluate(([nome, opcoes]) => window.__medida[nome](opcoes), [funcao, o]).catch((e) => {
        throw new Error(`${funcao}: ${e.message.split('\n')[0]}${erros.length ? ` (console: ${erros.join(' | ').slice(0, 2000)})` : ''}`)
      })
    aderencias = []
    for (const tremor of [0.9, 0]) aderencias.push(await rodar('aderencia', { toleranciaPx: TOLERANCIA_PX, tremor }))
    oclusoes = []
    for (const giroGraus of GIROS_DA_OCLUSAO) oclusoes.push(await rodar('oclusao', { giroGraus, largura: LARGURA, altura: ALTURA }))
    tempos = await rodar('desempenho', { largura: LARGURA, altura: ALTURA, fps: FPS, duracaoS: DURACAO_S, pausaMs: PAUSA_MS, pertoDe: PERTO_DE_S, pertoAte: PERTO_ATE_S, voltasDePerto: 3 })
    if (erros.length) throw new Error(`a página reclamou: ${erros.join(' | ').slice(0, 3000)}`)
  } finally {
    await navegador.close()
    fs.rmSync(pasta, { recursive: true, force: true })
  }

  fs.mkdirSync(saida, { recursive: true })
  const b5a = aderencias.map((a) => {
    const nome = `b5a-frente-sem-perspectiva${a.tremor > 0 ? '' : '-sem-tremor'}.png`
    fs.writeFileSync(path.join(saida, nome), png(a.png))
    return {
      quadro: nome,
      tremor: a.tremor,
      toleranciaPx: a.toleranciaPx,
      pixelsDeLinha: a.pixelsDeLinha,
      pontosDoTraco: a.amostras,
      pontosComLinhaPerto: a.amostrasPerto,
      fracao: arred(a.amostrasPerto / a.amostras, 4),
      vertices: a.vertices,
      verticesComLinhaPerto: a.verticesPerto,
      fracaoDosVertices: arred(a.verticesPerto / a.vertices, 4),
    }
  })
  const b5b = oclusoes.map((o) => {
    const base = `b5b-giro${o.giroGraus}`
    fs.writeFileSync(path.join(saida, `${base}-quadro.png`), png(o.quadro))
    fs.writeFileSync(path.join(saida, `${base}-linhas-com-profundidade.png`), png(o.comPng))
    fs.writeFileSync(path.join(saida, `${base}-linhas-sem-profundidade.png`), png(o.semPng))
    return {
      giroGraus: o.giroGraus,
      pixelsDeLinhaComProfundidade: o.pixelsDeLinhaComProfundidade,
      pixelsDeLinhaSemProfundidade: o.pixelsDeLinhaSemProfundidade,
      fracaoEscondidaPeloCorpo: arred(1 - o.pixelsDeLinhaComProfundidade / o.pixelsDeLinhaSemProfundidade, 4),
      quadros: [`${base}-quadro.png`, `${base}-linhas-com-profundidade.png`, `${base}-linhas-sem-profundidade.png`],
    }
  })
  const resumo = (ms) => ({ quadros: ms.length, p50Ms: arred(percentil(ms, 50)), p95Ms: arred(percentil(ms, 95)), maxMs: arred(Math.max(...ms)) })
  const porMeioSegundo = []
  for (let de = 0; de < tempos.ms.length; de += FPS / 2) {
    const fatia = tempos.ms.slice(de, de + FPS / 2)
    porMeioSegundo.push({ deS: de / FPS, p50: arred(percentil(fatia, 50)), max: arred(Math.max(...fatia)) })
  }
  const software = /swiftshader|llvmpipe|softpipe|software|basic render/i.test(tempos.gpu)
  let doGravador = null
  if (gravacao && fs.existsSync(gravacao)) {
    const m = JSON.parse(fs.readFileSync(gravacao, 'utf8'))
    doGravador = { arquivo: path.resolve(gravacao).split(path.sep).join('/'), gpu: m.gpu, webglPorSoftware: m.webglPorSoftware, renderPorQuadroMs: m.renderPorQuadroMs, opcoes: m.opcoes }
  }
  const comTremor = b5a.find((a) => a.tremor > 0)
  const a30 = b5b.filter((o) => o.giroGraus !== 0)
  const medidas = {
    cena: 'golpe/kirin-3d',
    etapa: 'C1',
    geradoEm: new Date().toISOString(),
    gpu: tempos.gpu,
    webglPorSoftware: software,
    b5a: { meta: `${META_DA_ADERENCIA * 100}% dos pontos do traço 2D a até ${TOLERANCIA_PX} px de pixel de linha (1280 px, de frente, sem perspectiva)`, passou: comTremor.fracao >= META_DA_ADERENCIA, medidas: b5a },
    b5b: { meta: 'a 30° de giro o corpo esconde linhas (fração maior que zero) e o quadro lê certo', passou: a30.every((o) => o.fracaoEscondidaPeloCorpo > 0), medidas: b5b },
    desempenho: {
      meta: `p95 até ${META_P95_MS} ms em ${LARGURA}x${ALTURA}, no ritmo de ${FPS} fps`,
      largura: LARGURA,
      altura: ALTURA,
      pausaEntreQuadrosMs: PAUSA_MS,
      primeiroQuadroDepoisDeCompilarMs: arred(tempos.primeiroQuadroMs),
      segundoQuadroMs: arred(tempos.segundoQuadroMs),
      cenaInteira: resumo(tempos.ms),
      maisPertoDaCamera: { deS: PERTO_DE_S, ateS: PERTO_ATE_S, ...resumo(tempos.perto) },
      porMeioSegundo,
      passou: percentil(tempos.ms, 95) <= META_P95_MS && percentil(tempos.perto, 95) <= META_P95_MS,
    },
    gravador: doGravador,
  }
  fs.writeFileSync(path.join(saida, 'medidas-c1.json'), `${JSON.stringify(medidas, null, 2)}\n`)

  console.log(`GPU: ${tempos.gpu}${software ? ' (POR SOFTWARE)' : ''}`)
  for (const a of b5a) console.log(`B5a (tremor ${a.tremor}): ${a.pontosComLinhaPerto}/${a.pontosDoTraco} pontos do traço 2D a até ${a.toleranciaPx} px de linha = ${(a.fracao * 100).toFixed(1)}% (vértices: ${(a.fracaoDosVertices * 100).toFixed(1)}%) · ${a.pixelsDeLinha} pixels de linha`)
  for (const o of b5b) console.log(`B5b (giro ${o.giroGraus}°): ${o.pixelsDeLinhaComProfundidade} pixels de linha com o corpo na frente, ${o.pixelsDeLinhaSemProfundidade} sem = ${(o.fracaoEscondidaPeloCorpo * 100).toFixed(1)}% escondido`)
  const d = medidas.desempenho
  console.log(`desempenho ${LARGURA}x${ALTURA}, pausa de ${PAUSA_MS} ms: cena inteira p50 ${d.cenaInteira.p50Ms} · p95 ${d.cenaInteira.p95Ms} · máx ${d.cenaInteira.maxMs} ms | mais perto (${PERTO_DE_S} a ${PERTO_ATE_S} s) p50 ${d.maisPertoDaCamera.p50Ms} · p95 ${d.maisPertoDaCamera.p95Ms} · máx ${d.maisPertoDaCamera.maxMs} ms (meta p95 ${META_P95_MS})`)
  if (doGravador) console.log(`gravador: webglPorSoftware ${doGravador.webglPorSoftware} · ${doGravador.gpu}`)
  console.log(path.join(saida, 'medidas-c1.json'))
  process.exitCode = software || !medidas.b5a.passou || !medidas.b5b.passou || !d.passou ? 1 : 0
}

principal().catch((e) => {
  console.error(`medir-c1: ${e.message}`)
  process.exitCode = 1
})
