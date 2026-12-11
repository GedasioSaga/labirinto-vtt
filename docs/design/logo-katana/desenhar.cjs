// Gera a logo parada da katana a partir do MESMO desenho da cena animada
// (client/src/animacoes/logo/katana-em-chamas.ts: caminhoDaKatana e caminhoDaFlecha):
//   katana.svg  viewBox quadrado, katana e flecha de fogo cruzadas em X, uma cor (preto),
//               a katana recortada em volta da flecha por uma máscara (a folga do cruzamento)
//   katana.png  1024 x 1024, fundo transparente, renderizado no Edge pelo Playwright
// e copia os dois para %USERPROFILE%\Animações\logo\.
// Rodar da raiz do repo: node docs/design/logo-katana/desenhar.cjs [--folha <arquivo.png>]
// --folha grava também uma folha de conferência (1024, 128, 64 e 32 px, fundo claro e escuro).
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const vm = require('vm')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const MODULO = path.join(RAIZ, 'client', 'src', 'animacoes', 'logo', 'katana-em-chamas.ts').split(path.sep).join('/')
const COPIA = path.join(os.homedir(), 'Animações', 'logo')

function lerDesenho() {
  const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))
  const pacote = esbuild.buildSync({
    stdin: { contents: `export { caminhoDaKatana, caminhoDaFlecha, VIEWBOX_DA_KATANA, COR_DA_KATANA, FOLGA_DO_CRUZAMENTO } from '${MODULO}'`, resolveDir: RAIZ, sourcefile: 'entrada.js', loader: 'js' },
    bundle: true,
    format: 'iife',
    globalName: 'Katana',
    target: 'es2020',
    write: false,
  })
  const contexto = {}
  vm.runInNewContext(`${pacote.outputFiles[0].text};this.Katana = Katana`, contexto)
  const k = contexto.Katana
  return { katana: k.caminhoDaKatana(), flecha: k.caminhoDaFlecha(), viewBox: k.VIEWBOX_DA_KATANA, cor: k.COR_DA_KATANA, folga: k.FOLGA_DO_CRUZAMENTO }
}

// A flecha passa na frente: a máscara apaga a katana na forma da flecha alargada pela folga.
const montarSvg = ({ katana, flecha, viewBox, cor, folga }) => {
  const [x, y, w, h] = viewBox.split(' ')
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" role="img" aria-label="Katana cruzada com uma flecha de fogo">
  <title>Katana e flecha de fogo</title>
  <defs>
    <mask id="folga" maskUnits="userSpaceOnUse" x="${x}" y="${y}" width="${w}" height="${h}">
      <rect x="${x}" y="${y}" width="${w}" height="${h}" fill="#fff"/>
      <path fill="#000" stroke="#000" stroke-width="${2 * folga}" stroke-linejoin="round" d="${flecha}"/>
    </mask>
  </defs>
  <path fill="${cor}" fill-rule="evenodd" mask="url(#folga)" d="${katana}"/>
  <path fill="${cor}" d="${flecha}"/>
</svg>
`
}

async function renderizar(svg, folha) {
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge' })
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1024, height: 1024 } })
    const uri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
    await pagina.setContent(`<body style="margin:0;background:transparent"><img src="${uri}" width="1024" height="1024" style="display:block"></body>`)
    await pagina.locator('img').evaluate((img) => img.decode())
    await pagina.screenshot({ path: path.join(PASTA, 'katana.png'), omitBackground: true, clip: { x: 0, y: 0, width: 1024, height: 1024 } })
    if (folha) {
      await pagina.setViewportSize({ width: 1460, height: 760 })
      const img = (lado, fundo) => `<img src="${uri}" width="${lado}" height="${lado}" style="background:${fundo}">`
      await pagina.setContent(`<body style="margin:0;padding:12px;display:flex;gap:12px;align-items:flex-start;background:#777">
        ${img(560, '#f2efe8')}${img(560, '#e0592a')}
        <div style="display:flex;flex-direction:column;gap:10px">${img(128, '#f2efe8')}${img(64, '#f2efe8')}${img(32, '#f2efe8')}${img(64, '#e0592a')}</div></body>`)
      await pagina.waitForFunction(() => [...document.images].every((i) => i.complete))
      await pagina.screenshot({ path: folha })
    }
  } finally {
    await navegador.close()
  }
}

async function main() {
  const iFolha = process.argv.indexOf('--folha')
  const folha = iFolha > 0 ? path.resolve(process.argv[iFolha + 1]) : null
  const desenho = lerDesenho()
  const svg = montarSvg(desenho)
  fs.writeFileSync(path.join(PASTA, 'katana.svg'), svg)
  await renderizar(svg, folha)
  fs.mkdirSync(COPIA, { recursive: true })
  for (const nome of ['katana.svg', 'katana.png']) fs.copyFileSync(path.join(PASTA, nome), path.join(COPIA, nome))
  console.log(`katana.svg: ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB · katana.png: ${(fs.statSync(path.join(PASTA, 'katana.png')).size / 1024).toFixed(1)} KB · copiados para ${COPIA}`)
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
