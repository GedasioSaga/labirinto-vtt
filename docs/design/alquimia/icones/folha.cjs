// Monta a folha dos ícones da alquimia: cada um grande e a 44 px (o tamanho da mochila), no fundo escuro do app.
//   node docs/design/alquimia/icones/folha.cjs [saida.jpg] [--cores] [--so "Flor Solar,Flor Lunar"]
// `--cores` troca a folha pela das seis formas cheias em seis cores, para conferir que qualquer cor serve. Sem navegador:
// a folha é um SVG só, com os ícones dentro, e o `sharp` a converte.
const fs = require('node:fs')
const path = require('node:path')
const sharp = require('sharp')
require('./icones.js')

const { icone, ingredientes, frascos } = globalThis.IconesDaAlquimia

const args = process.argv.slice(2)
const lugarDoSo = args.indexOf('--so')
const so = lugarDoSo < 0 ? undefined : args[lugarDoSo + 1].split(',')
const cores = args.includes('--cores')
const saida = path.resolve(args.find((a) => a.endsWith('.jpg')) ?? path.join(__dirname, 'folha.jpg'))
const CORES = ['#d2464e', '#e8c33a', '#4fae6a', '#3f7fd6', '#efe9f4', '#2f2a3a']
const TETO = 300 * 1024

const COLUNAS = 6
const CELA = { larga: 196, alta: 178 }
const GRANDE = 142
const NA_MOCHILA = 44

const itens = cores ? frascos.flatMap((nome) => CORES.map((cor) => [nome, cor])) : [...ingredientes, ...frascos].filter((nome) => so === undefined || so.includes(nome)).map((nome) => [nome])
const posto = (svg, x, y) => svg.replace('<svg ', `<svg x="${x}" y="${y}" `)
const cela = ([nome, cor], i) => {
  const x = 12 + (i % COLUNAS) * CELA.larga
  const y = 10 + Math.floor(i / COLUNAS) * CELA.alta
  const [px, py] = [x + CELA.larga - NA_MOCHILA - 8, y + GRANDE - NA_MOCHILA + 4]
  return posto(icone(nome, cor, GRANDE), x - 6, y)
    + `<rect x="${px - 3}" y="${py - 3}" width="${NA_MOCHILA + 6}" height="${NA_MOCHILA + 6}" rx="7" fill="#1a1410"/>` + posto(icone(nome, cor, NA_MOCHILA), px, py)
    + `<text x="${x + CELA.larga / 2 - 8}" y="${y + GRANDE + 22}" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="13" fill="#e8dcc6">${nome}${cor ? ` ${cor}` : ''}</text>`
}
const larga = 1200
const alta = 16 + Math.ceil(itens.length / COLUNAS) * CELA.alta
const folha = `<svg xmlns="http://www.w3.org/2000/svg" width="${larga}" height="${alta}"><rect width="100%" height="100%" fill="#241d17"/>${itens.map(cela).join('')}</svg>`

;(async () => {
  let quality = 90
  const pintar = () => sharp(Buffer.from(folha)).jpeg({ quality, chromaSubsampling: '4:4:4' }).toBuffer()
  let foto = await pintar()
  while (foto.length > TETO && quality > 50) {
    quality -= 6
    foto = await pintar()
  }
  fs.writeFileSync(saida, foto)
  console.log(`${saida} ${larga}x${alta}, ${Math.round(foto.length / 1024)} KB, ${itens.length} ícones, qualidade ${quality}`)
})()
