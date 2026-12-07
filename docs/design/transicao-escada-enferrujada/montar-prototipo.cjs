'use strict'
/**
 * Monta prototipo.html: empacota a subida, a descida e a vista de fora (as duas
 * primeiras são o código do pacote, client/src/animacoes/transicao/escada-enferrujada*.ts) com o esbuild
 * da raiz e embute no modelo, no lugar de /*CENA*\/. O three vem da CDN na
 * página, como no protótipo do portão de ferro.
 *
 *   node docs/design/transicao-escada-enferrujada/montar-prototipo.cjs
 */
const fs = require('node:fs')
const path = require('node:path')

const AQUI = __dirname
const RAIZ = path.resolve(AQUI, '..', '..', '..')
const TRANSICAO = path.join(RAIZ, 'client', 'src', 'animacoes', 'transicao')
const esbuild = require(path.join(RAIZ, 'node_modules', 'esbuild'))

// As duas do pacote (subindo e descendo) e a vista de fora (B), que só existe aqui e só desce.
const entrada = [
  `import subindo from ${JSON.stringify(path.join(TRANSICAO, 'escada-enferrujada.ts'))}`,
  `import descendo from ${JSON.stringify(path.join(TRANSICAO, 'escada-enferrujada-descendo.ts'))}`,
  `import { criarEscadaEnferrujada } from ${JSON.stringify(path.join(TRANSICAO, '_escadaEnferrujada.ts'))}`,
  "const b = criarEscadaEnferrujada('silhueta', -1)",
  'export { subindo, descendo, b }',
].join('\n')

const resultado = esbuild.buildSync({
  stdin: { contents: entrada, resolveDir: TRANSICAO, loader: 'ts' },
  bundle: true,
  format: 'iife',
  globalName: 'EscadaEnferrujada',
  minify: true,
  target: 'es2020',
  write: false,
  logLevel: 'error',
})
const cena = resultado.outputFiles[0].text.trim().replace(/<\/script/gi, '<\\/script')
const modelo = fs.readFileSync(path.join(AQUI, 'prototipo.modelo.html'), 'utf8')
const marca = '/*CENA*/'
if (modelo.split(marca).length !== 2) throw new Error('o modelo precisa ter a marca /*CENA*/ uma vez')
const pagina = modelo.replace(marca, () => cena)
fs.writeFileSync(path.join(AQUI, 'prototipo.html'), pagina)
console.log(`prototipo.html: ${(Buffer.byteLength(pagina) / 1024).toFixed(1)} KB (cena ${(Buffer.byteLength(cena) / 1024).toFixed(1)} KB)`)
