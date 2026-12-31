// Monta a página do protótipo: empacota o código com o esbuild da raiz e cola tudo (código, letras e miniaturas) em
// docs/design/mundo/index.html, que abre com dois cliques, sem servidor e sem internet. Rodar da raiz do repositório:
//   node docs/design/mundo/fonte/montar.cjs
const fs = require('node:fs')
const path = require('node:path')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..', '..')
const SAIDA = path.join(PASTA, '..', 'index.html')
const TETO_DA_PAGINA = 1.6 * 1024 * 1024
const { build } = require(path.join(RAIZ, 'node_modules', 'esbuild'))

const ler = (n) => fs.readFileSync(path.join(PASTA, n), 'utf8')
async function empacotar(entrada) {
  const r = await build({ entryPoints: [path.join(PASTA, entrada)], bundle: true, minify: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error' })
  const texto = r.outputFiles[0].text
  if (/<\/script/i.test(texto)) throw new Error(`${entrada} tem um fim de script dentro: a página quebraria`)
  return texto
}
const base64 = (pasta, fim) => Object.fromEntries(fs.readdirSync(path.join(PASTA, pasta)).filter((n) => n.endsWith(fim)).map((n) => [n.slice(0, -fim.length), fs.readFileSync(path.join(PASTA, pasta, n)).toString('base64')]))

;(async () => {
  const [pagina, trabalhador, estilo] = await Promise.all([empacotar('tela/entrada.js'), empacotar('trabalhador.js'), build({ entryPoints: [path.join(PASTA, 'estilo.css')], minify: true, write: false }).then((r) => r.outputFiles[0].text)])
  const { icone } = await import(`file://${path.join(PASTA, 'tela', 'icones.js').replaceAll(path.sep, '/')}`)
  const dados = JSON.stringify({ letras: base64('letras', '.woff2'), fotos: Object.fromEntries(Object.entries(base64('miniaturas', '.webp')).map(([n, t]) => [n, `data:image/webp;base64,${t}`])) })
  // A troca é por função: um cifrão dentro do código não pode virar comando do replace.
  const html = ler('pagina.html').replaceAll(/<!--i:(\w+)-->/g, (_, id) => icone(id)).replace('/*ESTILO*/', () => estilo).replace('/*DADOS*/', () => dados).replace('/*TRABALHADOR*/', () => trabalhador).replace('/*PAGINA*/', () => pagina)
  if (html.length > TETO_DA_PAGINA) throw new Error(`a página ficou com ${(html.length / 1048576).toFixed(2)} MiB, acima do teto`)
  fs.writeFileSync(SAIDA, html)
  console.log(`index.html: ${(html.length / 1048576).toFixed(2)} MiB (página ${(pagina.length / 1024).toFixed(0)} KB, trabalhador ${(trabalhador.length / 1024).toFixed(0)} KB, imagens e letras ${(dados.length / 1024).toFixed(0)} KB)`)
})().catch((e) => { console.error(e); process.exit(1) })
