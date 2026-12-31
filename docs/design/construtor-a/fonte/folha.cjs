// Folha de provas sem navegador: a mesma cidade e o mesmo pintor da página, direto do node para JPG.
// Rodar da raiz do repositório:
//   node docs/design/construtor-a/fonte/folha.cjs <pasta de saída> <vazio|vila|cidade|enorme>[:estilo] <semente> [x,y,largura,altura:nível ...]
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { pecas, pintorNoNode, daRaiz, PASTA } = require('./montar.cjs')

const sharp = daRaiz('sharp')
const LADO = 256
const PX = 40

/** Pinta um recorte da cidade, em quadrados, num nível do pintor. */
function recortar(pintor, [x, y, w, h], nivel) {
  const escala = PX / 2 ** nivel
  const [L, A] = [Math.round(w * escala), Math.round(h * escala)]
  const [ox, oy] = [Math.round(x * escala), Math.round(y * escala)]
  const px = Buffer.alloc(L * A * 3)
  const tempos = []
  for (let j = Math.floor(oy / LADO); j * LADO < oy + A; j += 1) {
    for (let i = Math.floor(ox / LADO); i * LADO < ox + L; i += 1) {
      const t = performance.now()
      const azulejo = pintor.pintarAzulejo(nivel, i, j)
      tempos.push(performance.now() - t)
      for (let v = Math.max(0, oy - j * LADO); v < LADO && j * LADO + v - oy < A; v += 1) {
        for (let u = Math.max(0, ox - i * LADO); u < LADO && i * LADO + u - ox < L; u += 1) {
          const o = (v * LADO + u) * 4
          const q = ((j * LADO + v - oy) * L + i * LADO + u - ox) * 3
          px[q] = azulejo[o]
          px[q + 1] = azulejo[o + 1]
          px[q + 2] = azulejo[o + 2]
        }
      }
    }
  }
  tempos.sort((a, b) => a - b)
  return { foto: sharp(px, { raw: { width: L, height: A, channels: 3 } }), quantos: tempos.length, meio: tempos[tempos.length >> 1], pior: tempos[tempos.length - 1] }
}

/** Um pintor já com a cidade inteira dentro. */
async function pintorCom(cidade) {
  const { coisasDe, aguaDaCena, portoDaCena } = await import(pathToFileURL(path.join(PASTA, 'cena.js')).href)
  const pintor = pintorNoNode().criarPintor(pecas())
  const por = []
  for (const tabela of ['ruas', 'casas', 'plantas', 'areas', 'muros']) for (const r of cidade.mesa.t[tabela].values()) por.push({ dono: r.id, coisas: coisasDe(cidade, tabela, r) })
  por.push({ dono: 'porto', coisas: portoDaCena(cidade) })
  pintor.mudar({ por, agua: aguaDaCena(cidade) })
  return pintor
}

async function main() {
  const [saida, qual = 'vazio', semente = '7', ...recortes] = process.argv.slice(2)
  if (!saida) throw new Error('diga a pasta de saída')
  fs.mkdirSync(saida, { recursive: true })
  const { terrenoVazio, cidadePronta } = await import(pathToFileURL(path.join(PASTA, 'mundo.js')).href)
  const { crescer } = await import(pathToFileURL(path.join(PASTA, 'gestos.js')).href)
  const [tamanho, estilo = 'medieval'] = qual.split(':')
  const cidade = terrenoVazio(7)
  if (tamanho !== 'vazio') {
    cidadePronta(cidade, Number(semente), tamanho, estilo)
    crescer(cidade, 1e5)
  }
  process.stdout.write(`${cidade.mesa.t.casas.size} casas, faltas ${cidade.conferir().length}\n`)
  const pintor = await pintorCom(cidade)
  for (const pedido of recortes.length ? recortes : [`0,0,${cidade.mesa.largura},${cidade.mesa.altura}:4`]) {
    const [caixa, nivel = '1'] = pedido.split(':')
    const r = recortar(pintor, caixa.split(',').map(Number), Number(nivel))
    const nome = `${tamanho}-${estilo}-s${semente}-n${nivel}-${caixa.replaceAll(',', '_')}.jpg`
    await r.foto.jpeg({ quality: 86 }).toFile(path.join(saida, nome))
    process.stdout.write(`${nome}: ${r.quantos} azulejos, ${r.meio.toFixed(0)} ms no meio, ${r.pior.toFixed(0)} ms no pior\n`)
  }
}

module.exports = { recortar, pintorCom }

if (require.main === module) main()
