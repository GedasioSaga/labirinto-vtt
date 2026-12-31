// Pinta os quadrinhos dos seis estilos e dos mundos prontos em miniaturas/. Só precisa rodar quando o desenho muda.
//   TELA_DO_NODE=<caminho do módulo> node docs/design/mundo/fonte/miniaturas.cjs
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { abrir, recortar } = require('./folha.cjs')
const sharp = require(path.resolve(__dirname, '..', '..', '..', '..', 'node_modules', 'sharp'))

const L = 256, A = 160
const guardar = (tela, nome) => sharp(tela.toBuffer('image/png')).resize(L, A).webp({ quality: 74 }).toFile(path.join(__dirname, 'miniaturas', `${nome}.webp`))
;(async () => {
  const q = await abrir(), { PRONTOS, deFabrica } = await import(pathToFileURL(path.join(__dirname, 'conta', 'escolhas.js')).href)
  for (const p of PRONTOS) {
    q.pintor.trocarMundo(q.fazerMundo({ semente: p.semente, escolhas: { ...deFabrica(), ...p.muda } }))
    q.pintor.trocarEstilo(p.estilo || 'ilustrado', {})
    await guardar(recortar(q, 0, 60, 2052, L * 3, A * 3), `pronto-${p.id}`)
    // O recorte tem de tudo: castelo, mata, costa, serra e deserto. É o mesmo nos seis, para a diferença ser só o estilo.
    if (p === PRONTOS[0]) for (const e of q.LISTA_DE_ESTILOS) { q.pintor.trocarEstilo(e, { semPecas: true }); await guardar(recortar(q, 560, 330, 620, L * 3, A * 3), `estilo-${e}`) }
  }
})().catch((e) => { console.error(e); process.exit(1) })
