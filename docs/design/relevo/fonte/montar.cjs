// Monta a página do protótipo: empacota o código com o esbuild da raiz, pinta no node as peças do programa (tenda,
// fogueira, árvores, pedras) e os ladrilhos de chão, e cola tudo em docs/design/relevo/index.html, que abre com dois
// cliques, sem servidor. Nada do programa é alterado: client/src é só lido.
// Rodar da raiz do repositório: node docs/design/relevo/fonte/montar.cjs   (--de-novo repinta as peças)
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..', '..')
const FONTE = path.join(RAIZ, 'client', 'src').replaceAll(path.sep, '/')
const SAIDA = path.join(PASTA, '..', 'index.html')
const TETO_DA_PAGINA = 3 * 1024 * 1024
/** Pixels do objeto por quadrado: o programa pinta a 56 e o mapa tem 40 px por quadrado. */
const PX = 40
const ESCALA = PX / 56

const daRaiz = (nome) => require(path.join(RAIZ, 'node_modules', nome))

/** [nome, tipo, casasW, casasH, giro, semente, versão] */
const MOVEIS = [
  ['tenda0', 'tenda', 2, 2.5, 0, 3, 'simples'], ['tenda1', 'tenda', 2.2, 2.8, 0, 5, 'beduina'], ['tenda2', 'tenda', 2, 2.5, 0, 9, 'comNeve'],
  ['fogueira', 'fogueira', 1.4, 1.4, 0, 3], ['banco', 'bancoDeTronco', 1.5, 0.5, 0, 3], ['barril', 'barril', 0.9, 0.9, 0, 3], ['mastro', 'mastroComBandeira', 1, 1, 0, 3],
]
/**
 * As mesmas peças na vista 3/4 do programa (o tampo sobe, a frente aparece embaixo), para a vista inclinada. O giro vai
 * pintado, em quartos de volta: a frente fica sempre para baixo na tela, então girar a imagem pronta a deitaria.
 */
const GIROS_DE_LADO = { banco: [0, 1] }
/** [nome, módulo, exportação, giro, semente] */
const CARIMBOS = [
  ['copa0', 'copaRedonda', 'carimbo', 0.4, 2], ['copa1', 'copaRedonda', 'oliva', 2.9, 7], ['copa2', 'copaRedonda', 'aneis', 0.9, 4],
  ['copa3', 'copaGrande', 'carimbo', 0.2, 3], ['copa4', 'copaGrande', 'tresLobulos', 1.3, 6],
  ['pinheiro0', 'pinheiroDeCima', 'carimbo', 0.2, 2], ['pinheiro1', 'pinheiroDeCima', 'fino', 1.1, 5], ['nevado0', 'pinheiroDeCimaNevado', 'carimbo', 0.6, 3],
  ['nua0', 'arvoreNuaDeCima', 'carimbo', 0.3, 2], ['nua1', 'arvoreNuaDeCima', 'grossa', 1.2, 3],
  ['moita0', 'moitaDensa', 'carimbo', 0.3, 2], ['moita1', 'moitaDensa', 'comprida', 0.1, 4], ['moita2', 'moitaDensa', 'cinza', 0.4, 3],
  ['tufo0', 'tufoDeCapim', 'carimbo', 0, 2], ['tufo1', 'tufoDeCapim', 'oliva', 1, 5], ['raiz0', 'raizComprida', 'fina', 0, 2], ['raiz1', 'raizComprida', 'fina', 0, 6],
  ['pedra1', 'pedraGrande', 'gasta', 1.4, 5], ['pedra2', 'pedraMedia', 'carimbo', 0.3, 3], ['pedra3', 'pedraMedia', 'ardosia', 1.1, 2],
  ['pedra4', 'pedraMiuda', 'carimbo', 0.3, 2], ['pedra5', 'pedraMiuda', 'ardosia', 2, 4], ['arenito0', 'pedraGrande', 'areia', 0.6, 4], ['arenito1', 'pedraMedia', 'areia', 0.9, 2],
]
/** [nome no protótipo, id do catálogo do programa] */
const CHAOS = [['grama', 'grama'], ['terra', 'terra-batida'], ['pedra', 'pedra'], ['areia', 'areia'], ['neve', 'neve'], ['vulcanica', 'pedra-vulcanica'], ['cascalho', 'cascalho']]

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

function pintarObjetos() {
  const modulos = [...new Set(CARIMBOS.map(([, m]) => m))]
  const p = doPrograma([
    ...modulos.map((m) => `export * as ${m} from '${FONTE}/carimbos/pintados/${m}'`),
    `export { pintarMovel } from '${FONTE}/texturas/meioTermo/moveis/index'`,
    `export { pintarCena } from '${FONTE}/texturas/meioTermo/moveis/motor'`,
  ].join('\n'))
  // O programa devolve a origem na medida da cena (56 por quadrado) e o tamanho já na escala pedida.
  const pronto = (nome, i) => ({ nome, x: i.limites.x0 * ESCALA, y: i.limites.y0 * ESCALA, w: i.limites.W, h: i.limites.H, pixels: Buffer.from(i.pixels.buffer, i.pixels.byteOffset, i.pixels.byteLength) })
  return [
    ...MOVEIS.map(([nome, tipo, casasW, casasH, giro, semente, versao]) => pronto(nome, p.pintarMovel({ tipo, lado: 'lado', materiais: [], casasW, casasH, giro, semente, versao }, ESCALA))),
    ...MOVEIS.flatMap(([nome, tipo, casasW, casasH, , semente, versao]) => (GIROS_DE_LADO[nome] || [0]).map((quarto) => pronto(`${nome}|${quarto}`, p.pintarMovel({ tipo, lado: 'frente', materiais: [], casasW, casasH, giro: quarto * 90, semente, versao, vista: 'tres-quartos' }, ESCALA)))),
    ...CARIMBOS.map(([nome, modulo, qual, giro, semente]) => pronto(nome, p.pintarCena(p[modulo][qual].cena(giro, semente), ESCALA))),
  ]
}

/** Os ladrilhos de chão do programa, já pintados: fazê-los na página atrasaria a primeira imagem em mais de um segundo. */
function pintarLadrilhos() {
  const p = doPrograma([
    `export { texturaDoCatalogo } from '${FONTE}/texturas/catalogo'`,
    `export { pixelsDoLadrilho, LADO_DO_LADRILHO } from '${FONTE}/texturas/ladrilhos'`,
  ].join('\n'))
  return CHAOS.map(([nome, id]) => {
    const t = p.texturaDoCatalogo(id)
    if (!t) throw new Error(`o programa não tem o chão ${id}`)
    const lado = t.lado || p.LADO_DO_LADRILHO
    return { id: nome, lado, casas: t.casas, vida: t.vida, pixels: Buffer.from(p.pixelsDoLadrilho(t.cor, lado).buffer) }
  })
}

/** As peças pintadas, guardadas na pasta temporária: repintar leva alguns segundos. */
function pecas(deNovo = false) {
  const chave = crypto.createHash('sha1').update(fs.readFileSync(__filename)).digest('hex').slice(0, 12)
  const guarda = path.join(os.tmpdir(), `relevo-pecas-${chave}.json`)
  if (!deNovo && fs.existsSync(guarda)) {
    const lido = JSON.parse(fs.readFileSync(guarda, 'utf8'))
    const deTexto = (o) => ({ ...o, pixels: Buffer.from(o.pixels, 'base64') })
    return { objetos: lido.objetos.map(deTexto), ladrilhos: lido.ladrilhos.map(deTexto) }
  }
  const prontas = { objetos: pintarObjetos(), ladrilhos: pintarLadrilhos() }
  const emTexto = (o) => ({ ...o, pixels: o.pixels.toString('base64') })
  fs.writeFileSync(guarda, JSON.stringify({ objetos: prontas.objetos.map(emTexto), ladrilhos: prontas.ladrilhos.map(emTexto) }))
  return prontas
}

function empacotar(arquivo, opcoes = {}) {
  return daRaiz('esbuild').buildSync({
    entryPoints: [path.join(PASTA, arquivo)], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error',
    alias: { '@programa': FONTE }, define: { 'import.meta.env': '{}' }, ...opcoes,
  }).outputFiles[0].text
}

/** O pintor rodando no node, com as mesmas peças da página (é ele que faz a folha de provas). */
function pintorNoNode() {
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', empacotar('pintor.js', { format: 'cjs', platform: 'node', minify: false }))(modulo, modulo.exports, require)
  return modulo.exports
}

async function montar(deNovo) {
  const sharp = daRaiz('sharp')
  const { objetos, ladrilhos } = pecas(deNovo)
  const imagens = await Promise.all(objetos.map(async (o) => {
    const webp = await sharp(o.pixels, { raw: { width: o.w, height: o.h, channels: 4 } }).webp({ quality: 88, alphaQuality: 100, effort: 6 }).toBuffer()
    return { nome: o.nome, x: o.x, y: o.y, w: o.w, h: o.h, url: `data:image/webp;base64,${webp.toString('base64')}` }
  }))
  // O ladrilho vai sem opacidade e com pouca perda: ele cobre o mapa inteiro.
  const chaos = await Promise.all(ladrilhos.map(async ({ pixels, ...resto }) => {
    const webp = await sharp(pixels, { raw: { width: resto.lado, height: resto.lado, channels: 4 } }).removeAlpha().webp({ quality: 90, effort: 6 }).toBuffer()
    return { ...resto, w: resto.lado, h: resto.lado, url: `data:image/webp;base64,${webp.toString('base64')}` }
  }))
  const motor = empacotar('motor.js')
  const pagina = empacotar('entrada.js')
  const css = fs.readFileSync(path.join(PASTA, 'estilo.css'), 'utf8')
  for (const codigo of [motor, pagina]) if (/<\/script/i.test(codigo)) throw new Error('o pacote tem "</script" e quebraria a página')
  const partes = {
    '/*ESTILO*/': css,
    '/*PECAS*/': JSON.stringify({ objetos: imagens, ladrilhos: chaos }),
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

module.exports = { pecas, pintorNoNode, daRaiz, PASTA }

if (require.main === module) {
  montar(process.argv.includes('--de-novo')).then((r) => console.log(`index.html: ${(r.bytes / 1024).toFixed(0)} KB (pintor ${(r.motor / 1024).toFixed(0)} KB, página ${(r.pagina / 1024).toFixed(0)} KB)`))
}
