// Folha de provas sem navegador: a mesma conta e o mesmo pintor da página, direto do node para PNG.
// Rodar da raiz do repositório:
//   node docs/design/cavernas/fonte/folha.cjs <pasta de saída> [tipo:semente[:rocha[:x,y,largura,altura[:nivel]]] ...]
// Sem pedidos: os 5 tipos nas 6 rochas, de longe, numa folha só, e 4 recortes de perto.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { pecas, daRaiz, PASTA } = require('./montar.cjs')

const sharp = daRaiz('sharp')
const LADO = 256

async function main() {
  const [saida, ...pedidos] = process.argv.slice(2)
  if (!saida) throw new Error('diga a pasta de saída')
  fs.mkdirSync(saida, { recursive: true })
  const trazer = (nome) => import(pathToFileURL(path.join(PASTA, nome)).href)
  const { CAVERNAS, cavernaPronta } = await trazer('cavernaPronta.js')
  const { cenaDoMestre, ladoEmQuadrados } = await trazer('cena.js')
  const { mudarAparencia } = await trazer('gestos.js')
  const { ROCHAS } = await trazer('cores.js')
  const { criarPintor } = await trazer('pintor.js')
  const pintor = criarPintor(await pecas())

  /** Um recorte do mapa, em quadrados, num nível do pintor. */
  function recortar(estado, [x, y, w, h], nivel) {
    pintor.trocarCena(cenaDoMestre(estado))
    const lado = ladoEmQuadrados(nivel)
    const escala = LADO / lado
    const [L, A] = [Math.round(w * escala), Math.round(h * escala)]
    const [ox, oy] = [Math.round(x * escala), Math.round(y * escala)]
    const px = Buffer.alloc(L * A * 3)
    let ms = 0
    let quantos = 0
    for (let j = Math.floor(oy / LADO); j * LADO < oy + A; j += 1) {
      for (let i = Math.floor(ox / LADO); i * LADO < ox + L; i += 1) {
        const t = performance.now()
        const azulejo = pintor.pintarAzulejo(nivel, i, j)
        ms += performance.now() - t
        quantos += 1
        for (let v = 0; v < LADO; v += 1) {
          const yy = j * LADO + v - oy
          if (yy < 0 || yy >= A) continue
          for (let u = 0; u < LADO; u += 1) {
            const xx = i * LADO + u - ox
            if (xx < 0 || xx >= L) continue
            const o = (v * LADO + u) * 4
            const q = (yy * L + xx) * 3
            px[q] = azulejo[o]
            px[q + 1] = azulejo[o + 1]
            px[q + 2] = azulejo[o + 2]
          }
        }
      }
    }
    return { px, L, A, ms: ms / quantos, quantos }
  }
  const imagem = (r) => sharp(r.px, { raw: { width: r.L, height: r.A, channels: 3 } }).png()
  const contar = (r, nome) => console.log(`${nome}: ${r.quantos} azulejos, ${r.ms.toFixed(1)} ms cada`)
  const pronta = (tipo, semente, rocha) => {
    const estado = cavernaPronta(tipo, semente)
    return rocha ? mudarAparencia(estado, { rocha }).estado : estado
  }

  if (pedidos.length) {
    for (const pedido of pedidos) {
      const [tipo, semente, rocha, caixa, nivel = '1'] = pedido.split(':')
      const estado = pronta(tipo, Number(semente || 1), rocha)
      const onde = caixa ? caixa.split(',').map(Number) : [0, 0, estado.largura, estado.altura]
      const r = recortar(estado, onde, Number(nivel))
      const nome = `${tipo}-${semente}-${estado.aparencia.rocha}-n${nivel}${caixa ? `-${onde.join('_')}` : ''}.png`
      await imagem(r).toFile(path.join(saida, nome))
      contar(r, nome)
    }
    return
  }
  const partes = []
  const tipos = Object.keys(CAVERNAS)
  const rochas = Object.keys(ROCHAS)
  for (const [i, tipo] of tipos.entries()) {
    for (const [j, rocha] of rochas.entries()) {
      const estado = pronta(tipo, i + 1, rocha)
      const r = recortar(estado, [0, 0, estado.largura, estado.altura], 4)
      partes.push({ input: await imagem(r).toBuffer(), left: i * (r.L + 6), top: j * (r.A + 6), L: r.L, A: r.A })
    }
    console.log(tipo, 'pronto')
  }
  const { L, A } = partes[0]
  await sharp({ create: { width: tipos.length * (L + 6) - 6, height: rochas.length * (A + 6) - 6, channels: 3, background: '#121214' } }).composite(partes).png().toFile(path.join(saida, 'folha-5-tipos-6-rochas.png'))
}

main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})
