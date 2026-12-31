// Monta a página do protótipo: empacota o código com o esbuild da raiz e cola tudo em docs/design/pinos/index.html, que abre com dois cliques,
// sem servidor e sem internet. Rodar da raiz do repositório: node docs/design/pinos/fonte/montar.cjs
const fs = require('node:fs')
const path = require('node:path')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const SAIDA = path.join(__dirname, '..', 'index.html')
const TETO_DA_PAGINA = 2 * 1024 * 1024
const DA_LOJA = path.join(__dirname, '..', '..', 'vendedor', 'fonte', 'imagens')
/** Fotos de prova que já moram no protótipo da loja: aqui só entram na página, sem cópia no repositório. */
const FOTOS = ['mesa.jpg', 'nevoa.jpg', 'vitral.jpg', 'moinho.jpg', 'lua.jpg']
const TIPO = { '.jpg': 'jpeg', '.webp': 'webp' }

const pagina = require(path.join(RAIZ, 'node_modules', 'esbuild')).buildSync({
  entryPoints: [path.join(__dirname, 'tela', 'entrada.js')], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error',
}).outputFiles[0].text
if (pagina.toLowerCase().includes('</script')) throw new Error('o pacote tem "</script" e quebraria a página')
const comoTexto = (arquivo) => `data:image/${TIPO[path.extname(arquivo)]};base64,${fs.readFileSync(arquivo, 'base64')}`
const imagens = {
  ...Object.fromEntries(fs.readdirSync(path.join(__dirname, 'imagens')).map((f) => [`cena:${path.parse(f).name}`, comoTexto(path.join(__dirname, 'imagens', f))])),
  ...Object.fromEntries(FOTOS.map((f) => [`foto:${path.parse(f).name}`, comoTexto(path.join(DA_LOJA, f))])),
}
let html = fs.readFileSync(path.join(__dirname, 'pagina.html'), 'utf8')
for (const [marca, texto] of Object.entries({ '/*ESTILO*/': fs.readFileSync(path.join(__dirname, 'estilo.css'), 'utf8'), '/*IMAGENS*/': JSON.stringify(imagens), '/*PAGINA*/': pagina })) {
  if (!html.includes(marca)) throw new Error(`pagina.html sem a marca ${marca}`)
  html = html.replace(marca, () => texto)
}
const bytes = Buffer.byteLength(html)
if (bytes > TETO_DA_PAGINA) throw new Error(`a página ficou com ${bytes} bytes; o teto é ${TETO_DA_PAGINA}`)
fs.writeFileSync(SAIDA, html)
console.log(`index.html: ${(bytes / 1024).toFixed(0)} KB`)
