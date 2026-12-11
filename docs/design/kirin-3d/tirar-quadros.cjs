// Tira quadros soltos da cena de teste do Kirin 3D em PNG, sem gravar vídeo: para olhar um instante exato
// (o giro de 40°, o ponto mais perto da câmera, a boca aberta).
//
// Rodar da raiz do repo:
//   node docs/design/kirin-3d/tirar-quadros.cjs --tempos 1.5,2.067,7.3 --saida <pasta> [--largura 1920] [--altura 1080]
//        [--reduzir-movimento] [--folha 3]
//
// --folha N grava também folha.png: todos os quadros numa imagem só, em N colunas, com o tempo embaixo de cada um.
//
// Adaptado de docs/design/kirin/tirar-quadros.cjs (a 2D). Mesmo navegador e mesmas opções do
// scripts/gravar-cena.cjs (Edge headless, ANGLE D3D11, antialias ligado, gerenciamento de cor desligado). O PNG
// é o quadro cru da cena, sem a cortina do fade (o fade vai no nome do arquivo quando não é 0). Erro de shader
// derruba o script: aparece aqui, não numa tela preta.
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const { pathToFileURL } = require('url')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const CLIENT = path.join(RAIZ, 'client')
const CENA = path.join(CLIENT, 'src', 'animacoes', 'golpe', 'kirin-3d.ts').split(path.sep).join('/')
const DURACAO_S = 10
const ARGS_DO_NAVEGADOR = ['--use-angle=d3d11', '--ignore-gpu-blocklist']

function acharModulo(nome) {
  for (const base of [path.join(CLIENT, 'node_modules'), path.join(RAIZ, 'node_modules')]) {
    const p = path.join(base, nome)
    if (fs.existsSync(p)) return p
  }
  throw new Error(`não achei ${nome} em client/node_modules nem em node_modules (rode npm install)`)
}

// Roda no navegador (vai como texto para o pacote).
function paginaDosQuadros(THREE, modulo) {
  THREE.ColorManagement.enabled = false
  window.__quadros = {
    async tirar({ largura, altura, tempos, reduzirMovimento, folha }) {
      const canvas = document.createElement('canvas')
      canvas.width = largura
      canvas.height = altura
      const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true })
      renderer.setClearColor(0x000000, 1)
      renderer.setPixelRatio(1)
      renderer.setSize(largura, altura, false)
      // Erro de shader vira erro do script (o three só escreve no console).
      renderer.debug.onShaderError = (gl, programa, vertice, fragmento) => {
        throw new Error(`shader não compilou: ${gl.getProgramInfoLog(programa)} | ${gl.getShaderInfoLog(vertice)} | ${gl.getShaderInfoLog(fragmento)}`)
      }
      const cena = modulo.default(THREE, { reduzirMovimento })
      cena.ajustarTela(largura / altura)
      const quadros = []
      const ladrilho = { largura: 640, altura: Math.round((640 * altura) / largura), legenda: 26 }
      const colunas = Math.max(1, folha)
      const papel = document.createElement('canvas')
      papel.width = ladrilho.largura * colunas
      papel.height = (ladrilho.altura + ladrilho.legenda) * Math.ceil(tempos.length / colunas)
      const tinta = papel.getContext('2d')
      tinta.fillStyle = '#000'
      tinta.fillRect(0, 0, papel.width, papel.height)
      tinta.font = '18px sans-serif'
      tinta.textAlign = 'center'
      tinta.fillStyle = '#fff'
      for (const [indice, t] of tempos.entries()) {
        const { fade } = cena.atualizar(t)
        renderer.render(cena.scene, cena.camera)
        if (folha > 0) {
          const x = (indice % colunas) * ladrilho.largura
          const y = Math.floor(indice / colunas) * (ladrilho.altura + ladrilho.legenda)
          tinta.drawImage(canvas, x, y, ladrilho.largura, ladrilho.altura)
          tinta.fillText(`${t.toFixed(3)} s`, x + ladrilho.largura / 2, y + ladrilho.altura + 19)
        }
        quadros.push({ t, fade, png: canvas.toDataURL('image/png') })
      }
      cena.descartar()
      renderer.dispose()
      return { quadros, folha: folha > 0 ? papel.toDataURL('image/png') : null }
    },
  }
}

async function principal() {
  const args = process.argv.slice(2)
  const valor = (flag) => (args.includes(flag) ? args[args.indexOf(flag) + 1] : undefined)
  const tempos = String(valor('--tempos') ?? '').split(',').filter(Boolean).map(Number)
  if (!tempos.length || tempos.some((t) => !(t >= 0 && t <= DURACAO_S))) throw new Error(`--tempos pede segundos entre 0 e ${DURACAO_S}, separados por vírgula`)
  const saida = valor('--saida')
  if (!saida) throw new Error('--saida pede a pasta dos PNG')
  const largura = Number(valor('--largura') ?? 1920)
  const altura = Number(valor('--altura') ?? 1080)
  if (!(largura >= 16 && largura <= 7680 && altura >= 16 && altura <= 4320)) throw new Error('--largura/--altura fora do que o WebGL desenha')
  const folha = Number(valor('--folha') ?? 0)
  if (!(Number.isInteger(folha) && folha >= 0 && folha <= 8)) throw new Error('--folha pede o número de colunas, de 1 a 8')
  const reduzirMovimento = args.includes('--reduzir-movimento')

  const esbuild = require(acharModulo('esbuild'))
  const pacote = esbuild.buildSync({
    stdin: {
      contents: [`import * as THREE from 'three'`, `import * as modulo from ${JSON.stringify(CENA)}`, `;(${paginaDosQuadros.toString()})(THREE, modulo)`].join('\n'),
      resolveDir: CLIENT,
      sourcefile: 'quadros.js',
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
  const pasta = fs.mkdtempSync(path.join(os.tmpdir(), 'kirin3d-quadros-'))
  fs.writeFileSync(path.join(pasta, 'quadros.js'), pacote.outputFiles[0].text)
  fs.writeFileSync(path.join(pasta, 'index.html'), '<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>tirar-quadros</title><link rel="icon" href="data:,"></head><body style="margin:0;background:#000"><script src="./quadros.js"></script></body></html>\n')

  const { chromium } = require(acharModulo('playwright'))
  let navegador
  for (const channel of ['msedge', 'chrome']) {
    navegador = await chromium.launch({ channel, headless: true, args: ARGS_DO_NAVEGADOR }).catch(() => undefined)
    if (navegador) break
  }
  if (!navegador) throw new Error('não abri o Edge nem o Chrome')
  let resultado
  try {
    const pagina = await navegador.newPage({ viewport: { width: 640, height: 360 } })
    const erros = []
    pagina.on('pageerror', (e) => erros.push(e.message))
    pagina.on('console', (m) => m.type() === 'error' && erros.push(m.text()))
    await pagina.goto(pathToFileURL(path.join(pasta, 'index.html')).href)
    await pagina.waitForFunction(() => window.__quadros !== undefined, null, { timeout: 60000 }).catch(() => {
      throw new Error(`a página não montou: ${erros.join(' | ').slice(0, 3000) || 'sem erro no console'}`)
    })
    resultado = await pagina.evaluate((o) => window.__quadros.tirar(o), { largura, altura, tempos, reduzirMovimento, folha }).catch((e) => {
      throw new Error(`${e.message.split('\n')[0]}${erros.length ? ` (console: ${erros.join(' | ').slice(0, 3000)})` : ''}`)
    })
    if (erros.length) throw new Error(`a página reclamou: ${erros.join(' | ').slice(0, 3000)}`)
  } finally {
    await navegador.close()
    fs.rmSync(pasta, { recursive: true, force: true })
  }

  const png = (dados) => Buffer.from(dados.split(',')[1], 'base64')
  fs.mkdirSync(saida, { recursive: true })
  for (const q of resultado.quadros) {
    const nome = `t-${q.t.toFixed(3).padStart(6, '0')}${reduzirMovimento ? '-reduzido' : ''}${q.fade > 0.001 ? `-fade${Math.round(q.fade * 100)}` : ''}.png`
    fs.writeFileSync(path.join(saida, nome), png(q.png))
    console.log(path.join(saida, nome))
  }
  if (resultado.folha) {
    fs.writeFileSync(path.join(saida, 'folha.png'), png(resultado.folha))
    console.log(path.join(saida, 'folha.png'))
  }
}

principal().catch((e) => {
  console.error(`tirar-quadros: ${e.message}`)
  process.exitCode = 1
})
