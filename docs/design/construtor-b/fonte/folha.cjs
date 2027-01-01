// A folha de provas: pinta um pedaço do mapa no node, sem navegador, e grava um JPG.
// node docs/design/construtor-b/fonte/folha.cjs <saida.jpg> <cidade|grande|vazio> <x0,y0,x1,y1> [nivel] [noite]
const { pecas, noNode, daRaiz } = require('./montar.cjs')

async function folha(estado, [x0, y0, x1, y1], nivel, saida, { noite = false, pintor = null, O = noNode('oficina.js') } = {}) {
  const p = pintor || O.criarPintor(pecas())
  p.trocarCena(O.criarCena().atualizar(estado, { tudo: true, noite }).delta)
  const S = O.LADO_DO_AZULEJO
  const l = O.ladoEmQuadrados(nivel)
  const [i0, j0, i1, j1] = [Math.floor(x0 / l), Math.floor(y0 / l), Math.ceil(x1 / l), Math.ceil(y1 / l)]
  const [L, A] = [(i1 - i0) * S, (j1 - j0) * S]
  const tudo = Buffer.alloc(L * A * 4)
  let pior = 0
  const desde = performance.now()
  for (let j = j0; j < j1; j += 1) for (let i = i0; i < i1; i += 1) {
    const t = performance.now()
    const bytes = p.pintarAzulejo(nivel, i, j)
    pior = Math.max(pior, performance.now() - t)
    for (let y = 0; y < S; y += 1) Buffer.from(bytes.buffer, y * S * 4, S * 4).copy(tudo, ((j - j0) * S + y) * L * 4 + (i - i0) * S * 4)
  }
  const n = (i1 - i0) * (j1 - j0)
  await daRaiz('sharp')(tudo, { raw: { width: L, height: A, channels: 4 } }).removeAlpha().jpeg({ quality: 84 }).toFile(saida)
  return { L, A, azulejos: n, media: (performance.now() - desde) / n, pior }
}
module.exports = { folha }

if (require.main === module) {
  const [saida, qual, janela, nivel = '1', noite] = process.argv.slice(2)
  const O = noNode('oficina.js')
  let estado = O.terrenoVazio()
  if (qual === 'grande') estado = O.cidadeGrande()
  for (const passo of qual === 'cidade' ? O.passosDaCidade() : []) { const r = passo(estado); if (r) ({ estado } = r) }
  folha(estado, janela.split(',').map(Number), Number(nivel), saida, { noite: Boolean(noite), O }).then((r) => console.log(`${r.L}x${r.A}, ${r.azulejos} azulejos, ${r.media.toFixed(0)} ms em média, pior ${r.pior.toFixed(0)} ms`))
}
