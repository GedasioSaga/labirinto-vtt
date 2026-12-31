// Monta docs/design/construtor-b/index.html: um arquivo só, que abre com dois cliques e sem internet. O código daqui e o
// pintor das cidades são empacotados com o esbuild do repositório; as peças (árvore, barraca, carroça) saem das que o
// protótipo das cidades já pinta com o código do programa. client/src é só lido.
// Rodar da raiz: node docs/design/construtor-b/fonte/montar.cjs
const { execFileSync } = require('node:child_process')
const fs = require('node:fs')
const path = require('node:path')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..', '..')
const SAIDA = path.join(PASTA, '..', 'index.html')
const TETO_DA_PAGINA = 6 * 1024 * 1024

/** A árvore de trabalho não tem node_modules nem o client inteiro: quem tem é a pasta principal do mesmo repositório. */
function comTudo() {
  if (fs.existsSync(path.join(RAIZ, 'node_modules', 'esbuild'))) return RAIZ
  const git = execFileSync('git', ['rev-parse', '--path-format=absolute', '--git-common-dir'], { cwd: PASTA, encoding: 'utf8' }).trim()
  return path.dirname(git)
}
const PRINCIPAL = comTudo()
const PROGRAMA = path.join(PRINCIPAL, 'client', 'src')
const daRaiz = (nome) => require(path.join(PRINCIPAL, 'node_modules', nome))

/** Só as peças que este protótipo põe no mapa. */
const PECAS = /^(copa\d|moita\d|moitaFlor\d|pinheiro\d|palmeira\d|rochedo\d|pedra\d|horta\d+|varal\d+|galinheiro\d+|troncos\d+|carroca|barril|barraca\d|banca|poco|chafariz|estatua|caixas|sacos|cordas|rede|barrilDePeixe|toldo|banco0|bote0|torre|torreao|cama|catre|mesa|cadeira|lareira|armario|bau|seda(Cinza|Azul)0)$/
const PLANTAS_COMUNS = 14

function pecas() {
  const { plantas, objetos, ladrilhos } = require('../../cidades/fonte/montar.cjs').pecas()
  return { plantas: plantas.slice(0, PLANTAS_COMUNS), objetos: objetos.filter((o) => PECAS.test(o.nome)), ladrilhos }
}

function empacotar(arquivo, opcoes = {}) {
  return daRaiz('esbuild').buildSync({
    entryPoints: [path.join(PASTA, arquivo)], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error',
    alias: { '@programa': PROGRAMA.replaceAll(path.sep, '/') }, define: { 'import.meta.env': '{}' }, ...opcoes,
  }).outputFiles[0].text
}
/** Um arquivo daqui rodando no node: é assim que a folha de provas pinta sem navegador. */
function noNode(arquivo) {
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', empacotar(arquivo, { format: 'cjs', platform: 'node', minify: false }))(modulo, modulo.exports, require)
  return modulo.exports
}

async function montar() {
  const sharp = daRaiz('sharp')
  const { plantas, objetos, ladrilhos } = pecas()
  const emWebp = async (o, w, h, quality, comAlfa) => {
    const img = sharp(o.pixels, { raw: { width: w, height: h, channels: 4 } })
    const webp = await (comAlfa ? img : img.removeAlpha()).webp({ quality, alphaQuality: 100, effort: 6 }).toBuffer()
    return `data:image/webp;base64,${webp.toString('base64')}`
  }
  const imagens = await Promise.all(objetos.map(async (o) => ({ nome: o.nome, x: o.x, y: o.y, w: o.w, h: o.h, url: await emWebp(o, o.w, o.h, 90, true) })))
  const chaos = await Promise.all(ladrilhos.map(async ({ pixels, ...o }) => ({ ...o, w: o.lado, h: o.lado, url: await emWebp({ pixels }, o.lado, o.lado, 92, false) })))
  const partes = { '/*ESTILO*/': fs.readFileSync(path.join(PASTA, 'estilo.css'), 'utf8'), '/*PECAS*/': JSON.stringify({ plantas, objetos: imagens, ladrilhos: chaos }), '/*MOTOR*/': empacotar('motorDaMesa.js'), '/*OBREIRO*/': empacotar('obreiro.js'), '/*PAGINA*/': empacotar('entrada.js') }
  let html = fs.readFileSync(path.join(PASTA, 'pagina.html'), 'utf8')
  for (const [marca, texto] of Object.entries(partes)) {
    if (!html.includes(marca)) throw new Error(`pagina.html sem a marca ${marca}`)
    if (marca !== '/*ESTILO*/' && texto.toLowerCase().includes('</script')) throw new Error(`${marca} fecharia a página antes da hora`)
    html = html.replace(marca, () => texto)
  }
  const bytes = Buffer.byteLength(html)
  if (bytes > TETO_DA_PAGINA) throw new Error(`a página ficou com ${(bytes / 1048576).toFixed(2)} MB; o teto é ${TETO_DA_PAGINA / 1048576}`)
  fs.writeFileSync(SAIDA, html)
  return bytes
}

module.exports = { pecas, noNode, daRaiz, PASTA }
if (require.main === module) montar().then((b) => console.log(`index.html: ${(b / 1024).toFixed(0)} KB`))
