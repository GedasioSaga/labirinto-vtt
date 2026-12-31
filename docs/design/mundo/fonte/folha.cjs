// Folha de provas sem navegador: a mesma conta e o mesmo pintor da página, direto do node para imagem.
// O node não traz tela de desenho. Diga onde está um módulo compatível (o @napi-rs/canvas serve) em TELA_DO_NODE.
//   TELA_DO_NODE=<caminho do módulo> node docs/design/mundo/fonte/folha.cjs <saida.jpg> "<receita>" [estilo|todos] [largura] [x,y,largura]
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

async function abrir() {
  if (!process.env.TELA_DO_NODE) throw new Error('falta TELA_DO_NODE com o caminho do módulo de desenho')
  const { createCanvas, Path2D, GlobalFonts } = require(process.env.TELA_DO_NODE)
  const trazer = (n) => import(pathToFileURL(path.join(__dirname, n)).href)
  for (const n of ['titulo', 'antiga', 'antigaItalica', 'atlas', 'atlasItalica', 'reta']) GlobalFonts.registerFromPath(path.join(__dirname, 'letras', `${n}.woff2`), n)
  const { usarTela } = await trazer('pintor/cores.js')
  usarTela((w, h) => createCanvas(w, h))
  const { criarPintor } = await trazer('pintor/pintor.js'), { fazerMundo } = await trazer('conta/mundo.js'), { lerReceita } = await trazer('conta/escolhas.js'), { LISTA_DE_ESTILOS } = await trazer('pintor/estilos.js'), { nivelPara } = await trazer('conta/rotulos.js')
  return { createCanvas, fazerMundo, lerReceita, LISTA_DE_ESTILOS, nivelPara, pintor: criarPintor({ Caminho: Path2D }) }
}
/** Junta os azulejos de um recorte, como a página faz. */
function recortar(q, x, y, larguraU, L, A) {
  const escala = L / larguraU, nivel = q.nivelPara(escala), tela = q.createCanvas(L, A), g = tela.getContext('2d'), P = 512
  for (let j = 0; j < A; j += P) for (let i = 0; i < L; i += P) g.drawImage(q.pintor.pintar(x + i / escala, y + j / escala, P, P, nivel, escala), i, j)
  return tela
}
module.exports = { abrir, recortar }

if (require.main === module) (async () => {
  const [saida, receita, estilo = '', larg = '1540', recorte] = process.argv.slice(2), q = await abrir(), lida = q.lerReceita(receita, q.LISTA_DE_ESTILOS)
  if (lida.erro) throw new Error(lida.erro)
  let t = performance.now()
  const mundo = q.fazerMundo(lida), msMundo = performance.now() - t, lista = estilo === 'todos' ? q.LISTA_DE_ESTILOS : (estilo || lida.estilo || 'ilustrado').split(','), L = Number(larg), [x, y, lu] = recorte ? recorte.split(',').map(Number) : [0, 0, 2052], A = Math.round(L * 1440 / 2052)
  t = performance.now(); q.pintor.trocarMundo(mundo); const msPreparo = performance.now() - t
  for (const e of lista) {
    t = performance.now(); q.pintor.trocarEstilo(e, {}); const ms1 = performance.now() - t; t = performance.now()
    const c = recortar(q, x, y, lu, L, A), nome = lista.length > 1 ? saida.replace(/(\.\w+)$/, `-${e}$1`) : saida
    fs.writeFileSync(nome, c.toBuffer(/\.png$/.test(nome) ? 'image/png' : 'image/jpeg', /\.png$/.test(nome) ? undefined : 90))
    console.log(`${e}: mundo ${msMundo.toFixed(0)} ms, preparo ${msPreparo.toFixed(0)}, estilo ${ms1.toFixed(0)}, pintura ${(performance.now() - t).toFixed(0)} -> ${path.basename(nome)}`)
  }
})().catch((e) => { console.error(e); process.exit(1) })
