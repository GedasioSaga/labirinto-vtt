// Gera a logo parada da pistola e girassol a partir do MESMO desenho da cena animada
// (client/src/animacoes/logo/pistola-girassol.ts):
//   silhueta.svg       o X (pistola e girassol, com corrente, pingente e borla) numa cor só, #0b0b0d,
//                      só caminhos vetoriais, sem imagem embutida
//   emblema.png        1024 x 1024, colorido e final (o alvo de tinta atrás do X), fundo transparente
//   emblema-2048.png   o mesmo em 2048 x 2048
// O PNG é pintado pelo próprio código da cena num canvas do Edge (Playwright), então é idêntico ao
// último quadro da animação. Copia tudo para %USERPROFILE%\Animações\logo\ como pistola-girassol.*.
// Rodar da raiz do repo: node docs/design/logo-pistola-girassol/desenhar.cjs [--folha <arquivo.png>] [--mapas <pasta>]
//   --folha  grava uma folha de conferência (560, 128, 64 e 32 px; emblema no preto, silhueta no claro)
//   --mapas  grava o mapa da tinta (chegada, impasto e cor do balde), o do alvo e a arte sem detalhe
'use strict'
const fs = require('fs')
const os = require('os')
const path = require('path')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const MODULO = path.join(RAIZ, 'client', 'src', 'animacoes', 'logo', 'pistola-girassol.ts').split(path.sep).join('/')
const COPIA = path.join(os.homedir(), 'Animações', 'logo')

function empacotar() {
  const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))
  const pacote = esbuild.buildSync({
    stdin: {
      contents: `export { silhuetaSvg, pintarEmblemaFinal, pintarArte, pintarAlvo, mapaDoEmblema } from '${MODULO}'`,
      resolveDir: RAIZ,
      sourcefile: 'entrada.js',
      loader: 'js',
    },
    bundle: true,
    format: 'iife',
    globalName: 'PistolaGirassol',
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
  const iMapas = process.argv.indexOf('--mapas')
  const mapas = iMapas > 0 ? path.resolve(process.argv[iMapas + 1]) : null
  const codigo = empacotar()
  const { chromium } = require(path.join(RAIZ, 'node_modules', 'playwright'))
  const navegador = await chromium.launch({ channel: 'msedge' })
  try {
    const pagina = await navegador.newPage({ viewport: { width: 1024, height: 1024 } })
    await pagina.setContent('<!doctype html><meta charset="utf-8"><body style="margin:0;background:transparent"></body>')
    await pagina.addScriptTag({ content: codigo })
    const saida = await pagina.evaluate(() => {
      const P = window.PistolaGirassol
      return { svg: P.silhuetaSvg(), png: P.pintarEmblemaFinal(1024).toDataURL('image/png'), png2048: P.pintarEmblemaFinal(2048).toDataURL('image/png') }
    })
    fs.writeFileSync(path.join(PASTA, 'silhueta.svg'), saida.svg)
    fs.writeFileSync(path.join(PASTA, 'emblema.png'), daUri(saida.png))
    fs.writeFileSync(path.join(PASTA, 'emblema-2048.png'), daUri(saida.png2048))

    if (mapas) {
      fs.mkdirSync(mapas, { recursive: true })
      const imagens = await pagina.evaluate(() => {
        const P = window.PistolaGirassol
        const L = 1024
        const comoImagem = (dados, opaco) => {
          const c = document.createElement('canvas')
          c.width = L
          c.height = L
          const g = c.getContext('2d')
          const img = g.createImageData(L, L)
          img.data.set(dados)
          if (opaco) for (let i = 3; i < img.data.length; i += 4) img.data[i] = 255
          g.putImageData(img, 0, 0)
          return c.toDataURL('image/png')
        }
        const canal = (dados, k) => {
          const d = new Uint8ClampedArray(dados.length)
          for (let i = 0; i < dados.length; i += 4) d[i] = d[i + 1] = d[i + 2] = dados[i + k]
          return d
        }
        const emblema = P.mapaDoEmblema(L).dados
        const alvo = P.pintarAlvo(L)
        return {
          'mapa-chegada.png': comoImagem(canal(emblema, 0), true),
          'mapa-impasto.png': comoImagem(canal(emblema, 1), true),
          'mapa-tinta-do-balde.png': comoImagem(canal(emblema, 2), true),
          'mapa-alvo.png': comoImagem(canal(alvo.mapa, 0), true),
          'arte-sem-detalhe.png': P.pintarArte(L, false).toDataURL('image/png'),
        }
      })
      for (const [nome, uri] of Object.entries(imagens)) fs.writeFileSync(path.join(mapas, nome), daUri(uri))
    }

    if (folha) {
      const uriSvg = 'data:image/svg+xml;base64,' + Buffer.from(saida.svg).toString('base64')
      const img = (src, lado, fundo) => `<img src="${src}" width="${lado}" height="${lado}" style="background:${fundo};object-fit:contain">`
      await pagina.setViewportSize({ width: 1460, height: 760 })
      await pagina.setContent(`<body style="margin:0;padding:12px;display:flex;gap:12px;align-items:flex-start;background:#777">
        ${img(saida.png, 560, '#000')}${img(uriSvg, 560, '#f2efe8')}
        <div style="display:flex;flex-direction:column;gap:10px">${img(saida.png, 128, '#000')}${img(saida.png, 64, '#000')}${img(saida.png, 32, '#000')}${img(uriSvg, 64, '#f2efe8')}${img(uriSvg, 32, '#f2efe8')}</div></body>`)
      await pagina.waitForFunction(() => [...document.images].every((i) => i.complete))
      await pagina.screenshot({ path: folha })
    }
  } finally {
    await navegador.close()
  }
  fs.mkdirSync(COPIA, { recursive: true })
  const copias = { 'silhueta.svg': 'pistola-girassol.svg', 'emblema.png': 'pistola-girassol.png', 'emblema-2048.png': 'pistola-girassol-2048.png' }
  for (const [de, para] of Object.entries(copias)) fs.copyFileSync(path.join(PASTA, de), path.join(COPIA, para))
  const kb = (nome) => (fs.statSync(path.join(PASTA, nome)).size / 1024).toFixed(1)
  console.log(`silhueta.svg ${kb('silhueta.svg')} KB · emblema.png ${kb('emblema.png')} KB · emblema-2048.png ${kb('emblema-2048.png')} KB · copiados para ${COPIA}`)
}

main().catch((erro) => {
  console.error(erro)
  process.exit(1)
})
