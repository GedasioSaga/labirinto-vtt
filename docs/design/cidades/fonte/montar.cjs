// Monta a página do protótipo: empacota o código com o esbuild da raiz, pinta no node os objetos do programa
// (árvore, poço, horta, torre, móveis) e as plantas das casas, e cola tudo em docs/design/cidades/index.html,
// que abre com dois cliques, sem servidor. Nada do programa é alterado: client/src é só lido.
// Rodar da raiz do repositório: node docs/design/cidades/fonte/montar.cjs   (--de-novo repinta as peças)
const crypto = require('node:crypto')
const fs = require('node:fs')
const os = require('node:os')
const path = require('node:path')
const deHoje = require('./hoje/pecasDeHoje.cjs')
const doAlto = require('./altas/pecasDoAlto.cjs')
const doTerreno = require('./terreno/pecasDoTerreno.cjs')
const brancas = require('./branca/pecasBrancas.cjs')

const PASTA = __dirname
const RAIZ = path.resolve(PASTA, '..', '..', '..', '..')
const FONTE = path.join(RAIZ, 'client', 'src').replaceAll(path.sep, '/')
const SAIDA = path.join(PASTA, '..', 'index.html')
/** Eram 3,25 MiB: as peças do deserto e da areia de ferro (camelos, tendas, ossadas, ouriços, pedras magnéticas) e a conta do terreno pediram mais. */
const TETO_DA_PAGINA = 3.75 * 1024 * 1024
/** Pixels do objeto por quadrado: o programa pinta a 56 e o mapa tem 40 px por quadrado. */
const PX = 40
const ESCALA = PX / 56

const daRaiz = (nome) => require(path.join(RAIZ, 'node_modules', nome))

/** [nome, tipo, casasW, casasH, giro, semente] */
const MOVEIS = [
  ['poco', 'poco', 2, 2, 0, 3], ['chafariz', 'chafariz', 4, 4, 0, 3], ['estatua', 'estatua', 2, 2, 0, 3],
  ['horta0', 'horta', 3, 2, 0, 3], ['horta90', 'horta', 3, 2, 90, 5], ['galinheiro0', 'galinheiro', 3, 2, 0, 3], ['galinheiro90', 'galinheiro', 3, 2, 90, 4],
  ['troncos0', 'troncos', 2, 1, 0, 3], ['troncos90', 'troncos', 2, 1, 90, 4], ['varal0', 'varalDeRoupa', 3, 1, 0, 3], ['varal90', 'varalDeRoupa', 3, 1, 90, 5],
  ['laranjeira', 'laranjeiraEmCanteiro', 2, 2, 0, 3], ['barraca0', 'barraca', 2, 2, 0, 3], ['barraca1', 'barraca', 2, 2, 0, 8], ['carroca', 'carroca', 2, 3, 0, 3], ['barril', 'barril', 1, 1, 0, 3],
  ['torre', 'torreDePedra', 4, 4, 0, 3], ['torreao', 'torreDePedra', 3, 3, 0, 5],
  ['cama', 'camaDeCasal', 2, 2, 0, 3], ['catre', 'catre', 1, 2, 0, 3], ['mesa', 'mesa', 2, 1, 0, 3], ['cadeira', 'cadeira', 1, 1, 0, 3],
  ['lareira', 'lareira', 2, 1, 0, 3], ['tapete', 'tapete', 2, 2, 0, 3], ['armario', 'armario', 2, 1, 0, 3], ['bau', 'bau', 1, 1, 0, 3],
  // O porto e a praia.
  ['farol', 'farol', 3, 3, 0, 3],
  ['rede', 'redeDePesca', 2, 1, 0, 3], ['barrilDePeixe', 'barrilDePeixe', 1, 1, 0, 3], ['caixoteDePeixe', 'caixoteDePeixe', 1, 0.7, 0, 3], ['banca', 'bancaDeFrutas', 2, 1, 0, 3],
  ['toldo', 'toldoListrado', 2, 2, 0, 3], ['cordas', 'cordasEnroladas', 1, 1, 0, 3], ['caixas', 'pilhaDeCaixas', 2, 2, 0, 3], ['sacos', 'sacosDeGrao', 1, 1, 0, 3],
  ['naufragio', 'barcoNaufragado', 7, 4, 0, 3], ['muroEmRuina0', 'muroEmRuina', 3, 2, 0, 3], ['muroEmRuina1', 'muroEmRuina', 2, 2, 90, 6],
  ...deHoje.POR_DENTRO,
]
/**
 * O que flutua, pintado nos quatro quartos de volta: o barco vira para qualquer lado e a luz nele erra no máximo 45 graus.
 * [nome, módulo, exportação, casasW, casasH, semente, cor da pintura]
 */
const BARCOS = [
  ['navio', 'navioAtracado', 'montarNavioAtracado', 13, 4.2, 3], ['navioDeDois', 'versoes/navioAtracadoVersoes', 'dois', 10, 3.6, 4],
  ['pesqueiro', 'versoes/navioAtracadoVersoes', 'pesca', 7, 2.8, 5], ['veleiro', 'barcoComVela', 'montarBarcoComVela', 5, 2.4, 3], ['cargueiro', 'versoes/barcoComVelaVersoes', 'carregado', 5.4, 2.6, 6],
  ['velaAberta', 'versoes/barcoComVelaVersoes', 'aberta', 5.4, 2.8, 4], ['balsa', 'jangada', 'montarJangada', 5.5, 3.4, 3], ['bote', 'bote', 'montarBote', 3, 1.4, 3],
  ['guindaste', 'guindasteDePorto', 'montarGuindasteDePorto', 3, 2, 3],
  ...deHoje.RODAS,
]
/** [nome, módulo, exportação, giro, semente] */
const COPAS = [
  ['copa0', 'copaRedonda', 'carimbo', 0.4, 2], ['copa1', 'copaRedonda', 'meiaLuz', 1.7, 5], ['copa2', 'copaRedonda', 'oliva', 2.9, 7], ['copa3', 'copaRedonda', 'aneis', 0.9, 4],
  ['copa4', 'copaGrande', 'carimbo', 0.2, 3], ['copa5', 'copaGrande', 'tresLobulos', 1.3, 6], ['copa6', 'copaAberta', 'carimbo', 2.2, 2],
  ['moita0', 'moitaDensa', 'carimbo', 0.3, 2], ['moita1', 'moitaDensa', 'comprida', 0.1, 4], ['moita2', 'moitaDensa', 'bolinha', 0, 3],
  ['palmeira0', 'palmeiraDeCima', 'carimbo', 0.3, 2], ['palmeira1', 'palmeiraDeCima', 'carimbo', 2.1, 5],
  ['rochaDoMar0', 'pedraDeMargem', 'carimbo', 0.2, 2], ['rochaDoMar1', 'pedraDeMargem', 'ardosia', 1.4, 5], ['rochedo0', 'rochedoFacetado', 'carimbo', 0, 2], ['rochedo1', 'rochedoFacetado', 'terra', 1.2, 4], ['pedraDaPraia', 'pedraMedia', 'areia', 0, 3],
]
const FRENTES = [[4, 5], [4, 6], [5, 5], [5, 6], [5, 8], [6, 6], [6, 7], [6, 8], [7, 6], [7, 8], [8, 6], [10, 8], [12, 8], [14, 8], [12, 11], [14, 12], [16, 14]]

/** Empacota um pedaço do programa para rodar no node. */
function doPrograma(codigo) {
  const r = daRaiz('esbuild').buildSync({
    stdin: { contents: codigo, resolveDir: PASTA, loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', target: 'es2022', logLevel: 'error',
    define: { 'import.meta.env': '{}', 'import.meta.glob': '__semArquivos', 'import.meta.url': '""' },
    banner: { js: 'const __semArquivos=()=>({});' },
  })
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', r.outputFiles[0].text)(modulo, modulo.exports, require)
  return modulo.exports
}

function pintarObjetos() {
  const modulos = [...new Set(COPAS.map((c) => c[1]))]
  const dosBarcos = [...new Set([...BARCOS.map((b) => b[1]), 'torreEmRuina'])]
  const p = doPrograma([
    ...modulos.map((m) => `export * as ${m} from '${FONTE}/carimbos/pintados/${m}'`),
    ...dosBarcos.map((m, i) => `export * as barcos${i} from '${FONTE}/texturas/meioTermo/moveis/${m}'`),
    `export { criarPecas } from '${FONTE}/texturas/meioTermo/moveis/motor'`,
    `export { girarCena } from '${FONTE}/texturas/meioTermo/moveis/tresQuartos'`,
    `export { materialDaPeca, G } from '${FONTE}/texturas/meioTermo/moveis/contexto'`,
    `export { pintarMovel } from '${FONTE}/texturas/meioTermo/moveis/index'`,
    `export { pintarCena } from '${FONTE}/texturas/meioTermo/moveis/motor'`,
  ].join('\n'))
  // O programa devolve a origem na medida da cena (56 por quadrado) e o tamanho já na escala pedida.
  const pronto = (nome, i) => ({ nome, x: i.limites.x0 * ESCALA, y: i.limites.y0 * ESCALA, w: i.limites.W, h: i.limites.H, pixels: Buffer.from(i.pixels.buffer, i.pixels.byteOffset, i.pixels.byteLength) })
  // Estes barcos não estão no índice do programa: a cena deles é montada direto.
  const barco = ([nome, modulo, qual, casasW, casasH, semente, pintura]) => {
    const m = p[`barcos${dosBarcos.indexOf(modulo)}`]
    const montar = m[qual] || Object.values(m).find((v) => typeof v === 'object' && v[qual])[qual]
    const [w, h] = [casasW * p.G, casasH * p.G]
    const materiais = { madeira: p.materialDaPeca('carvalho'), pano: p.materialDaPeca('linho'), pedra: p.materialDaPeca('granito'), ferragens: p.materialDaPeca('ferro'), corda: p.materialDaPeca('corda'), ...(pintura ? { pintura: p.materialDaPeca(pintura) } : null) }
    return [0, 1, 2, 3].map((quartos) => {
      const cena = { partes: [], sombras: [] }
      montar({ w, h, hw: w / 2, hh: h / 2, g: p.G, lado: 'lado', m: materiais, peca: p.criarPecas(semente), forma: 'retangular', curva: 0, variante: 0, giro: 0 }, cena)
      return pronto(`${nome}${quartos * 90}`, p.pintarCena(p.girarCena(cena, quartos), ESCALA))
    })
  }
  return [
    ...BARCOS.flatMap(barco),
    { ...barco(['', 'torreEmRuina', 'montarTorreEmRuina', 5, 5, 3])[0], nome: 'torreEmRuina' },
    ...MOVEIS.map(([nome, tipo, casasW, casasH, giro, semente]) => pronto(nome, p.pintarMovel({ tipo, lado: 'lado', materiais: [], casasW, casasH, giro, semente }, ESCALA))),
    ...COPAS.map(([nome, modulo, qual, giro, semente]) => pronto(nome, p.pintarCena(p[modulo][qual].cena(giro, semente), ESCALA))),
    ...deHoje.DA_RUA.flatMap(([nome, tipo, casasW, casasH, semente]) => [0, 90, 180, 270].map((giro) => pronto(`${nome}${giro}`, p.pintarMovel({ tipo, lado: 'lado', materiais: [], casasW, casasH, giro, semente }, ESCALA)))),
    ...deHoje.pintarNaves(),
    ...doAlto.pintarPecasDoAlto(),
    ...doTerreno.pintarPecasDoTerreno(),
    ...brancas.pintarPecasBrancas(),
  ]
}

/** Os cômodos de cada modelo de casa, pelo gerador de plantas do programa; o pequeno demais fica um cômodo só. */
function fazerPlantas() {
  const p = doPrograma([
    `export { gerarPlantas } from '${FONTE}/regras/interior/planta/gerador'`,
    `export { programaDaCasa } from '${FONTE}/regras/interior/planta/programa'`,
  ].join('\n'))
  return FRENTES.map(([w, d], modelo) => {
    const grade = { colunas: w, linhas: d, dentro: new Uint8Array(w * d).fill(1) }
    const entrada = { casa: (d - 1) * w + (w >> 1), lado: 'sul' }
    const boas = []
    for (const [tipo, padrao] of [['familia', 'medio'], ['familia', 'pobre'], ['umComodo', 'pobre']]) {
      const programa = p.programaDaCasa(tipo, 'medieval', padrao, w * d)
      const r = programa && p.gerarPlantas(grade, { entrada, programa, vez: 1 + modelo })
      if (r && !r.recusa) boas.push(...r.plantas)
    }
    // Debaixo de um telhado só não cabe quintal: fica a planta com mais cômodos que não tenha um.
    const fechadas = boas.filter((v) => !v.comodos.some((c) => c.comodo.uso === 'quintal')).sort((a, b) => b.comodos.length - a.comodos.length || a.faltas - b.faltas)
    if (fechadas.length) return daPlanta(fechadas[0], w, d)
    return mobiliar({ w, d, paredes: [], portas: [], comodos: [{ uso: 'umComodo', casas: Array.from({ length: w * d }, (_, i) => i) }] })
  })
}

function daPlanta(planta, w, d) {
  const portas = new Set(planta.portas.flatMap((x) => [...x.arestas]))
  // A aresta vira um risco em quadrados, com a origem no canto de trás da casa.
  const risco = (chave) => {
    const i = chave >> 1
    const [x, y] = [i % w, Math.floor(i / w)]
    return (chave & 1) === 0 ? [x + 1, y, x + 1, y + 1] : [x, y + 1, x + 1, y + 1]
  }
  return mobiliar({
    w, d,
    paredes: planta.paredes.filter((a) => !portas.has(a)).map(risco),
    portas: [...portas].map(risco),
    comodos: planta.comodos.map((c) => ({ uso: c.comodo.uso, casas: [...c.casas] })),
  })
}

const MOVEIS_DO_USO = {
  quarto: [['cama', 2, 2], ['bau', 1, 1], ['armario', 2, 1]],
  cozinha: [['lareira', 2, 1], ['mesa', 2, 1], ['barril', 1, 1]],
  umComodo: [['lareira', 2, 1], ['catre', 1, 2], ['mesa', 2, 1], ['cadeira', 1, 1], ['bau', 1, 1]],
  despensa: [['barril', 1, 1], ['barril', 1, 1]],
}
const MOVEIS_DA_SALA = [['lareira', 2, 1], ['mesa', 2, 1], ['cadeira', 1, 1], ['armario', 2, 1]]

/** Poucos móveis, encostados no fundo, sem tapar porta: é o bastante para a casa aberta se ler. */
function mobiliar(planta) {
  const { w, d } = planta
  const ocupada = new Uint8Array(w * d)
  for (const [x0, y0, x1] of planta.portas) {
    const casas = x0 === x1 ? [[x0 - 1, y0], [x0, y0]] : [[x0, y0 - 1], [x0, y0]]
    for (const [x, y] of casas) if (x >= 0 && y >= 0 && x < w && y < d) ocupada[y * w + x] = 1
  }
  ocupada[(d - 1) * w + (w >> 1)] = 1
  ocupada[(d - 2) * w + (w >> 1)] = 1
  const moveis = []
  for (const c of planta.comodos) {
    const dentro = new Set(c.casas)
    for (const [nome, mw, mh] of MOVEIS_DO_USO[c.uso] || (/quarto|camara/i.test(c.uso) ? MOVEIS_DO_USO.quarto : /corredor|hall|entrada/i.test(c.uso) ? [] : MOVEIS_DA_SALA)) {
      const lugar = c.casas.find((i) => {
        const [x, y] = [i % w, Math.floor(i / w)]
        if (nome === 'lareira' && y > 0 && dentro.has(i - w)) return false
        for (let v = 0; v < mh; v += 1) for (let u = 0; u < mw; u += 1) if (x + u >= w || y + v >= d || !dentro.has((y + v) * w + x + u) || ocupada[(y + v) * w + x + u]) return false
        return true
      })
      if (lugar === undefined) continue
      const [x, y] = [lugar % w, Math.floor(lugar / w)]
      for (let v = 0; v < mh; v += 1) for (let u = 0; u < mw; u += 1) ocupada[(y + v) * w + x + u] = 1
      moveis.push([nome, x + mw / 2, y + mh / 2])
    }
  }
  return { w, d, paredes: planta.paredes, portas: planta.portas, comodos: planta.comodos.map((c) => ({ uso: c.uso, casas: c.casas })), moveis }
}

/** As peças pintadas, guardadas na pasta temporária: repintar leva alguns segundos. */
function pecas(deNovo = false) {
  const chave = crypto.createHash('sha1').update(fs.readFileSync(__filename)).update(fs.readFileSync(path.join(PASTA, 'hoje', 'pecasDeHoje.cjs'))).update(fs.readFileSync(path.join(PASTA, 'altas', 'pecasDoAlto.cjs'))).update(fs.readFileSync(path.join(PASTA, 'branca', 'pecasBrancas.cjs'))).update(fs.readFileSync(path.join(PASTA, 'terreno', 'pecasDoTerreno.cjs'))).digest('hex').slice(0, 12)
  const guarda = path.join(os.tmpdir(), `cidades-pecas-${chave}.json`)
  if (!deNovo && fs.existsSync(guarda)) {
    const lido = JSON.parse(fs.readFileSync(guarda, 'utf8'))
    const deTexto = (o) => ({ ...o, pixels: Buffer.from(o.pixels, 'base64') })
    return { plantas: lido.plantas, objetos: lido.objetos.map(deTexto), ladrilhos: lido.ladrilhos.map(deTexto) }
  }
  const prontas = { plantas: fazerPlantas(), objetos: pintarObjetos(), ladrilhos: pintarLadrilhos() }
  const emTexto = (o) => ({ ...o, pixels: o.pixels.toString('base64') })
  fs.writeFileSync(guarda, JSON.stringify({ plantas: prontas.plantas, objetos: prontas.objetos.map(emTexto), ladrilhos: prontas.ladrilhos.map(emTexto) }))
  return prontas
}

const CHAOS = ['grama', 'terra-batida', 'cascalho', 'paralelepipedo', 'lajotas', 'areia']

/** Os ladrilhos de chão do programa, já pintados: fazê-los na página atrasaria a primeira imagem em mais de um segundo. */
function pintarLadrilhos() {
  const p = doPrograma([
    `export { texturaDoCatalogo } from '${FONTE}/texturas/catalogo'`,
    `export { pixelsDoLadrilho, LADO_DO_LADRILHO } from '${FONTE}/texturas/ladrilhos'`,
  ].join('\n'))
  return CHAOS.map((id) => {
    const t = p.texturaDoCatalogo(id)
    const lado = t.lado || p.LADO_DO_LADRILHO
    return { id, lado, casas: t.casas, vida: t.vida, pixels: Buffer.from(p.pixelsDoLadrilho(t.cor, lado).buffer) }
  })
}

function empacotar(arquivo, opcoes = {}) {
  return daRaiz('esbuild').buildSync({
    entryPoints: [path.join(PASTA, arquivo)], bundle: true, write: false, minify: true, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', logLevel: 'error',
    alias: { '@programa': FONTE }, define: { 'import.meta.env': '{}' }, ...opcoes,
  }).outputFiles[0].text
}

/** O pintor rodando no node, com as mesmas peças da página (é ele que faz a folha de provas). */
function pintorNoNode() {
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', empacotar('pintor.js', { format: 'cjs', platform: 'node', minify: false }))(modulo, modulo.exports, require)
  return modulo.exports
}

async function montar(deNovo) {
  const sharp = daRaiz('sharp')
  const { plantas, objetos, ladrilhos } = pecas(deNovo)
  const imagens = await Promise.all(objetos.map(async (o) => {
    const webp = await sharp(o.pixels, { raw: { width: o.w, height: o.h, channels: 4 } }).webp({ quality: 90, alphaQuality: 100, effort: 6 }).toBuffer()
    return { nome: o.nome, x: o.x, y: o.y, w: o.w, h: o.h, url: `data:image/webp;base64,${webp.toString('base64')}` }
  }))
  // O ladrilho vai sem opacidade e com pouca perda: ele cobre o mapa inteiro.
  const chaos = await Promise.all(ladrilhos.map(async ({ pixels, ...resto }) => {
    const webp = await sharp(pixels, { raw: { width: resto.lado, height: resto.lado, channels: 4 } }).removeAlpha().webp({ quality: 92, effort: 6 }).toBuffer()
    return { ...resto, w: resto.lado, h: resto.lado, url: `data:image/webp;base64,${webp.toString('base64')}` }
  }))
  const motor = empacotar('motor.js')
  const conta = empacotar('contaNoWorker.js')
  const pagina = empacotar('entrada.js')
  const css = fs.readFileSync(path.join(PASTA, 'estilo.css'), 'utf8')
  for (const codigo of [motor, conta, pagina]) if (/<\/script/i.test(codigo)) throw new Error('o pacote tem "</script" e quebraria a página')
  const partes = {
    '/*ESTILO*/': css,
    '/*PECAS*/': JSON.stringify({ plantas, objetos: imagens, ladrilhos: chaos }),
    '/*MOTOR*/': motor,
    '/*CONTA*/': conta,
    '/*PAGINA*/': pagina,
  }
  let html = fs.readFileSync(path.join(PASTA, 'pagina.html'), 'utf8')
  for (const [marca, texto] of Object.entries(partes)) {
    if (!html.includes(marca)) throw new Error(`pagina.html sem a marca ${marca}`)
    html = html.replace(marca, () => texto)
  }
  const bytes = Buffer.byteLength(html)
  if (bytes > TETO_DA_PAGINA) throw new Error(`a página ficou com ${(bytes / 1048576).toFixed(2)} MB; o teto é ${TETO_DA_PAGINA / 1048576}`)
  fs.writeFileSync(SAIDA, html)
  return { bytes, motor: motor.length, pagina: pagina.length }
}

module.exports = { pecas, pintorNoNode, daRaiz, PASTA }

if (require.main === module) {
  montar(process.argv.includes('--de-novo')).then((r) => console.log(`index.html: ${(r.bytes / 1024).toFixed(0)} KB (pintor ${(r.motor / 1024).toFixed(0)} KB, página ${(r.pagina / 1024).toFixed(0)} KB)`))
}
