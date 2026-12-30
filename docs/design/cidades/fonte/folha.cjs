// Folha de provas sem navegador: a mesma conta e o mesmo pintor da página, direto do node para PNG.
// Rodar da raiz do repositório:
//   node docs/design/cidades/fonte/folha.cjs <pasta de saída> [tipo] [noite] [lava] [jpg] [semente[:x,y,largura,altura:nível] ...]
//   node docs/design/cidades/fonte/folha.cjs <pasta de saída> receita "<receita copiada da página>" [jpg] [semente[:recorte] ...]
// Com a receita valem o tipo, as escolhas, o estilo e a hora dela; a semente é a de cada foto.
// Os tipos: murada, costeira, arquipelago, moderna, scifi, montanhosa e subterranea. Na subterranea, `noite` é o escuro dela.
// Sem sementes: 6 cidades de longe numa folha só e recortes de perto. O balanço das ondas e os barcos que navegam só
// existem na página; aqui a água sai parada.
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')
const { pecas, pintorNoNode, daRaiz, PASTA } = require('./montar.cjs')

const sharp = daRaiz('sharp')
const LADO = 256
const PALETAS = ['barro', 'vinho', 'barro', 'ardosia', 'musgo', 'palha']

async function main() {
  const [saida, ...pedido] = process.argv.slice(2)
  const comReceita = pedido[0] === 'receita' ? pedido.splice(0, 2)[1] : null
  const emJpg = pedido.includes('jpg')
  const resto = pedido.filter((v) => v !== 'jpg')
  if (!saida) throw new Error('diga a pasta de saída')
  fs.mkdirSync(saida, { recursive: true })
  const trazer = (nome) => import(pathToFileURL(path.join(PASTA, nome)).href)
  const { TIPOS, tipoPeloId } = await trazer('tipos.js')
  const { lerReceita, prontaDaReceita } = await trazer('escolhas/receita.js')
  const receita = comReceita && lerReceita(comReceita)
  const tipo = receita ? tipoPeloId(receita.tipo) : tipoPeloId(TIPOS.some((t) => t.id === resto[0]) ? resto.shift() : 'murada')
  const noite = resto[0] === 'noite' && Boolean(resto.shift())
  const lava = resto[0] === 'lava' && Boolean(resto.shift())
  const pedidos = resto
  const { cenaPronta } = await trazer('cenaPronta.js')
  const { cenaDoMestre, ladoEmQuadrados } = await trazer('cena.js')
  const { abrirCasa, conferir, partesDaMuralha } = await trazer(tipo.deHoje ? 'hoje/ferramentaDaFolha.js' : 'cidade.js')
  const { TINTA_DA_NOITE, escurecerDeNoite } = await trazer('hoje/noite.js')
  const { TINTA_DA_CAVERNA } = await trazer('altas/luzDaCaverna.js')
  const tinta = tipo.noAlto ? TINTA_DA_CAVERNA : TINTA_DA_NOITE
  const { TINTAS_DA_HORA } = await trazer('hora.js')
  const { partesDaRua } = await trazer('ruas.js')
  const { aguaEm, beiraEm, campoDoEstado, PRAIA } = await trazer('agua.js')
  const pronta = (semente, paleta) => (receita ? prontaDaReceita({ ...receita, semente }) : lava ? { ...tipo.pronta(semente), fundo: 'lava' } : tipo.id !== 'murada' ? tipo.pronta(semente) : cenaPronta(semente, { paleta }))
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
        if (noite) escurecerDeNoite(azulejo, pintor.luz(), undefined, tinta)
        else if (estado.hora) escurecerDeNoite(azulejo, pintor.luz(), estado.luz, TINTAS_DA_HORA[estado.hora])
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
  const emArquivo = (foto, nome) => (emJpg ? foto.jpeg({ quality: 86 }).toFile(path.join(saida, nome.replace(/png$/, 'jpg'))) : foto.png().toFile(path.join(saida, nome)))
  const gravar = (r, nome) => emArquivo(sharp(r.px, { raw: { width: r.L, height: r.A, channels: 3 } }), nome)
  const contar = (r, nome) => console.log(`${nome}: ${r.quantos} azulejos, ${r.ms.toFixed(1)} ms cada`)

  if (pedidos.length) {
    for (const pedido of pedidos) {
      const [semente, caixa, nivel = '1', paleta = 'barro', abrir] = pedido.split(':')
      let estado = pronta(Number(semente), paleta)
      const onde = caixa ? caixa.split(',').map(Number) : [0, 0, estado.largura, estado.altura]
      if (abrir) for (const c of estado.casas) if (c[1] > onde[0] && c[1] < onde[0] + onde[2] && c[2] > onde[1] && c[2] < onde[1] + onde[3]) estado = abrirCasa(estado, c[0]).estado
      const r = recortar(estado, onde, Number(nivel))
      const nome = `${tipo.id !== 'murada' ? `${tipo.id}-` : ''}${noite ? 'noite-' : ''}s${semente}-n${nivel}${caixa ? `-${onde.join('_')}` : ''}${abrir ? '-aberta' : ''}.png`
      await gravar(r, nome)
      contar(r, nome)
    }
    return
  }
  const cidades = PALETAS.map((paleta, k) => pronta(k + 1, paleta))
  const fotos = []
  for (const [k, estado] of cidades.entries()) {
    const r = recortar(estado, [0, 0, estado.largura, estado.altura], 3)
    contar(r, `${tipo.id}, semente ${k + 1} (${estado.casas.length} casas, faltas ${JSON.stringify(conferir(estado))})`)
    fotos.push(r)
  }
  // As cidades de água não têm todas o mesmo tamanho: a folha usa a maior.
  const [L, A] = [Math.max(...fotos.map((r) => r.L)), Math.max(...fotos.map((r) => r.A))]
  const partes = await Promise.all(fotos.map(async (r, k) => ({
    input: await sharp(r.px, { raw: { width: r.L, height: r.A, channels: 3 } }).png().toBuffer(), left: (k % 3) * (L + 8), top: Math.floor(k / 3) * (A + 8),
  })))
  await emArquivo(sharp({ create: { width: L * 3 + 16, height: A * 2 + 8, channels: 3, background: '#121214' } }).composite(partes), `folha-6-sementes${tipo.id !== 'murada' ? `-${tipo.id}` : ''}${noite ? '-noite' : ''}${lava ? '-lava' : ''}.png`)
  if (tipo.deHoje || (receita && tipo.id !== 'imperio')) return
  for (const [nome, semente, x, y] of tipo.id === 'imperio' ? monumentosDePerto(cidades) : tipo.noAlto ? doAltoDePerto(cidades) : tipo.temAgua ? dePerto(cidades) : [['perto-1', 1, 104, 91], ['perto-4', 4, 72, 75], ['perto-6', 6, 132, 105]]) {
    const { largura, altura } = cidades[semente - 1]
    const r = recortar(cidades[semente - 1], [Math.max(0, Math.min(largura - 44, x - 22)), Math.max(0, Math.min(altura - 30, y - 15)), 44, 30], 0)
    contar(r, nome)
    await gravar(r, `${nome}${noite ? '-noite' : ''}${lava ? '-lava' : ''}.png`)
  }

  /** Um de cada monumento da capital, e o portão grande da avenida. */
  function monumentosDePerto(estados) {
    const achados = new Map()
    for (const [k, estado] of estados.entries()) {
      for (const m of estado.monumentos) if (!achados.has(m.tipo)) achados.set(m.tipo, [`imperio-${m.tipo}`, k + 1, m.x, m.y])
      const muro = estado.muralhas.at(-1)
      const portao = muro && partesDaMuralha(estado, muro).portoes.reduce((a, b) => (b.vao > a.vao ? b : a))
      if (portao && !achados.has('portao')) achados.set('portao', ['imperio-portao', k + 1, portao.x, portao.y])
    }
    return [...achados.values()]
  }

  /** O que cada cidade do alto e do fundo tem para mostrar de perto. */
  function doAltoDePerto(estados) {
    const achados = new Map()
    const achar = (nome, semente, p) => { if (p && !achados.has(nome)) achados.set(nome, [`${tipo.id}-${nome}`, semente, ...p]) }
    const meio = (linha) => linha[Math.floor(linha.length / 2)]
    for (const [k, estado] of estados.entries()) {
      const { lances, pontes, marcos, quedas, fachadas } = cenaDoMestre(estado).relevo
      for (const l of lances) achar(l.tipo, k + 1, meio(l.linha))
      for (const p of pontes) achar(`ponte-de-${p.tipo}`, k + 1, meio(p.linha))
      for (const m of marcos) achar(m.tipo, k + 1, [m.x, m.y])
      // O rio da garganta também muda de andar fora do mapa: a foto é da que se vê inteira.
      for (const q of quedas.filter((v) => v.x > 20 && v.y > 14 && v.x < estado.largura - 20 && v.y < estado.altura - 14)) achar('cachoeira', k + 1, [q.x, q.y])
      for (const f of fachadas) achar('fachada', k + 1, [f.x, f.y])
    }
    return [...achados.values()]
  }

  /** O que cada cidade de água tem para mostrar de perto: `[nome, semente, x, y]`. */
  function dePerto(estados) {
    const achados = new Map()
    const achar = (nome, semente, p) => { if (p && !achados.has(nome)) achados.set(nome, [`${tipo.id}-${nome}`, semente, ...p]) }
    const meio = (linha) => linha[Math.floor(linha.length / 2)]
    for (const [k, estado] of estados.entries()) {
      for (const rua of estado.ruas) for (const obra of partesDaRua(estado, rua).obras) achar({ casas: 'ponte-com-casas', pedra: 'ponte-de-pedra', madeira: 'ponte-de-madeira' }[obra.tipo] || obra.tipo, k + 1, meio(obra.linha))
      for (const m of estado.marcos) achar(m.tipo, k + 1, [m.x, m.y])
      const campo = campoDoEstado(estado)
      for (let y = 20; y < estado.altura - 20 && !achados.has('praia'); y += 2) for (let x = 20; x < estado.largura - 20; x += 2) if (Math.abs(aguaEm(campo, x, y)) < 0.5 && beiraEm(campo, x, y) === PRAIA) achar('praia', k + 1, [x, y])
    }
    return [...achados.values()]
  }
}

main().catch((erro) => {
  console.error(erro)
  process.exitCode = 1
})
