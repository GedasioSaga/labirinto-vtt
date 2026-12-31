// As miniaturas das gavetas: cada peça é pintada de verdade, pelo mesmo pintor do mapa, num terreno de brinquedo. O que
// o botão mostra é o que nasce. Rodam na montagem da página; aqui não há desenho à mão.
const path = require('node:path')
const { pathToFileURL } = require('node:url')

/** O tamanho em pixels: o dobro do que a gaveta mostra, para letra e telha ficarem nítidas. */
const [LARGURA, ALTURA] = [184, 116]
const MAPA = [96, 72]

async function miniaturas({ recortar, pintorCom }) {
  const trazer = (nome) => import(pathToFileURL(path.join(__dirname, nome)).href)
  const [{ Mesa }, { Cidade }, g, t, { ESTILOS, LAVOURAS, PLANTAS, PREDIOS, RUAS, SOLTAS, TELHADOS, ZONAS }] = await Promise.all(['mesa.js', 'cidade.js', 'gestos.js', 'terreno.js', 'catalogo.js'].map(trazer))
  const prontas = {}
  /** `montar(c)` arruma o terreno; `largo` é quantos quadrados cabem na largura do botão, com o meio em (48, 36). */
  async function fazer(id, largo, montar, meio = [48, 36]) {
    const c = new Cidade(new Mesa(...MAPA, 7))
    montar(c)
    g.crescer(c, 500)
    const alto = (largo * ALTURA) / LARGURA
    const nivel = largo > 40 ? 1 : 0
    const { foto } = recortar(await pintorCom(c), [meio[0] - largo / 2, meio[1] - alto / 2, largo, alto], nivel)
    const webp = await foto.resize(LARGURA, ALTURA, { fit: 'fill', kernel: 'lanczos3' }).webp({ quality: 84, effort: 6 }).toBuffer()
    prontas[id] = `data:image/webp;base64,${webp.toString('base64')}`
  }
  const inteira = { caixa: [0, 0, ...MAPA], dentro: () => true }
  const certo = (r) => { if (!r.ok) throw new Error(`miniatura: ${r.frase}`) }

  for (const r of RUAS) await fazer(`rua:${r.id}`, 17, (c) => certo(g.porRua(c, [[30, 40], [42, 34], [54, 38], [68, 31]], { tipo: r.id, nascem: null })))
  for (const [tipo, zona] of Object.entries(ZONAS)) {
    if (zona.chao) continue
    for (const estilo of Object.keys(ESTILOS)) {
      await fazer(`zona:${tipo}:${estilo}`, tipo === 'templo' || tipo === 'nobre' ? 46 : tipo === 'porto' ? 42 : 30, (c) => {
        certo(g.porRua(c, [[4, 36], [92, 36]], { tipo: ESTILOS[estilo].rua, nascem: { tipo, estilo }, lados: 'ed', reta: true }))
      }, tipo === 'templo' ? [45, 27] : tipo === 'nobre' ? [46, 30] : [47, 34])
    }
  }
  await fazer('zona:plantacao', 34, (c) => certo(t.porArea(c, 'plantacao', { contorno: [[36, 29], [59, 27], [61, 44], [35, 45]] }, { giro: 0.4 })))
  await fazer('zona:praca', 32, (c) => certo(t.porArea(c, 'praca', { contorno: Array.from({ length: 18 }, (_, k) => [48 + Math.cos(k * 0.349) * 13, 36 + Math.sin(k * 0.349) * 9.6]) })))
  for (const p of PREDIOS) await fazer(`predio:${p.id}`, Math.max(p.casa.w, p.casa.d * 1.4) * 1.75, (c) => certo(g.porPredio(c, p.id, { x: 48, y: 36, giro: 0 }, { estilo: 'medieval', cores: null })))
  for (const s of SOLTAS) await fazer(`solta:${s.id}`, s.raio * 5.4, (c) => certo(t.porSolta(c, s.id, [48, 36])))
  for (const grupo of Object.keys(PLANTAS)) await fazer(`planta:${grupo}`, 15, (c) => certo(t.plantar(c, grupo, inteira, grupo === 'pedra' ? 0.7 : 0.8)))
  for (const [id] of LAVOURAS) await fazer(`lavoura:${id}`, 14, (c) => certo(t.porArea(c, 'plantacao', { contorno: [[20, 14], [76, 14], [76, 58], [20, 58]] }, { lavoura: id, giro: 0.5 })))
  for (const [forma] of TELHADOS) {
    await fazer(`telhado:${forma}`, 15, (c) => {
      const r = g.porPredio(c, forma === 'patio' ? 'casarao' : 'casa', { x: 48, y: 36, giro: 0 }, { estilo: 'medieval', cores: null })
      certo(r)
      certo(g.mudarCasa(c, r.valor, forma === 'patio' ? { telhado: { forma } } : { w: 8, d: 6, andares: 1, telhado: { forma, ...(['cubo', 'cupula', 'cone', 'abobada'].includes(forma) ? { cor: '#4270b0' } : null) } }))
    }, forma === 'patio' ? [48, 36] : [48, 37])
  }
  const mar = [[-4, -4], [52, -4], [47, 24], [50, 50], [46, 76], [-4, 76]]
  await fazer('agua:rio', 36, (c) => certo(t.porAgua(c, 'rio', [[26, 26], [40, 40], [54, 32], [72, 42]], { raio: 4 })))
  await fazer('agua:lago', 40, (c) => certo(t.porAgua(c, 'lago', [[36, 32], [48, 26], [60, 32], [58, 44], [44, 46], [36, 42]])))
  await fazer('agua:mar', 40, (c) => certo(t.porAgua(c, 'mar', mar)))
  await fazer('agua:terra', 40, (c) => { certo(t.porAgua(c, 'mar', mar)); certo(t.porAgua(c, 'terra', [[52, 30], [34, 34], [54, 42]], { raio: 7 })) })
  await fazer('obra:quebramar', 46, (c) => { certo(t.porAgua(c, 'mar', mar)); certo(t.porObra(c, 'quebramar', [[50, 24], [38, 24], [32, 34], [34, 46]])) }, [42, 36])
  await fazer('obra:pier', 34, (c) => { certo(t.porAgua(c, 'mar', mar)); certo(t.porObra(c, 'pier', [[52, 36], [30, 36]])) }, [42, 36])
  await fazer('obra:cais', 34, (c) => { certo(t.porAgua(c, 'mar', mar)); certo(t.porObra(c, 'cais', [[50, 18], [48, 28], [50, 40], [49, 54]])) }, [46, 36])
  await fazer('muro', 40, (c) => { certo(g.porRua(c, [[48, 10], [48, 62]], { tipo: 'pedra', nascem: null, reta: true })); certo(t.porMuro(c, [[20, 32], [38, 36], [58, 36], [78, 30]], { largura: 2.4 })) })
  return prontas
}

module.exports = { miniaturas, LARGURA, ALTURA }
