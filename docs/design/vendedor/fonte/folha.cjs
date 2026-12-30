// As folhas de prova sem navegador: o mesmo desenho da página, em SVG, virado em JPG. Rodar da raiz do repositório:
//   node docs/design/vendedor/fonte/folha.cjs <pasta> itens|cenas|vendedores
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const sharp = require(path.join(RAIZ, 'node_modules', 'sharp'))
const trazer = (nome) => import(pathToFileURL(path.join(__dirname, nome)).href)

async function itens() {
  const [{ pintarItem }, { emSvg }, { ITENS }] = await Promise.all([trazer('arte/itens.js'), trazer('arte/pena.js'), trazer('conta/catalogo.js')])
  const ids = Object.keys(ITENS)
  const [col, lado] = [12, 150]
  const passos = []
  ids.forEach((id, i) => passos.push({ t: 'g', x: 12 + (i % col) * lado, y: 12 + Math.floor(i / col) * lado, giro: 0, ex: 1.28, ey: 1.28, px: 0, py: 0, op: 1 }, ...pintarItem(id), { t: 'f' }))
  const [w, h] = [col * lado + 12, Math.ceil(ids.length / col) * lado + 12]
  return emSvg(passos, w, h, `<rect width="${w}" height="${h}" fill="#b89b76"/>`)
}

/** Os nove ofícios numa linha, ou um só em todas as caras. */
async function vendedores(so) {
  const [{ pintarVendedor, CARAS }, { emSvg }, { montarLoja }, { TIPOS }] = await Promise.all([trazer('arte/vendedor.js'), trazer('arte/pena.js'), trazer('conta/loja.js'), trazer('conta/tipos.js')])
  const quadros = so && TIPOS[so] ? Object.keys(CARAS).filter((c) => c !== 'abaixado').map((c) => [so, c, 7]) : Object.keys(TIPOS).flatMap((t) => (so ? so.split(',').map(Number) : [7, 8]).map((s) => [t, 'neutro', s]))
  const [col, w, h] = [so && TIPOS[so] ? 5 : 6, 460, 620]
  const passos = []
  quadros.forEach(([tipo, cara, semente], i) => {
    const { vendedor } = montarLoja(tipo, semente)
    const c = CARAS[cara === 'neutro' && !(so && TIPOS[so]) ? ['neutro', 'contente', 'orgulho', 'pensando', 'desconfiado', 'pressa'][i % 6] : cara]
    const [x, y] = [(i % col) * w + w / 2, Math.floor(i / col) * h + 560]
    passos.push({ t: 'g', x, y, giro: 0, ex: 0.95, ey: 0.95, px: 0, py: 0, op: 1 }, ...pintarVendedor(vendedor.aparencia, c, 'corpo'), { t: 'c', d: 'M-240 0L240 0L240 60L-240 60Z', tinta: '#8d6640', op: 1 }, ...pintarVendedor(vendedor.aparencia, c, 'bracos'), { t: 'f' })
  })
  const [W, H] = [col * w, Math.ceil(quadros.length / col) * h]
  return emSvg(passos, W, H, `<rect width="${W}" height="${H}" fill="#cbb490"/>`)
}

/** A cena montada de cada ofício: parede, mercadoria, ele e o balcão. */
async function cenas(quais, semente = '7') {
  const [{ pintarParede, pintarBalcao, lugaresDe }, { pintarVendedor, CARAS }, { pintarItem }, { emSvg }, { montarLoja }, { TIPOS }] = await Promise.all([trazer('arte/cenarios.js'), trazer('arte/vendedor.js'), trazer('arte/itens.js'), trazer('arte/pena.js'), trazer('conta/loja.js'), trazer('conta/tipos.js')])
  const tipos = quais ? quais.split(',') : Object.keys(TIPOS)
  const col = Math.min(3, tipos.length)
  const passos = []
  tipos.forEach((tipo, i) => {
    const { vendedor, estoque } = montarLoja(tipo, Number(semente))
    const g = (x, y, s) => ({ t: 'g', x, y, giro: 0, ex: s, ey: s, px: 0, py: 0, op: 1 })
    passos.push({ ...g((i % col) * 1930 + 960, Math.floor(i / col) * 1090, 1), corta: 'M-960 0L960 0L960 1080L-960 1080Z' }, ...pintarParede(tipo, 7))
    const vista = estoque.filter((m) => !m.escondida)
    const vagas = lugaresDe(tipo, vista.length)
    vista.forEach((m, k) => { const l = vagas[k]; passos.push(g(l.x - 50 * l.s, l.y - 97 * l.s, l.s), ...pintarItem(m.item), { t: 'f' }) })
    passos.push(g(0, 640, 1), ...pintarVendedor(vendedor.aparencia, CARAS.neutro, 'corpo'), { t: 'f' }, ...pintarBalcao(tipo, 7), g(0, 640, 1), ...pintarVendedor(vendedor.aparencia, CARAS.neutro, 'bracos'), { t: 'f' }, { t: 'f' })
  })
  return emSvg(passos, col * 1930 - 10, Math.ceil(tipos.length / col) * 1090 - 10)
}

async function main() {
  const [pasta, qual = 'itens', ...resto] = process.argv.slice(2)
  if (!pasta) throw new Error('uso: folha.cjs <pasta> itens|cenas|vendedores')
  fs.mkdirSync(pasta, { recursive: true })
  const faz = { itens, vendedores, cenas }
  if (!faz[qual]) throw new Error(`folha desconhecida: ${qual}`)
  const svg = await faz[qual](...resto)
  const saida = path.join(pasta, `folha-${qual}${resto.length ? `-${resto[0]}` : ''}.jpg`)
  await sharp(Buffer.from(svg), { unlimited: true }).jpeg({ quality: 88 }).toFile(saida)
  console.log(saida)
}
main().catch((e) => { console.error(e.message); process.exit(1) })
