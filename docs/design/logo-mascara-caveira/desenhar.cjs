// Gera os desenhos parados da logo máscara e caveira a partir do MESMO desenho da cena animada
// (client/src/animacoes/logo/mascara-caveira.ts):
//   mascara.svg, pa.svg, caveira.svg   vetor puro (só caminhos, sem imagem embutida): corpo #120a18
//                                      (a caveira em tinta #050308 com dentes e brilhos brancos) e fio violeta
//   <nome>.png, <nome>-2048.png        1024 e 2048 px, fundo transparente, com o brilho violeta da borda
// Os PNG são o SVG rasterizado no Edge (Playwright) com um drop-shadow violeta por fora da silhueta:
// o interior nunca clareia, como na cena. Copia tudo para %USERPROFILE%\Animações\logo\ como
// mascara-caveira-<nome>.*.
// Rodar da raiz do repo: node docs/design/logo-mascara-caveira/desenhar.cjs [--folha <arquivo.png>]
//   --folha  grava uma folha de conferência (cada desenho em 480, 128, 64 e 32 px, no preto)
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const MODULO = path.join(RAIZ, 'client', 'src', 'animacoes', 'logo', 'mascara-caveira.ts').split(path.sep).join('/')
const COPIA = path.join(os.homedir(), 'Animações', 'logo')
const DESENHOS = ['mascara', 'pa', 'caveira']
/** Raio do brilho violeta, em fração do lado do PNG. */
const BRILHO = 0.014

function empacotar() {
  const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))
  const pacote = esbuild.buildSync({
    stdin: {
      contents: `export { mascaraSvg, paSvg, caveiraSvg } from '${MODULO}'`,
      resolveDir: RAIZ,
      sourcefile: 'entrada.js',
      loader: 'js',
    },
    bundle: true,
    format: 'iife',
    globalName: 'MascaraCaveira',
    target: 'es2020',
    charset: 'utf8',
    write: false,
  })
  return pacote.outputFiles[0].text
}

const daUri = (uri) => Buffer.from(uri.slice(uri.indexOf(',') + 1), 'base64')

async function main() {
  const iFolha = process.argv.indexOf('--folha')
  const folha = iFolha > 0 ? path.resolve(process.argv[iFolha + 1]) : null
  const codigo = empacotar()
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge' })
  const pngs = {}
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1024, height: 1024 } })
    await pagina.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent"></body>')
    await pagina.addScriptTag({ content: codigo })
    const svgs = await pagina.evaluate(() => {
      const M = window.MascaraCaveira
      return { mascara: M.mascaraSvg(), pa: M.paSvg(), caveira: M.caveiraSvg() }
    })
    for (const nome of DESENHOS) {
      if (/<image|data:/i.test(svgs[nome])) throw new Error(`${nome}.svg tem imagem embutida`)
      fs.writeFileSync(path.join(PASTA, `${nome}.svg`), svgs[nome])
    }
    // Rasteriza cada SVG no tamanho final (o vetor é refeito no lado pedido, nada é ampliado).
    const rasterizados = await pagina.evaluate(
      async ({ svgs, brilho }) => {
        const carregar = (svg, lado) =>
          new Promise((ok, falha) => {
            const img = new Image()
            img.onload = () => ok(img)
            img.onerror = () => falha(new Error('SVG não carregou'))
            const dimensionado = svg.replace('width="1024" height="1024"', `width="${lado}" height="${lado}"`)
            img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(dimensionado)
          })
        const saida = {}
        for (const [nome, svg] of Object.entries(svgs)) {
          for (const lado of [1024, 2048]) {
            const img = await carregar(svg, lado)
            const c = document.createElement('canvas')
            c.width = lado
            c.height = lado
            const g = c.getContext('2d')
            g.filter = `drop-shadow(0 0 ${Math.round(lado * brilho)}px rgba(143, 64, 255, 0.85))`
            g.drawImage(img, 0, 0, lado, lado)
            g.filter = 'none'
            g.drawImage(img, 0, 0, lado, lado)
            saida[lado === 1024 ? `${nome}.png` : `${nome}-2048.png`] = c.toDataURL('image/png')
          }
        }
        return saida
      },
      { svgs, brilho: BRILHO },
    )
    for (const [arquivo, uri] of Object.entries(rasterizados)) {
      pngs[arquivo] = true
      fs.writeFileSync(path.join(PASTA, arquivo), daUri(uri))
    }

    if (folha) {
      const img = (src, lado) => `<img src="${src}" width="${lado}" height="${lado}" style="background:#000;object-fit:contain">`
      const linha = (nome) =>
        `<div style="display:flex;gap:10px;align-items:flex-start">${img(rasterizados[`${nome}.png`], 480)}<div style="display:flex;flex-direction:column;gap:10px">${img(rasterizados[`${nome}.png`], 128)}${img(rasterizados[`${nome}.png`], 64)}${img(rasterizados[`${nome}.png`], 32)}</div></div>`
      await pagina.setViewportSize({ width: 1900, height: 520 })
      await pagina.setContent(`<body style="margin:0;padding:12px;display:flex;gap:16px;background:#555">${DESENHOS.map(linha).join('')}</body>`)
      await pagina.waitForFunction(() => [...document.images].every((i) => i.complete))
      await pagina.screenshot({ path: folha })
    }
  } finally {
    await navegador.close()
  }
  fs.mkdirSync(COPIA, { recursive: true })
  const arquivos = [...DESENHOS.map((n) => `${n}.svg`), ...Object.keys(pngs)]
  for (const arquivo of arquivos) fs.copyFileSync(path.join(PASTA, arquivo), path.join(COPIA, `mascara-caveira-${arquivo}`))
  const kb = (nome) => (fs.statSync(path.join(PASTA, nome)).size / 1024).toFixed(1)
  console.log(arquivos.map((a) => `${a} ${kb(a)} KB`).join(' · '))
  console.log(`copiados para ${COPIA} como mascara-caveira-*`)
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
