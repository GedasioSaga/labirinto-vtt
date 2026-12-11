// Gera a logo parada da forja a partir do MESMO desenho da cena animada
// (client/src/animacoes/logo/forja-bandana.ts: caminhoDaBigorna e caminhoDoMartelo):
//   forja.svg  viewBox quadrado, bigorna de perfil e o martelo erguido sobre ela, uma cor (preto)
//   forja.png  1024 x 1024, fundo transparente, renderizado no Edge pelo Playwright
// e copia os dois para %USERPROFILE%\Animações\logo\.
// Rodar da raiz do repo: node docs/design/logo-forja/desenhar.cjs [--folha <arquivo.png>]
// --folha grava também uma folha de conferência (560, 128, 64 e 32 px, fundo claro e laranja).
// O desenhar.cjs da bandana (docs/design/logo-bandana/) usa lerDesenho e renderizar daqui.
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')
const vm = require('vm')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const MODULO = path.join(RAIZ, 'client', 'src', 'animacoes', 'logo', 'forja-bandana.ts').split(path.sep).join('/')
const COPIA = path.join(os.homedir(), 'Animações', 'logo')

/** Lê do módulo da cena os caminhos e as medidas do desenho (esbuild + vm, sem DOM). */
function lerDesenho() {
  const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))
  const nomes = [
    'caminhoDaBigorna',
    'caminhoDoMartelo',
    'caminhoDaFaixa',
    'caminhoDaCruz',
    'caminhoDasDobras',
    'VIEWBOX_DA_FORJA',
    'VIEWBOX_DA_BANDANA',
    'COR_DA_MARCA',
    'PIVO_DO_MARTELO',
    'ANGULO_DA_LOGO_GRAUS',
    'FOLGA_DA_CRUZ',
    'LARGURA_DA_DOBRA',
  ]
  const pacote = esbuild.buildSync({
    stdin: { contents: `export { ${nomes.join(', ')} } from '${MODULO}'`, resolveDir: RAIZ, sourcefile: 'entrada.js', loader: 'js' },
    bundle: true,
    format: 'iife',
    globalName: 'Forja',
    target: 'es2020',
    write: false,
  })
  const contexto = {}
  vm.runInNewContext(`${pacote.outputFiles[0].text};this.Forja = Forja`, contexto)
  return contexto.Forja
}

const montarSvg = (f) => {
  const [px, py] = f.PIVO_DO_MARTELO
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${f.VIEWBOX_DA_FORJA}" role="img" aria-label="Martelo de forja erguido sobre uma bigorna">
  <title>Forja: martelo e bigorna</title>
  <path fill="${f.COR_DA_MARCA}" d="${f.caminhoDaBigorna()}"/>
  <path fill="${f.COR_DA_MARCA}" transform="rotate(${f.ANGULO_DA_LOGO_GRAUS} ${px} ${py})" d="${f.caminhoDoMartelo()}"/>
</svg>
`
}

/** Renderiza `svg` em `png` (1024, fundo transparente) e, com `folha`, a folha de conferência. */
async function renderizar(svg, png, folha) {
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge' })
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1024, height: 1024 } })
    const uri = 'data:image/svg+xml;base64,' + Buffer.from(svg).toString('base64')
    await pagina.setContent(`<body style="margin:0;background:transparent"><img src="${uri}" width="1024" height="1024" style="display:block"></body>`)
    await pagina.locator('img').evaluate((img) => img.decode())
    await pagina.screenshot({ path: png, omitBackground: true, clip: { x: 0, y: 0, width: 1024, height: 1024 } })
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

/** Grava `<nome>.svg` e `<nome>.png` em `pasta` e copia os dois para %USERPROFILE%\Animações\logo\. */
async function gravar(pasta, nome, svg) {
  const iFolha = process.argv.indexOf('--folha')
  const folha = iFolha > 0 ? path.resolve(process.argv[iFolha + 1]) : null
  fs.writeFileSync(path.join(pasta, `${nome}.svg`), svg)
  await renderizar(svg, path.join(pasta, `${nome}.png`), folha)
  fs.mkdirSync(COPIA, { recursive: true })
  for (const arquivo of [`${nome}.svg`, `${nome}.png`]) fs.copyFileSync(path.join(pasta, arquivo), path.join(COPIA, arquivo))
  console.log(`${nome}.svg: ${(Buffer.byteLength(svg) / 1024).toFixed(1)} KB · ${nome}.png: ${(fs.statSync(path.join(pasta, `${nome}.png`)).size / 1024).toFixed(1)} KB · copiados para ${COPIA}`)
}

module.exports = { lerDesenho, renderizar, gravar }

if (require.main === module) {
  gravar(PASTA, 'forja', montarSvg(lerDesenho())).catch((erro) => {
    console.error(erro)
    process.exit(1)
  })
}
