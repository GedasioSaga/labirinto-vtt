// Folha de provas sem navegador: a mesma conta e o mesmo pintor da página, direto do node para PNG.
// Rodar da raiz do repositório:
//   node docs/design/cidades/fonte/folha.cjs <pasta de saída> [semente[:x,y,largura,altura:nível] ...]
// Sem sementes: 6 cidades de longe numa folha só e 3 recortes de perto.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { pecas, pintorNoNode, daRaiz, PASTA } = require('./montar.cjs')

const sharp = daRaiz('sharp')
const LADO = 256
const PALETAS = ['barro', 'vinho', 'barro', 'ardosia', 'musgo', 'palha']

async function main() {
  const [saida, ...pedidos] = process.argv.slice(2)
  if (!saida) throw new Error('diga a pasta de saída')
  fs.mkdirSync(saida, { recursive: true })
  const trazer = (nome) => import(pathToFileURL(path.join(PASTA, nome)).href)
  const { cenaPronta } = await trazer('cenaPronta.js')
  const { cenaDoMestre, ladoEmQuadrados } = await trazer('cena.js')
  const { abrirCasa, conferir } = await trazer('cidade.js')
  const pintor = pintorNoNode().criarPintor(pecas())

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
  const gravar = (r, nome) => sharp(r.px, { raw: { width: r.L, height: r.A, channels: 3 } }).png().toFile(path.join(saida, nome))
  const contar = (r, nome) => console.log(`${nome}: ${r.quantos} azulejos, ${r.ms.toFixed(1)} ms cada`)

  if (pedidos.length) {
    for (const pedido of pedidos) {
      const [semente, caixa, nivel = '1', paleta = 'barro', abrir] = pedido.split(':')
      let estado = cenaPronta(Number(semente), { paleta })
      const onde = caixa ? caixa.split(',').map(Number) : [0, 0, estado.largura, estado.altura]
      if (abrir) for (const c of estado.casas) if (c[1] > onde[0] && c[1] < onde[0] + onde[2] && c[2] > onde[1] && c[2] < onde[1] + onde[3]) estado = abrirCasa(estado, c[0]).estado
      const r = recortar(estado, onde, Number(nivel))
      const nome = `s${semente}-n${nivel}${caixa ? `-${onde.join('_')}` : ''}${abrir ? '-aberta' : ''}.png`
      await gravar(r, nome)
      contar(r, nome)
    }
    return
  }
  const partes = []
  for (let s = 1; s <= 6; s += 1) {
    const estado = cenaPronta(s, { paleta: PALETAS[s - 1] })
    const r = recortar(estado, [0, 0, estado.largura, estado.altura], 3)
    contar(r, `semente ${s} (${estado.casas.length} casas, faltas ${JSON.stringify(conferir(estado))})`)
    partes.push({ input: await sharp(r.px, { raw: { width: r.L, height: r.A, channels: 3 } }).png().toBuffer(), left: ((s - 1) % 3) * (r.L + 8), top: Math.floor((s - 1) / 3) * (r.A + 8), L: r.L, A: r.A })
  }
  const { L, A } = partes[0]
  await sharp({ create: { width: L * 3 + 16, height: A * 2 + 8, channels: 3, background: '#121214' } }).composite(partes).png().toFile(path.join(saida, 'folha-6-sementes.png'))
  for (const [s, x, y] of [[1, 82, 76], [4, 50, 60], [6, 110, 90]]) {
    const r = recortar(cenaPronta(s, { paleta: PALETAS[s - 1] }), [x, y, 44, 30], 0)
    contar(r, `perto ${s}`)
    await gravar(r, `perto-${s}.png`)
  }
}

main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})
