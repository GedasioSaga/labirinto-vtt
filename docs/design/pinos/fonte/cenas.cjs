// As três cenas do protótipo (vila, caverna e salão), pintadas no node com a arte do próprio programa: chãos, telhados, móveis e árvores saem de
// client/src, e a pedra da caverna, do pintor de docs/design/cavernas. Nada é alterado, só lido.
// Rodar da raiz do repositório: node docs/design/pinos/fonte/cenas.cjs [vila|caverna|salao]   (grava fonte/imagens/<cena>.webp)
const fs = require('node:fs')
const path = require('node:path')
const { pathToFileURL } = require('node:url')

const RAIZ = path.resolve(__dirname, '..', '..', '..', '..')
const FONTE = path.join(RAIZ, 'client', 'src').replaceAll(path.sep, '/')
const CAVERNAS = path.join(RAIZ, 'docs', 'design', 'cavernas', 'fonte')
const PASTA = path.join(__dirname, 'imagens')
const daRaiz = (n) => require(path.join(RAIZ, 'node_modules', n))
const sharp = daRaiz('sharp')

/** O mapa: 40 x 25 casas, 52 pixels cada uma. */
const [CASAS_L, CASAS_A, PX] = [40, 25, 52]
const [L, A] = [CASAS_L * PX, CASAS_A * PX]
/** O programa mede o móvel em 56 por casa e o telhado em 50. */
const ESCALA = PX / 56
const QUALIDADE = 76

let programa = null
function doPrograma() {
  if (programa) return programa
  const PINTADOS = ['copaRedonda', 'copaGrande', 'florzinhasSoltas', 'moitaDensa', 'moitaEmRoseta', 'capimEmEstrela']
  const codigo = [
    ...PINTADOS.map((m) => `export * as ${m} from '${FONTE}/carimbos/pintados/${m}'`),
    `export { pintarMovel } from '${FONTE}/texturas/meioTermo/moveis/index'`,
    `export { pintarCena } from '${FONTE}/texturas/meioTermo/moveis/motor'`,
    `export { texturaDoCatalogo } from '${FONTE}/texturas/catalogo'`,
    `export { pixelsDoLadrilho } from '${FONTE}/texturas/ladrilhos'`,
    `export { pintarTelhado } from '${FONTE}/texturas/telhado'`,
  ].join('\n')
  const r = daRaiz('esbuild').buildSync({
    stdin: { contents: codigo, resolveDir: __dirname, loader: 'ts' },
    bundle: true, write: false, format: 'cjs', platform: 'node', target: 'es2022', logLevel: 'error',
    define: { 'import.meta.env': '{}', 'import.meta.glob': '__semArquivos', 'import.meta.url': '""' },
    banner: { js: 'const __semArquivos=()=>({});' },
  })
  const modulo = { exports: {} }
  new Function('module', 'exports', 'require', r.outputFiles[0].text)(modulo, modulo.exports, require)
  programa = modulo.exports
  return programa
}

// ---------------------------------------------------------------- peças soltas: tudo vira uma imagem com o canto de cima à esquerda
const cru = (p, w, h, canais = 4) => sharp(Buffer.from(p.buffer, p.byteOffset, p.byteLength), { raw: { width: w, height: h, channels: canais } })
const doSvg = (corpo) => sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${L}" height="${A}" viewBox="0 0 ${L} ${A}">${corpo}</svg>`), { unlimited: true }).png().toBuffer()

/** O chão inteiro com um ladrilho do programa (8 casas de lado). `claro` e `cor` casam as pedras com a cena. */
async function chao(id, { lado = 8, claro = 1, cor = 1 } = {}) {
  const p = doPrograma()
  const t = p.texturaDoCatalogo(id)
  if (!t) throw new Error(`sem o chão ${id}`)
  const n = Math.round(lado * PX)
  const peca = await cru(p.pixelsDoLadrilho(t.cor, 512), 512, 512).resize(n, n).removeAlpha().modulate({ brightness: claro, saturation: cor }).png().toBuffer()
  return sharp({ create: { width: L, height: A, channels: 3, background: '#777777' } }).composite([{ input: peca, tile: true, gravity: 'northwest' }]).png().toBuffer()
}
/** Um chão só dentro do desenho (SVG branco). `rasga`: quanto a beira treme, em pixels. */
async function recortado(imagem, desenho, rasga = 0) {
  const filtro = rasga ? `<filter id="r" filterUnits="userSpaceOnUse" x="0" y="0" width="${L}" height="${A}"><feTurbulence type="fractalNoise" baseFrequency="0.035" numOctaves="3" seed="7"/><feDisplacementMap in="SourceGraphic" scale="${rasga}" xChannelSelector="R" yChannelSelector="G"/><feGaussianBlur stdDeviation="0.8"/></filter>` : ''
  const mascara = await doSvg(`<defs>${filtro}</defs><g${rasga ? ' filter="url(#r)"' : ''} fill="#fff" stroke="none">${desenho}</g>`)
  return sharp(imagem).ensureAlpha().composite([{ input: mascara, blend: 'dest-in' }]).png().toBuffer()
}
/** Um móvel do programa, com o meio na casa (x, y). `giro` em graus. */
async function movel(tipo, x, y, w, h, { giro = 0, semente = 3, materiais = [] } = {}) {
  const i = doPrograma().pintarMovel({ tipo, lado: 'lado', materiais, casasW: w, casasH: h, giro, semente }, ESCALA)
  return pousar(i, x, y, giro)
}
async function pintado(modulo, qual, x, y, { giro = 0.4, semente = 3, tam = 1 } = {}) {
  const p = doPrograma()
  return pousar(p.pintarCena(p[modulo][qual].cena(giro, semente), ESCALA * tam), x, y, 0, tam)
}
async function pousar(i, x, y, giro, tam = 1) {
  const { W, H, x0, y0 } = i.limites
  const e = ESCALA * tam
  let [cx, cy, w, h] = [x0 * e + W / 2, y0 * e + H / 2, W, H]
  let dados = await cru(i.pixels, W, H).png().toBuffer()
  if (giro) {
    const r = await sharp(dados).rotate(giro, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer({ resolveWithObject: true })
    const a = (giro * Math.PI) / 180;
    [cx, cy] = [cx * Math.cos(a) - cy * Math.sin(a), cx * Math.sin(a) + cy * Math.cos(a)]
    dados = r.data
    w = r.info.width
    h = r.info.height
  }
  return dentro(dados, w, h, Math.round(x * PX + cx - w / 2), Math.round(y * PX + cy - h / 2))
}
/** Corta o que sai do mapa: o sharp não aceita peça pendurada para fora. */
async function dentro(dados, w, h, left, top) {
  const [cl, ct] = [Math.max(0, -left), Math.max(0, -top)]
  const [nw, nh] = [Math.min(w - cl, L - Math.max(0, left)), Math.min(h - ct, A - Math.max(0, top))]
  if (nw <= 0 || nh <= 0) return null
  if (cl || ct || nw !== w || nh !== h) dados = await sharp(dados).extract({ left: cl, top: ct, width: nw, height: nh }).png().toBuffer()
  return { input: dados, left: Math.max(0, left), top: Math.max(0, top) }
}
/** A copa está no alto: a sombra dela cai no chão, embaixo e à direita. */
const sombraDaCopa = (x, y, r) => `<ellipse cx="${(x + r * 0.2) * PX}" cy="${(y + r * 0.26) * PX}" rx="${r * PX}" ry="${r * 0.94 * PX}" fill="#1d2b1c" opacity="0.34"/>`

async function telhado(x, y, w, h, modelo, cor, chamine = true) {
  const G = 50
  const poligono = [[x, y], [x + w, y], [x + w, y + h], [x, y + h]].map(([a, b]) => ({ x: a * G, y: b * G }))
  const i = doPrograma().pintarTelhado(poligono, modelo, cor, PX / G, { chamine })
  return dentro(await cru(i.pixels, i.largura, i.altura).png().toBuffer(), i.largura, i.altura, Math.round(i.origemX * (PX / G)), Math.round(i.origemY * (PX / G)))
}
const poli = (pontos) => `<path d="M${pontos.map(([x, y]) => `${(x * PX).toFixed(1)} ${(y * PX).toFixed(1)}`).join('L')}Z"/>`
/** Uma faixa que segue os pontos, em casas. */
function faixa(pontos, largura, cor = '#fff') {
  let d = `M${pontos[0].map((v) => v * PX).join(' ')}`
  for (let i = 1; i < pontos.length - 1; i++) { const [a, b] = [pontos[i], pontos[i + 1]]; d += `Q${a[0] * PX} ${a[1] * PX} ${((a[0] + b[0]) / 2) * PX} ${((a[1] + b[1]) / 2) * PX}` }
  const f = pontos.at(-1)
  return `<path d="${d}L${f[0] * PX} ${f[1] * PX}" fill="none" stroke="${cor}" stroke-width="${largura * PX}" stroke-linecap="round" stroke-linejoin="round"/>`
}

// ---------------------------------------------------------------- a vila
async function vila() {
  const TRILHAS = [
    [[[-1, 12.6], [6, 12.2], [12, 13.4], [18, 13]], 2], [[[20, 13], [20.6, 18], [19.4, 22], [20.2, 26]], 2.1], [[[22, 12], [29, 11.4], [34, 12.6], [41, 12]], 2], [[[20, 12], [19.6, 7], [21, 3], [20.4, -1]], 1.8],
    [[[31, 12], [32.6, 17], [31.4, 19.6]], 1.3], [[[9, 12.6], [8.6, 16], [7.6, 18.4]], 1.3], [[[8.8, 12.4], [8.2, 9], [8, 7.6]], 1.2], [[[31, 11.6], [31.4, 8.6], [31, 7.4]], 1.3],
  ]
  const caminhos = TRILHAS.map((t) => faixa(...t)).join('')
  const praca = `<ellipse cx="${20 * PX}" cy="${12.8 * PX}" rx="${5.6 * PX}" ry="${4.7 * PX}"/>`
  const RIO = [[37.6, -1], [36.2, 4], [38, 8.6], [36.6, 13], [38.4, 18], [37.2, 26]]
  const ondas = Array.from({ length: 90 }, (_, i) => { const y = i * 15; const x = (37.2 + Math.sin(y / 170) * 0.9 + ((i * 7) % 5) * 0.34 - 0.7) * PX; return `<path d="M${x} ${y}q14 -6 28 0t26 2" fill="none" stroke="${i % 3 ? '#7fb3bd' : '#4a7f91'}" stroke-width="2.2" stroke-linecap="round" opacity="0.6"/>` }).join('')
  const agua = await sharp({ create: { width: L, height: A, channels: 3, background: '#5f97a6' } }).composite([{ input: await doSvg(ondas) }]).png().toBuffer()
  const manchas = Array.from({ length: 26 }, (_, i) => `<ellipse cx="${((i * 97) % 40) * PX}" cy="${((i * 53) % 25) * PX}" rx="${(1.6 + (i % 4) * 0.7) * PX}" ry="${(1.1 + (i % 3) * 0.6) * PX}"/>`).join('')
  const camadas = [
    { input: await recortado(await chao('grama-calma', { claro: 1.09, cor: 1.12 }), manchas, 60) },
    { input: await doSvg(`<g opacity="0.3">${TRILHAS.map(([p, w]) => faixa(p, w + 0.24, '#4b4a27')).join('')}</g>`) },
    { input: await recortado(await chao('terra', { claro: 1.06, cor: 0.94 }), caminhos, 26) },
    { input: await doSvg(`<ellipse cx="${20 * PX + 5}" cy="${12.8 * PX + 7}" rx="${5.65 * PX}" ry="${4.75 * PX}" fill="#3f3526" opacity="0.4"/>`) },
    { input: await recortado(await chao('calcamento', { claro: 1.95, cor: 1.5 }), praca, 12) },
    { input: await recortado(await chao('terra', { claro: 0.8 }), faixa(RIO, 3), 22) },
    { input: await recortado(agua, faixa(RIO, 2.5), 22) },
  ]
  const CASAS = [[5, 2.6, 6.4, 4.8, 'telhas', '#a8583f'], [12.8, 3, 4.8, 4, 'palha', '#c9a75e'], [23.4, 2.4, 5, 5, 'ardosia', '#5d6f80'], [30, 2.8, 4.4, 4.6, 'telhas', '#8a5a78'], [4.2, 18.4, 7, 4.6, 'ardosia', '#56707a'], [12.6, 18.8, 4.8, 4, 'telhas', '#7f8f55'], [23.6, 18.6, 5, 4.4, 'palha', '#bf9a55'], [29.4, 19.6, 5.4, 4, 'telhas', '#a8583f']]
  camadas.push({ input: await doSvg(`<g fill="#1d2418" opacity="0.38">${CASAS.map(([x, y, w, h]) => poli([[x + 0.1, y + 0.2], [x + w, y], [x + w + 0.42, y + 0.5], [x + w + 0.42, y + h + 0.5], [x + 0.5, y + h + 0.5], [x, y + h]])).join('')}</g>`) })
  for (const c of CASAS) camadas.push(await telhado(...c))
  const MOVEIS = [
    ['chafariz', 20, 12.6, 3, 3], ['quadroDeAvisos', 16.4, 9.7, 2, 1], ['barraca', 24.1, 15.3, 2.4, 1.8], ['bancaDeFrutas', 16, 15.8, 2.4, 1.3], ['toldoListrado', 25.2, 10.4, 2, 1.6],
    ['carroca', 28.2, 14.2, 3, 1.6, { giro: 12 }], ['barril', 26, 16.7, 0.9, 0.9], ['barril', 26.9, 17, 0.9, 0.9, { semente: 5 }], ['caixa', 14.6, 17, 1, 1], ['caixa', 13.7, 16.7, 0.9, 0.9, { semente: 8, giro: 10 }],
    ['lampiao', 15.7, 12.2, 0.6, 0.6], ['lampiao', 24.4, 12.4, 0.6, 0.6], ['poco', 33.2, 16.2, 1.7, 1.7], ['varalDeRoupa', 7, 9.4, 3, 1], ['horta', 3.2, 15.6, 3, 2], ['feno', 26.8, 8.6, 1.4, 1.1], ['bancoDePraca', 18, 9.1, 1.6, 0.7], ['bancoDePraca', 22.2, 16.6, 1.6, 0.7],
    ['placaDeSeta', 21.6, 21.6, 1, 1], ['estatua', 10.6, 10.4, 1.2, 1.2], ['fogueira', 34, 9.6, 1.4, 1.4], ['troncos', 32.6, 9.4, 1.5, 0.9, { giro: 90 }], ['ponte', 37.2, 12.4, 4.6, 2.2],
    ['canteiroDeFlores', 10.8, 8.4, 2, 0.8], ['canteiroDeFlores', 25.9, 23.8, 2, 0.8, { semente: 6 }], ['tocoComMachado', 2.6, 9.6, 1.2, 1.2], ['espantalho', 5.6, 16, 1, 1],
  ]
  for (const m of MOVEIS) camadas.push(await movel(...m))
  const VERDES = [['moitaDensa', 'carimbo', 12, 7.8], ['moitaDensa', 'comprida', 28.8, 17.6], ['moitaEmRoseta', 'carimbo', 3, 6.4], ['moitaDensa', 'bolinha', 22.6, 8.2], ['moitaDensa', 'bolinha', 17.7, 7.2], ['moitaEmRoseta', 'trio', 11.8, 23.6]]
  for (const [m, q, x, y] of VERDES) camadas.push(await pintado(m, q, x, y, { semente: Math.round(x) }))
  const livre = (x, y) => Math.hypot(x - 20, (y - 12.8) * 1.2) > 6.4 && Math.abs(y - 12.5) > 1.6 && !CASAS.some(([a, b, w, h]) => x > a - 0.6 && x < a + w + 0.8 && y > b - 0.6 && y < b + h + 0.8)
  for (let i = 0; i < 34; i++) {
    const [x, y] = [(i * 7.93 + 1.3) % 35, (i * 5.21 + 2.1) % 24.4]
    if (livre(x, y)) camadas.push(await pintado(i % 3 ? 'florzinhasSoltas' : 'capimEmEstrela', i % 3 ? ['carimbo', 'amarela', 'lilas', 'rosa', 'misturada'][i % 5] : 'carimbo', x, y, { semente: i + 1, giro: i }))
  }
  const COPAS = [['copaRedonda', 'carimbo', 1.8, 3.2, 1.5], ['copaGrande', 'carimbo', 2.2, 21.9, 1.7], ['copaRedonda', 'oliva', 34.4, 22.6, 1.4], ['copaRedonda', 'carimbo', 18, 2, 1.4], ['copaRedonda', 'oliva', 34.6, 1.4, 1.5], ['copaRedonda', 'carimbo', 11.6, 16, 1.1], ['copaRedonda', 'carimbo', 18, 20.4, 1.2], ['copaRedonda', 'oliva', 22.4, 23.6, 1], ['copaRedonda', 'carimbo', 34.2, 18.4, 1.2], ['copaRedonda', 'oliva', 1.2, 10.2, 1.1], ['copaRedonda', 'carimbo', 29, 9.2, 0.9]]
  camadas.push({ input: await doSvg(COPAS.map(([, , x, y, r]) => sombraDaCopa(x, y, r)).join('')) })
  for (const [m, q, x, y, r] of COPAS) camadas.push(await pintado(m, q, x, y, { tam: r / (m === 'copaGrande' ? 2.4 : 1.75), semente: Math.round(x * 3) }))
  return { fundo: await chao('grama-calma', { claro: 1.03 }), camadas }
}

// ---------------------------------------------------------------- a caverna
async function caverna(fechada = false) {
  const { pecas } = require(path.join(CAVERNAS, 'montar.cjs'))
  const trazer = (nome) => import(pathToFileURL(path.join(CAVERNAS, nome)).href)
  const [{ criarEstado }, g, { cenaDoMestre }, { criarPintor }] = await Promise.all(['caverna.js', 'gestos.js', 'cena.js', 'pintor.js'].map(trazer))
  let e = criarEstado(CASAS_L, CASAS_A, 11)
  const faz = (r) => { e = r.estado }
  const roda = (cx, cy, rx, ry) => Array.from({ length: 14 }, (_, k) => [cx + Math.cos((k / 14) * 6.283) * rx, cy + Math.sin((k / 14) * 6.283) * ry])
  faz(g.mudarAparencia(e, { rocha: 'cinza', pedras: 0.5, plantas: 0.6, umidade: 0.35 }))
  for (const [x, y, rx, ry] of [[7.4, 17.8, 5.4, 4.6], [20.4, 12, 7.2, 5.6], [33, 6.4, 5, 3.9], [32.6, 18.8, 5.2, 4], ...(fechada ? [] : [[8, 5, 4.2, 2.9]])]) faz(g.porSalao(e, roda(x, y, rx, ry), { colunas: 'nenhuma' }))
  for (const [pontos, larg] of [[[[-1, 19], [4, 18.6]], 3], [[[11, 16.4], [14.6, 14.4]], 3], [[[26, 10], [29.6, 8]], 2.8], [[[25, 15.6], [28.8, 17.8]], 2.8], [[[33, 9.6], [34, 15.4]], 2.4]]) faz(g.porTunel(e, pontos, larg))
  faz(g.porLiquido(e, [[17.6, 14.4], [20, 15.4], [23, 14.6]], 3.4))
  for (const [t, x, y] of [['tocha', 5.4, 14.6], ['tocha', 26.4, 11.4], ['lampiao', 12.6, 15], ['tocha', 31, 16.4], ['cristal', 35.4, 5.2], ['cristal', 30.4, 4.4], ...(fechada ? [] : [['cristal', 6.2, 4.2]]), ['cristal', 15.8, 9.6], ['tocha', 20.4, 7.4]]) {
    const r = g.porLuz(e, t, x, y)
    if (r.avisos?.length) console.log(t, x, y, r.avisos)
    else faz(r)
  }
  const pintor = criarPintor(await pecas())
  pintor.trocarCena(cenaDoMestre(e))
  const N = 256
  const [LL, AA] = [CASAS_L * 64, CASAS_A * 64]
  const pedacos = []
  for (let j = 0; j * N < AA; j++) {
    for (let i = 0; i * N < LL; i++) {
      const [w, h] = [Math.min(N, LL - i * N), Math.min(N, AA - j * N)]
      pedacos.push({ input: await cru(pintor.pintarAzulejo(0, i, j), N, N).extract({ left: 0, top: 0, width: w, height: h }).png().toBuffer(), left: i * N, top: j * N })
    }
  }
  const inteiro = await sharp({ create: { width: LL, height: AA, channels: 3, background: '#222222' } }).composite(pedacos).png().toBuffer()
  // Um pouco mais clara que no programa: aqui ela é o fundo dos pinos, sem luz de ficha.
  const fundo = await sharp(inteiro).resize(L, A, { kernel: 'lanczos3' }).modulate({ brightness: 1.12, saturation: 1.05 }).png().toBuffer()
  const camadas = []
  for (const m of [['barril', 10.4, 20.6, 0.9, 0.9], ['caixa', 11.2, 19.8, 1, 1, { giro: 8 }], ['bauDeFerro', 33.2, 4.6, 1.4, 1], ['ossos', 23.6, 9.4, 1.2, 1], ...(fechada ? [] : [['altarRedondo', 8, 5, 1.8, 1.8]]), ['monteDeOuro', 34.6, 7.4, 1.4, 1.2], ['tenda', 6.6, 19.8, 2.4, 2], ['fogueira', 8.8, 18, 1.2, 1.2], ['carrinhoDeMina', 30.6, 19.6, 1, 1.7, { giro: 90 }], ['escoraDeMina', 27.2, 16.6, 2.6, 0.9, { giro: 38 }], ['pilhaDeMinerio', 34.8, 20, 1.7, 1.5]]) camadas.push(await movel(...m))
  return { fundo, camadas }
}

// ---------------------------------------------------------------- o salão
async function salao(fechada = false) {
  const P = 0.62
  const SALAS = [[12, 5, 16, 14.4, 'marmore'], [3, 5, 7.4, 6.6, 'taco-espinha'], [3, 13.2, 7.4, 6.2, 'piso-de-masmorra'], [29.6, 5, 7.4, 6.6, 'laje-de-templo'], [29.6, 13.2, 7.4, 6.2, 'piso-de-masmorra'], [17, 21, 6, 2.9, 'piso-de-masmorra']]
  const VAOS = [[10.36, 7.4, 1.68, 1.7], [10.36, 15.4, 1.68, 1.7], [27.96, 7.4, 1.68, 1.7], [18.9, 19.36, 2.2, 1.68]]
  const ret = ([x, y, w, h], f = 0) => `<rect x="${(x - f) * PX}" y="${(y - f) * PX}" width="${(w + 2 * f) * PX}" height="${(h + 2 * f) * PX}"/>`
  // O prédio é um bloco só, mais a cripta pendurada embaixo: entre as salas há parede, não grama.
  const BLOCOS = [[3, 5, 34, 14.4], [17, 19, 6, 4.9]]
  if (fechada) { SALAS.splice(4); VAOS.pop(); BLOCOS.pop() }
  const parede = BLOCOS.map((s) => ret(s, P)).join('')
  const camadas = [
    { input: await doSvg(`<defs><filter id="b" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="12"/></filter></defs><g filter="url(#b)" fill="#0d0f0c" opacity="0.6" transform="translate(16 20)">${parede}</g>`) },
    { input: await recortado(await chao('lajotas', { lado: 5, claro: 0.94, cor: 0.8 }), parede) },
    { input: await doSvg(`<g fill="none" stroke="#e9dfcb" stroke-width="2.4" opacity="0.4">${BLOCOS.map((s) => `<path d="M${(s[0] - P) * PX + 4} ${(s[1] + s[3] + P) * PX - 4}V${(s[1] - P) * PX + 4}H${(s[0] + s[2] + P) * PX - 4}"/>`).join('')}</g>`) },
  ]
  for (const s of SALAS) camadas.push({ input: await recortado(await chao(s[4], { lado: s[4] === 'marmore' ? 6 : 7, claro: s[4] === 'marmore' ? 0.92 : 1.12, cor: 0.92 }), ret(s)) })
  // A parede é alta: o chão junto dela, em cima e à esquerda, fica na sombra.
  const degrade = (id, x2, y2, op) => `<linearGradient id="${id}" x1="0" y1="0" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="#17130f" stop-opacity="${op}"/><stop offset="1" stop-color="#17130f" stop-opacity="0"/></linearGradient>`
  camadas.push({ input: await doSvg(`<defs>${degrade('v', 0, 1, 0.62)}${degrade('h', 1, 0, 0.5)}</defs>${SALAS.map(([x, y, w, h]) => `<rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${0.9 * PX}" fill="url(#v)"/><rect x="${x * PX}" y="${y * PX}" width="${0.7 * PX}" height="${h * PX}" fill="url(#h)"/><rect x="${x * PX}" y="${y * PX}" width="${w * PX}" height="${h * PX}" fill="none" stroke="#2c2620" stroke-width="3"/>`).join('')}`) })
  camadas.push({ input: await recortado(await chao('piso-de-masmorra', { claro: 1.06 }), VAOS.map((v) => ret(v)).join('')) })
  const MOVEIS = [
    ['tapeteLongo', 20, 12.4, 2.6, 11.6], ['tronoReal', 20, 6.4, 2, 1.8], ['mesaDeBanquete', 15, 12.6, 2, 6], ['mesaDeBanquete', 25, 12.6, 2, 6], ['pilar', 13.4, 7.4, 1.1, 1.1], ['pilar', 26.6, 7.4, 1.1, 1.1], ['pilar', 13.4, 17.6, 1.1, 1.1], ['pilar', 26.6, 17.6, 1.1, 1.1],
    ['candelabroDeChao', 17.7, 6.4, 0.9, 0.9], ['candelabroDeChao', 22.3, 6.4, 0.9, 0.9], ['armadura', 16, 5.7, 1, 1], ['armadura', 24, 5.7, 1, 1], ['estandarteDePe', 12.8, 10, 0.9, 1], ['estandarteDePe', 27.2, 10, 0.9, 1],
    ['tapete', 6.6, 8.2, 3.4, 2], ['estanteDeLivros', 5, 5.6, 3, 0.9], ['estanteDeLivros', 8.3, 5.6, 3, 0.9], ['escrivaninha', 6.6, 10.2, 2.2, 1.2], ['globoTerrestre', 9.4, 10.6, 1, 1], ['pedestalComLivro', 4, 10.4, 1, 1],
    ['barrisDeitados', 4.4, 14.2, 2.2, 1.4], ['tonelDeAdega', 7.4, 14.2, 1.8, 1.4], ['pilhaDeCaixas', 9.4, 18.2, 1.4, 1.4], ['sacosDeGrao', 4.2, 18.2, 1.6, 1.4], ['caldeirao', 6.8, 17, 1.3, 1.3],
    ['altar', 33.4, 6.4, 2.6, 1.3], ['velasEOferendas', 31, 6.2, 1, 1], ['velasEOferendas', 35.8, 6.2, 1, 1, { semente: 6 }], ['bancosDeCapela', 33.4, 9.6, 4.6, 2.2],
    ['sarcofagoEntreaberto', 32, 16.4, 1.4, 2.6], ['sarcofagoDeBronze', 34.8, 16.4, 1.4, 2.6], ['teiaDeAranha', 36.3, 13.9, 1.4, 1.4], ['braseiro', 30.5, 18.6, 1, 1],
    ['bauDeFerro', 20, 22.9, 1.4, 1], ['cranio', 17.9, 22, 0.6, 0.6], ['ossos', 22, 22.9, 1.1, 0.9],
  ]
  const escondido = ([, x, y]) => y > 20.5 || (x > 29.5 && y > 13)
  for (const m of MOVEIS) if (!fechada || !escondido(m)) camadas.push(await movel(...m))
  return { fundo: await chao('grama-calma', { claro: 0.86, cor: 0.85 }), camadas }
}

const CENAS = { vila, caverna, salao }
/** O que a jogadora vê no lugar de uma área ainda fechada: a mesma cena, pintada sem ela. Mancha escura ali entregaria o segredo. */
const TAMPAS = { caverna: { camara: [2, 0.6, 10.8, 8.4] }, salao: { cripta: [16, 19.4, 8.4, 5.6], tumulos: [29.2, 12.7, 8.2, 7.1] } }
async function main() {
  fs.mkdirSync(PASTA, { recursive: true })
  for (const nome of process.argv[2] ? [process.argv[2]] : Object.keys(CENAS)) {
    const pintar = async (fechada) => { const { fundo, camadas } = await CENAS[nome](fechada); return sharp(await sharp(fundo).composite(camadas.filter(Boolean)).removeAlpha().png().toBuffer()).modulate({ saturation: 0.9 }).png().toBuffer() }
    const gravar = async (imagem, arquivo) => { const saida = path.join(PASTA, `${arquivo}.webp`); await imagem.webp({ quality: QUALIDADE, effort: 6 }).toFile(saida); console.log(`${arquivo}: ${(fs.statSync(saida).size / 1024).toFixed(0)} KB`) }
    await gravar(sharp(await pintar(false)), nome)
    if (!TAMPAS[nome]) continue
    const semSegredo = await pintar(true)
    for (const [area, [x, y, w, h]] of Object.entries(TAMPAS[nome])) await gravar(sharp(semSegredo).extract({ left: Math.round(x * PX), top: Math.round(y * PX), width: Math.round(w * PX), height: Math.round(h * PX) }), `${nome}-${area}`)
  }
}
main().catch((e) => { console.error(e); process.exit(1) })
