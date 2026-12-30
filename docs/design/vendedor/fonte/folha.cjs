// As folhas de prova sem navegador: o mesmo desenho da página, em SVG, virado em JPG. Rodar da raiz do repositório:
//   node docs/design/vendedor/fonte/folha.cjs <pasta> itens|cenarios [ferreiro,feira]
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const sharp = require(path.join(RAIZ, 'node_modules', 'sharp'))
const trazer = (nome) => import(pathToFileURL(path.join(__dirname, nome)).href)
const grupo = (x, y, s, corta) => ({ t: 'g', x, y, giro: 0, ex: s, ey: s, px: 0, py: 0, op: 1, corta })
const letreiro = (x, y, texto, tam) => `<text x="${x}" y="${y}" font-family="Sitka Display, Constantia, Georgia" font-size="${tam}" fill="#f1e4c4">${texto}</text>`

async function itens() {
  const [{ pintarItem }, { emSvg }, { ITENS }] = await Promise.all([trazer('arte/itens.js'), trazer('arte/pena.js'), trazer('conta/catalogo.js')])
  const ids = Object.keys(ITENS)
  const [col, lado] = [12, 150]
  const passos = ids.flatMap((id, i) => [grupo(12 + (i % col) * lado, 12 + Math.floor(i / col) * lado, 1.28), ...pintarItem(id), { t: 'f' }])
  const [w, h] = [col * lado + 12, Math.ceil(ids.length / col) * lado + 12]
  return emSvg(passos, w, h, `<rect width="${w}" height="${h}" fill="#b89b76"/>`)
}

/** Cada lugar com a vitrine, algumas coisas dele e o nome embaixo. */
async function cenarios(quais) {
  const [{ pintarMiniatura }, { pintarItem }, { emSvg }, { CENARIOS }] = await Promise.all([trazer('arte/cenarios.js'), trazer('arte/itens.js'), trazer('arte/pena.js'), trazer('conta/cenarios.js')])
  const lista = quais ? quais.split(',') : Object.keys(CENARIOS)
  const col = Math.min(3, lista.length)
  const [w, h, e] = lista.length === 1 ? [2008, 950, 1] : [1004, 475, 0.5]
  const canto = (i) => [(i % col) * (w + 16) + 12, Math.floor(i / col) * (h + 60) + 12]
  const passos = lista.flatMap((lugar, i) => { const [x, y] = canto(i); return [grupo(x + w / 2, y, e, 'M-1004 0L1004 0L1004 950L-1004 950Z'), ...pintarMiniatura(lugar, CENARIOS[lugar].prateleiras.flatMap(([, ids]) => ids).slice(0, 10), pintarItem), { t: 'f' }] })
  const [W, H] = [col * (w + 16) + 8, Math.ceil(lista.length / col) * (h + 60) + 8]
  const nomes = lista.map((lugar, i) => { const [x, y] = canto(i); return letreiro(x + 6, y + h + 34, CENARIOS[lugar].nome, 30) }).join('')
  return emSvg(passos, W, H, `<rect width="${W}" height="${H}" fill="#17120d"/>${nomes}`)
}

async function main() {
  const [pasta, qual = 'itens', ...resto] = process.argv.slice(2)
  const faz = { itens, cenarios }
  if (!pasta || !faz[qual]) throw new Error('uso: folha.cjs <pasta> itens|cenarios')
  fs.mkdirSync(pasta, { recursive: true })
  const saida = path.join(pasta, `folha-${qual}${resto.length ? `-${resto[0]}` : ''}.jpg`)
  await sharp(Buffer.from(await faz[qual](...resto)), { unlimited: true }).jpeg({ quality: 86 }).toFile(saida)
  console.log(saida)
}
main().catch((e) => { console.error(e.message); process.exit(1) })
