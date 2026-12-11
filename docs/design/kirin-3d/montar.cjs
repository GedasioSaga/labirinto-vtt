// Monta o protótipo da cena de teste do Kirin 3D num arquivo só (abre direto no navegador):
// a cena do módulo (client/src/animacoes/golpe/kirin-3d.ts, com o kirin-3d/modelo.json e o corpo dentro) e o
// .json dela, empacotados pelo esbuild da raiz num IIFE (CenaDoKirin3d), colados na marca do fonte.html.
// three@0.186.1 vem da CDN, a mesma versão do app, como no protótipo da 2D (docs/design/kirin/montar.cjs).
// Rodar da raiz do repo: node docs/design/kirin-3d/montar.cjs
'use strict'
const fs = require('fs')
const path = require('path')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..')
const GOLPE = path.join(RAIZ, 'client', 'src', 'animacoes', 'golpe').split(path.sep).join('/')

function montar() {
  const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))
  const entrada = [
    `export { default as kirin3d, ROTEIRO_DE_TESTE_DO_KIRIN_3D } from '${GOLPE}/kirin-3d.ts'`,
    `export { default as metaKirin3d } from '${GOLPE}/kirin-3d.json'`,
  ].join('\n')
  const pacote = esbuild.buildSync({
    stdin: { contents: entrada, resolveDir: RAIZ, sourcefile: 'entrada.js', loader: 'js' },
    bundle: true,
    format: 'iife',
    globalName: 'CenaDoKirin3d',
    target: 'es2020',
    charset: 'utf8',
    legalComments: 'none',
    minify: true,
    write: false,
  })
  const codigo = pacote.outputFiles[0].text
  if (/<\/script/i.test(codigo)) throw new Error('o pacote tem "</script" no texto; o HTML montado quebraria.')
  const fonte = fs.readFileSync(path.join(PASTA, 'fonte.html'), 'utf8')
  const MARCA = '/*__CENAS__*/'
  if (fonte.split(MARCA).length !== 2) throw new Error(`fonte.html sem a marca ${MARCA} (ou com mais de uma)`)
  const html = fonte.replace(MARCA, () => `// Gerado por montar.cjs (esbuild ${esbuild.version}) a partir de client/src. Não edite aqui.\n${codigo}`)
  fs.writeFileSync(path.join(PASTA, 'prototipo.html'), html)
  return { bytes: Buffer.byteLength(html), esbuild: esbuild.version }
}

module.exports = { montar }

if (require.main === module) {
  const r = montar()
  console.log(`prototipo.html: ${(r.bytes / 1024).toFixed(1)} KB (esbuild ${r.esbuild})`)
}
