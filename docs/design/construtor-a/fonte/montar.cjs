// Monta a página do construtor: empacota o código com o esbuild da raiz e cola tudo em docs/design/construtor-a/index.html,
// que abre com dois cliques, sem servidor nem internet. As peças (árvore, poço, barco, móveis) e as plantas das casas são
// as das cidades aprovadas (docs/design/cidades), só lidas; aqui entram as que este protótipo usa.
// Rodar da raiz do repositório: node docs/design/construtor-a/fonte/montar.cjs
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const cidades = require('../../cidades/fonte/montar.cjs')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..', '..')
const PROGRAMA = path.join(RAIZ, 'client', 'src').replaceAll(path.sep, '/')
const SAIDA = path.join(PASTA, '..', 'index.html')
const TETO_DA_PAGINA = 6 * 1024 * 1024
const { daRaiz } = cidades

/** O que nasce de quintal, praça, porto, mata e móvel de casa. O resto do acervo das cidades fica de fora. */
const USADAS = /^(copa|moita|palmeira|laranjeira|rochaDoMar|rochedo|pedraDaPraia|chafariz|poco|estatua|barraca|carroca|caixas|sacos|barril|cordas|horta|galinheiro|varal|troncos|torre$|torreao|farol|rede|caixote|navio|pesqueiro|veleiro|cargueiro|velaAberta|balsa|bote|guindaste|cama|catre|mesa|cadeira|lareira|tapete|armario|bau)/

let guardadas = null
function pecas() {
  guardadas ||= soAsUsadas()
  return guardadas
}
function soAsUsadas() {
  const { plantas, objetos, ladrilhos } = cidades.pecas()
  return { plantas, objetos: objetos.filter((o) => USADAS.test(o.nome)), ladrilhos }
}

function empacotar(arquivo, opcoes = {}) {
  return daRaiz('esbuild').buildSync({
    entryPoints: [path.join(PASTA, arquivo)], bundle: true, write: false, minify: !process.env.LEGIVEL, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error',
    alias: { '@programa': PROGRAMA }, define: { 'import.meta.env': '{}' }, ...opcoes,
  }).outputFiles[0].text
}

/** O pintor rodando no node, com as mesmas peças da página (é ele que faz a folha de provas). */
let doNode = null
function pintorNoNode() {
  doNode ||= empacotarParaONode()
  return doNode
}
function empacotarParaONode() {
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', empacotar('pintura/pintor.js', { format: 'cjs', platform: 'node', minify: false }))(modulo, modulo.exports, require)
  return modulo.exports
}

async function montar() {
  const sharp = daRaiz('sharp')
  const { plantas, objetos, ladrilhos } = pecas()
  const emTexto = (webp) => `data:image/webp;base64,${webp.toString('base64')}`
  const imagens = await Promise.all(objetos.map(async (o) => ({
    nome: o.nome, x: o.x, y: o.y, w: o.w, h: o.h,
    url: emTexto(await sharp(o.pixels, { raw: { width: o.w, height: o.h, channels: 4 } }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer()),
  })))
  // O ladrilho vai sem opacidade e com pouca perda: ele cobre o mapa inteiro.
  const chaos = await Promise.all(ladrilhos.map(async ({ pixels, ...resto }) => ({
    ...resto, w: resto.lado, h: resto.lado,
    url: emTexto(await sharp(pixels, { raw: { width: resto.lado, height: resto.lado, channels: 4 } }).removeAlpha().webp({ quality: 92, effort: 6 }).toBuffer()),
  })))
  const { miniaturas } = require('./miniaturas.cjs')
  const minis = await comGuarda(() => miniaturas(require('./folha.cjs')))
  const motor = empacotar('motor.js')
  const pagina = empacotar('tela/entrada.js')
  for (const codigo of [motor, pagina]) if (/<\/script/i.test(codigo)) throw new Error('o pacote tem "</script" e quebraria a página')
  const partes = {
    '/*ESTILO*/': fs.readFileSync(path.join(PASTA, 'tela', 'estilo.css'), 'utf8'),
    '/*PECAS*/': JSON.stringify({ plantas, objetos: imagens, ladrilhos: chaos, minis }),
    '/*MOTOR*/': motor,
    '/*PAGINA*/': pagina,
  }
  let html = fs.readFileSync(path.join(PASTA, 'tela', 'pagina.html'), 'utf8')
  for (const [marca, texto] of Object.entries(partes)) {
    if (!html.includes(marca)) throw new Error(`pagina.html sem a marca ${marca}`)
    html = html.replace(marca, () => texto)
  }
  const bytes = Buffer.byteLength(html)
  if (bytes > TETO_DA_PAGINA) throw new Error(`a página ficou com ${(bytes / 1048576).toFixed(2)} MB; o teto é ${TETO_DA_PAGINA / 1048576}`)
  fs.writeFileSync(SAIDA, html)
  return { bytes, motor: motor.length, pagina: pagina.length }
}

/** As miniaturas levam meio minuto: ficam na pasta temporária enquanto a conta e o pintor não mudam. */
async function comGuarda(fazer) {
  const soma = crypto.createHash('sha1')
  for (const pasta of ['.', 'pintura']) for (const nome of fs.readdirSync(path.join(PASTA, pasta)).sort()) if (/\.c?js$/.test(nome) && !/^(montar|ponte|motor)/.test(nome)) soma.update(fs.readFileSync(path.join(PASTA, pasta, nome)))
  const guarda = path.join(os.tmpdir(), `construtor-a-minis-${soma.digest('hex').slice(0, 12)}.json`)
  if (fs.existsSync(guarda)) return JSON.parse(fs.readFileSync(guarda, 'utf8'))
  const prontas = await fazer()
  fs.writeFileSync(guarda, JSON.stringify(prontas))
  return prontas
}

module.exports = { pecas, pintorNoNode, daRaiz, PASTA }

if (require.main === module) {
  montar().then((r) => process.stdout.write(`index.html: ${(r.bytes / 1024).toFixed(0)} KB (pintor ${(r.motor / 1024).toFixed(0)} KB, página ${(r.pagina / 1024).toFixed(0)} KB)\n`))
}
