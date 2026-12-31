// Monta a página do protótipo: empacota o código com o esbuild da raiz e cola tudo em docs/design/vendedor/index.html, que abre com dois
// cliques, sem servidor e sem internet. Rodar da raiz do repositório: node docs/design/vendedor/fonte/montar.cjs
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const SAIDA = path.join(__dirname, '..', 'index.html')
const TETO_DA_PAGINA = 1024 * 1024

const empacotar = (arquivo) => require(path.join(RAIZ, 'node_modules', 'esbuild')).buildSync({
  entryPoints: [path.join(__dirname, 'tela', arquivo)], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error',
}).outputFiles[0].text
const [pagina, pintor] = ['entrada.js', 'pintor.js'].map(empacotar)
if ([pagina, pintor].some((x) => /<\/script/i.test(x))) throw new Error('o pacote tem "</script" e quebraria a página')
// As imagens de prova entram na página: o protótipo abre com dois cliques, sem pasta ao lado.
const TIPO = { '.jpg': 'jpeg', '.png': 'png', '.webp': 'webp' }
const PASTA_DAS_IMAGENS = path.join(__dirname, 'imagens')
const imagens = Object.fromEntries(fs.readdirSync(PASTA_DAS_IMAGENS).map((f) => { const { name, ext } = path.parse(f); return [`prova:${name}`, `data:image/${TIPO[ext]};base64,${fs.readFileSync(path.join(PASTA_DAS_IMAGENS, f), 'base64')}`] }))
let html = fs.readFileSync(path.join(__dirname, 'pagina.html'), 'utf8')
for (const [marca, texto] of Object.entries({ '/*ESTILO*/': fs.readFileSync(path.join(__dirname, 'estilo.css'), 'utf8'), '/*IMAGENS*/': JSON.stringify(imagens), '/*PINTOR*/': pintor, '/*PAGINA*/': pagina })) {
  if (!html.includes(marca)) throw new Error(`pagina.html sem a marca ${marca}`)
  html = html.replace(marca, () => texto)
}
const bytes = Buffer.byteLength(html)
if (bytes > TETO_DA_PAGINA) throw new Error(`a página ficou com ${bytes} bytes; o teto é ${TETO_DA_PAGINA}`)
fs.writeFileSync(SAIDA, html)
console.log(`index.html: ${(bytes / 1024).toFixed(0)} KB`)
