// Monta a página do protótipo: empacota o código com o esbuild da raiz, pinta no node os objetos do programa (musgo,
// cogumelo, cristal, tocha, trilho, ouro) e cola tudo em docs/design/cavernas/index.html, que abre com dois cliques,
// sem servidor. Nada do programa é alterado: client/src é só lido.
// Rodar da raiz do repositório: node docs/design/cavernas/fonte/montar.cjs   (--de-novo repinta as peças)
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..', '..')
const FONTE = path.join(RAIZ, 'client', 'src').replaceAll(path.sep, '/')
const SAIDA = path.join(PASTA, '..', 'index.html')
const TETO_DA_PAGINA = 3 * 1024 * 1024
/** Pixels do objeto por quadrado (o PX da cena). O programa mede a cena dele em 56 por quadrado. */
const PX = 64
const ESCALA = PX / 56

const daRaiz = (nome) => require(path.join(RAIZ, 'node_modules', nome))

/** [nome, tipo, casasW, casasH, giro, semente] */
const MOVEIS = [
  ['tocha', 'tochaDePe', 1, 1, 0, 3], ['lampiao', 'lampiao', 0.46, 0.46, 0, 3],
  ['escora0', 'escoraDeMina', 3, 1, 0, 3], ['escora1', 'escoraDeMina', 3, 1, 90, 5],
  ...[0, 45, 90, 135].map((g, i) => [`trilho${i}`, 'trilhoDeMina', 1, 2, g, 3 + i]),
  ['carrinho0', 'carrinhoDeMina', 1, 2, 0, 3], ['carrinho1', 'carrinhoDeMina', 1, 2, 90, 4],
  ['minerio0', 'pilhaDeMinerio', 2, 2, 0, 3], ['minerio1', 'pilhaDeMinerio', 2, 2, 90, 6],
  ['barril', 'barril', 1, 1, 0, 3], ['caixa', 'caixa', 1, 1, 0, 3],
  ['ouro0', 'monteDeOuro', 2, 2, 0, 3], ['ouro1', 'monteDeOuro', 1, 1, 0, 5],
]
/** [nome, módulo, exportação, giro, semente] */
const PINTADOS = [
  ['musgo0', 'tapeteDeMusgo', 'escuro', 0.3, 2], ['musgo1', 'tapeteDeMusgo', 'escuro', 2.1, 5], ['musgo2', 'tapeteDeMusgo', 'ralo', 4, 3], ['musgo3', 'tapeteDeMusgo', 'almofada', 1.2, 4],
  ['cogumelo0', 'cogumelosMiudos', 'creme', 0.4, 2], ['cogumelo1', 'cogumelosMiudos', 'carimbo', 2.4, 4], ['cogumelo2', 'cogumelosMiudos', 'creme', 3.6, 6],
  ['fungo0', 'fungoAceso', 'carimbo', 0.6, 3], ['fungo1', 'fungoAceso', 'cacho', 2, 4], ['fungo2', 'fungoAceso', 'tapete', 1, 5],
  ['hera0', 'heraEmCacho', 'tufo', 0.3, 2], ['hera1', 'heraEmCacho', 'pontas', 2.2, 4], ['hera2', 'heraEmCacho', 'seca', 3.9, 3], ['hera3', 'heraEmCacho', 'carimbo', 5.2, 6],
  ['raiz0', 'raizComprida', 'fina', 0.5, 2], ['raiz1', 'raizComprida', 'comMusgo', 3.4, 4],
  ['folha0', 'plantaDeFolhaLarga', 'carimbo', 0.2, 2], ['folha1', 'plantaDeFolhaLarga', 'recortada', 1.4, 3], ['folha2', 'plantaDeFolhaLarga', 'broto', 2.6, 4], ['folha3', 'plantaDeFolhaLarga', 'mostarda', 0.8, 5],
  ['estalagmite0', 'estalagmiteDeCima', 'carimbo', 0.4, 3], ['estalagmite1', 'estalagmiteDeCima', 'trio', 2, 5], ['estalagmite2', 'estalagmiteDeCima', 'espinho', 1, 4],
  ['cristal', 'cristaisEmRoseta', 'comPedras', 0.4, 3], ['roseta0', 'cristaisEmRoseta', 'carimbo', 1.2, 4], ['roseta1', 'cristaisEmRoseta', 'miudo', 2.6, 5], ['roseta2', 'cristaisEmRoseta', 'lilas', 0.2, 6],
  ['cristalao0', 'cristalDeitado', 'quinteto', 0.5, 3], ['cristalao1', 'cristalDeitado', 'comRocha', 2.6, 4],
]
/** Os ladrilhos de pedra do programa: 8 quadrados cada, que em 64 px dão 512 de lado. */
const LADO_DO_CHAO = 512
const CHAOS = ['caverna-lisa', 'caverna-de-lascas-cinza', 'pedra-vulcanica', 'gelo']

/** Empacota um pedaço do programa para rodar no node. */
function doPrograma(codigo) {
  const r = daRaiz('esbuild').buildSync({
    stdin: { contents: codigo, resolveDir: PASTA, loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', target: 'es2022', logLevel: 'error',
    define: { 'import.meta.env': '{}', 'import.meta.glob': '__semArquivos', 'import.meta.url': '""' },
    banner: { js: 'const __semArquivos=()=>({});' },
  })
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', r.outputFiles[0].text)(modulo, modulo.exports, require)
  return modulo.exports
}

/**
 * O programa pinta o móvel de pé, já com a luz do giro, e quem o põe no mapa é que gira a imagem. Aqui ela gira uma vez
 * só, em volta do meio da peça.
 */
async function girar(o, graus) {
  if (!graus) return o
  const { data, info } = await daRaiz('sharp')(o.pixels, { raw: { width: o.w, height: o.h, channels: 4 } }).rotate(graus, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).raw().toBuffer({ resolveWithObject: true })
  const [cx, cy, a] = [o.x + o.w / 2, o.y + o.h / 2, (graus * Math.PI) / 180]
  const [gx, gy] = [cx * Math.cos(a) - cy * Math.sin(a), cx * Math.sin(a) + cy * Math.cos(a)]
  return { ...o, x: gx - info.width / 2, y: gy - info.height / 2, w: info.width, h: info.height, pixels: data }
}

async function pintarObjetos() {
  const modulos = [...new Set(PINTADOS.map(([, m]) => m))]
  const p = doPrograma([
    ...modulos.map((m) => `export * as ${m} from '${FONTE}/carimbos/pintados/${m}'`),
    `export { pintarMovel } from '${FONTE}/texturas/meioTermo/moveis/index'`,
    `export { pintarCena } from '${FONTE}/texturas/meioTermo/moveis/motor'`,
  ].join('\n'))
  // O programa devolve a origem na medida da cena (56 por quadrado) e o tamanho já na escala pedida.
  const pronto = (nome, i) => ({ nome, x: i.limites.x0 * ESCALA, y: i.limites.y0 * ESCALA, w: i.limites.W, h: i.limites.H, pixels: Buffer.from(i.pixels.buffer, i.pixels.byteOffset, i.pixels.byteLength) })
  return [
    ...await Promise.all(MOVEIS.map(([nome, tipo, casasW, casasH, giro, semente]) => girar(pronto(nome, p.pintarMovel({ tipo, lado: 'lado', materiais: [], casasW, casasH, giro, semente }, ESCALA)), giro))),
    ...PINTADOS.map(([nome, modulo, qual, giro, semente]) => pronto(nome, p.pintarCena(p[modulo][qual].cena(giro, semente), ESCALA))),
  ]
}

/** O ladrilho do programa em 512 e, ao lado, a cor média dele: o pintor usa só a variação, por cima da cor da rocha. */
async function pintarLadrilhos() {
  const p = doPrograma([
    `export { texturaDoCatalogo } from '${FONTE}/texturas/catalogo'`,
    `export { pixelsDoLadrilho, LADO_DO_LADRILHO } from '${FONTE}/texturas/ladrilhos'`,
  ].join('\n'))
  return Promise.all(CHAOS.map(async (id) => {
    const t = p.texturaDoCatalogo(id)
    const lado = t.lado || p.LADO_DO_LADRILHO
    const inteiro = Buffer.from(p.pixelsDoLadrilho(t.cor, lado).buffer)
    const pixels = await daRaiz('sharp')(inteiro, { raw: { width: lado, height: lado, channels: 4 } }).resize(LADO_DO_CHAO, LADO_DO_CHAO).raw().toBuffer()
    return { id, w: LADO_DO_CHAO, h: LADO_DO_CHAO, pixels }
  }))
}

/** As peças pintadas, guardadas na pasta temporária: repintar leva alguns segundos. */
async function pecas(deNovo = false) {
  const chave = crypto.createHash('sha1').update(JSON.stringify([MOVEIS, PINTADOS, CHAOS, PX, 'girados'])).digest('hex').slice(0, 12)
  const guarda = path.join(os.tmpdir(), `cavernas-pecas-${chave}.json`)
  if (!deNovo && fs.existsSync(guarda)) {
    const lido = JSON.parse(fs.readFileSync(guarda, 'utf8'))
    const deTexto = (o) => ({ ...o, pixels: Buffer.from(o.pixels, 'base64') })
    return { objetos: lido.objetos.map(deTexto), ladrilhos: lido.ladrilhos.map(deTexto) }
  }
  const prontas = { objetos: await pintarObjetos(), ladrilhos: await pintarLadrilhos() }
  const emTexto = (o) => ({ ...o, pixels: o.pixels.toString('base64') })
  fs.writeFileSync(guarda, JSON.stringify({ objetos: prontas.objetos.map(emTexto), ladrilhos: prontas.ladrilhos.map(emTexto) }))
  return prontas
}

/** Um canto de caverna em cada rocha, pintado pelo pintor de verdade: é a amostra do cartão. */
async function pintarAmostras(prontas) {
  const trazer = (nome) => import(pathToFileURL(path.join(PASTA, nome)).href)
  const [{ criarEstado }, gestos, { cenaDoMestre, LADO_DO_AZULEJO }, { ROCHAS }, { criarPintor }] = await Promise.all(['caverna.js', 'gestos.js', 'cena.js', 'cores.js', 'pintor.js'].map(trazer))
  const pintor = criarPintor(prontas)
  const canto = gestos.cavar(criarEstado(24, 24, 3), [[-2, 13], [6, 11], [12, 15]], 7).estado
  const amostras = {}
  for (const rocha of Object.keys(ROCHAS)) {
    pintor.trocarCena(cenaDoMestre(gestos.mudarAparencia(canto, { rocha }).estado))
    const pixels = pintor.pintarAzulejo(1, 0, 0)
    const webp = await daRaiz('sharp')(Buffer.from(pixels.buffer), { raw: { width: LADO_DO_AZULEJO, height: LADO_DO_AZULEJO, channels: 4 } }).extract({ left: 20, top: 118, width: 216, height: 124 }).resize(162, 93).webp({ quality: 82 }).toBuffer()
    amostras[rocha] = `data:image/webp;base64,${webp.toString('base64')}`
  }
  return amostras
}

function empacotar(arquivo) {
  return daRaiz('esbuild').buildSync({
    entryPoints: [path.join(PASTA, arquivo)], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error',
  }).outputFiles[0].text
}

async function montar(deNovo) {
  const sharp = daRaiz('sharp')
  const prontas = await pecas(deNovo)
  const { objetos, ladrilhos } = prontas
  const emWebp = async ({ pixels, ...resto }, opcoes, semOpacidade) => {
    let img = sharp(pixels, { raw: { width: resto.w, height: resto.h, channels: 4 } })
    if (semOpacidade) img = img.removeAlpha()
    const webp = await img.webp({ effort: 6, ...opcoes }).toBuffer()
    return { ...resto, url: `data:image/webp;base64,${webp.toString('base64')}` }
  }
  const imagens = await Promise.all(objetos.map((o) => emWebp(o, { quality: 90, alphaQuality: 100 })))
  const chaos = await Promise.all(ladrilhos.map((o) => emWebp(o, { quality: 88 }, true)))
  const motor = empacotar('motor.js')
  const pagina = empacotar('entrada.js')
  const css = fs.readFileSync(path.join(PASTA, 'estilo.css'), 'utf8')
  for (const codigo of [motor, pagina]) if (/<\/script/i.test(codigo)) throw new Error('o pacote tem "</script" e quebraria a página')
  const partes = {
    '/*ESTILO*/': css,
    '/*PECAS*/': JSON.stringify({ objetos: imagens, ladrilhos: chaos, amostras: await pintarAmostras(prontas) }),
    '/*MOTOR*/': motor,
    '/*PAGINA*/': pagina,
  }
  let html = fs.readFileSync(path.join(PASTA, 'pagina.html'), 'utf8')
  for (const [marca, texto] of Object.entries(partes)) {
    if (!html.includes(marca)) throw new Error(`pagina.html sem a marca ${marca}`)
    html = html.replace(marca, () => texto)
  }
  const bytes = Buffer.byteLength(html)
  if (bytes > TETO_DA_PAGINA) throw new Error(`a página ficou com ${(bytes / 1048576).toFixed(1)} MB; o teto é 3`)
  fs.writeFileSync(SAIDA, html)
  return { bytes, motor: motor.length, pagina: pagina.length }
}

module.exports = { pecas, daRaiz, PASTA, NOMES: [...MOVEIS, ...PINTADOS].map(([nome]) => nome) }

if (require.main === module) {
  montar(process.argv.includes('--de-novo')).then((r) => console.log(`index.html: ${(r.bytes / 1024).toFixed(0)} KB (pintor ${(r.motor / 1024).toFixed(0)} KB, página ${(r.pagina / 1024).toFixed(0)} KB)`))
}
