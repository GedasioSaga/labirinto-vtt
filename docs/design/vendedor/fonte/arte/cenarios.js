// OS NOVE LUGARES: a parede, o armário da mercadoria, o balcão e o que dá o ofício de cada um. Tudo na régua do palco (1080 de altura,
// zero no meio dele). A luz vem de cima, à esquerda; a parede fica mais quieta que a mercadoria, para ela saltar.
import { alfa, contorno, criarPena, elipse, linear, liso, mistura, pol, radial, ret, tom, veios } from './pena.js'
import { misturar, sorteio } from '../conta/sorteio.js'

export const PALCO = { esq: -1200, dir: 1200, alto: 1080, tampo: 640, beira: 806 }
const LARG = PALCO.dir - PALCO.esq

/** Onde a mercadoria fica: fileiras de prateleira, na ordem em que enchem. `y` é a tábua. O leilão só tem o armário da direita. */
const ESQUERDA = [{ x0: -792, x1: -300, y: 236 }, { x0: -792, x1: -300, y: 418 }]
const DIREITA = [{ x0: 336, x1: 792, y: 392 }, { x0: 336, x1: 792, y: 566 }]
/** Os lugares na prateleira para `quantos`: menos coisa, coisa maior. Devolve `{ x, y, s }`, com o pé em `y`. */
export function lugaresDe(tipo, quantos) {
  const fileiras = tipo === 'leilao' ? DIREITA : [ESQUERDA[0], DIREITA[0], ESQUERDA[1], DIREITA[1]]
  const n = Math.max(3, Math.ceil(quantos / fileiras.length))
  const s = Math.min(1.42, 4.5 / n)
  return fileiras.flatMap((f) => Array.from({ length: n }, (_, k) => ({ x: f.x0 + ((k + 0.5) / n) * (f.x1 - f.x0), y: f.y, s })))
}

const CORES = {
  ferreiro: { parede: '#8f867a', madeira: '#7a5a3d', balcao: '#7d5a3c', luz: '#ffb45e' },
  boticario: { parede: '#a3b096', madeira: '#a37e55', balcao: '#94704b', luz: '#fff0c4' },
  taverna: { parede: '#a5835e', madeira: '#6f4f36', balcao: '#86603f', luz: '#ffcf86' },
  livraria: { parede: '#7d6152', madeira: '#704b35', balcao: '#7d573c', luz: '#ffe2ac' },
  joalheiro: { parede: '#3d6170', madeira: '#6a4640', balcao: '#5b3d3a', luz: '#ffe6b8' },
  armazem: { parede: '#cdbf9f', madeira: '#b08b5c', balcao: '#a47e53', luz: '#fff2cc' },
  viajante: { parede: '#c3d7d3', madeira: '#ab7845', balcao: '#b07c48', luz: '#fff3cf' },
  clandestino: { parede: '#75625a', madeira: '#64503f', balcao: '#6e5743', luz: '#ffc474' },
  leilao: { parede: '#813b41', madeira: '#74482e', balcao: '#74482e', luz: '#ffdf9e' },
}

// ---------------------------------------------------------------- paredes
const chapa = (p, cor, f = 0.05) => p.cheio(ret(PALCO.esq, 0, LARG, 700), linear(-900, 0, 700, 700, [[0, tom(cor, f)], [0.55, cor], [1, tom(cor, -f * 1.3)]]))

function pedras(p, r, cor, alto = 62) {
  chapa(p, tom(cor, -0.14))
  for (let y = -6, l = 0; y < 690; y += alto, l++) for (let x = PALCO.esq - r() * 90; x < PALCO.dir;) {
    const w = 92 + r() * 88
    const c = tom(cor, (r() - 0.5) * 0.07)
    const d = liso([[x + 6, y + 4 + r() * 4], [x + w * 0.5, y + 2 + r() * 3], [x + w - 7, y + 4 + r() * 4], [x + w - 4, y + alto - 7], [x + w * 0.5, y + alto - 4 - r() * 3], [x + 5, y + alto - 7 - r() * 3]], true, 0.5)
    p.volume(d, c, { larg: 5, esp: 1.3, forca: 0.75, contorno: tom(cor, -0.21) })
    if (r() < 0.3) p.traco(liso([[x + w * 0.3, y + 16], [x + w * 0.42, y + 30], [x + w * 0.4, y + 44]], false), tom(c, -0.1), 1.6, { op: 0.6 })
    x += w
  }
}
function tijolos(p, r, cor) {
  chapa(p, tom(cor, -0.12))
  for (let y = 0, l = 0; y < 690; y += 37, l++) for (let x = PALCO.esq - (l % 2) * 46; x < PALCO.dir; x += 92) {
    const c = tom(cor, (r() - 0.5) * 0.08)
    p.volume(ret(x + 3, y + 3, 86, 31, 4), c, { larg: 3, esp: 1.1, forca: 0.7, contorno: tom(cor, -0.19) })
  }
}
function tabuas(p, r, cor, larg = 96, pregos = true) {
  chapa(p, cor)
  for (let x = PALCO.esq; x < PALCO.dir; x += larg) {
    p.cheio(ret(x, 0, larg, 700), tom(cor, (r() - 0.5) * 0.045), { op: 0.8 })
    veios(p, x + 4, 0, larg - 8, 690, cor, r, { deitado: false, n: 6, no: 0.7 })
    p.traco(pol([[x, 0], [x, 700]], false), tom(cor, -0.19), 3.4, { op: 0.85 }).traco(pol([[x + 3, 0], [x + 3, 700]], false), tom(cor, 0.1), 1.6, { op: 0.5 })
    if (pregos) for (const y of [70, 610]) p.cheio(elipse(x + larg / 2, y, 3), tom(cor, -0.24))
  }
}
function reboco(p, r, cor) {
  chapa(p, cor)
  for (let i = 0; i < 60; i++) p.cheio(elipse(PALCO.esq + r() * LARG, r() * 640, 60 + r() * 120, 24 + r() * 40, r() * 40 - 20), tom(cor, (r() - 0.5) * 0.06), { op: 0.3 })
  for (let i = 0; i < 5; i++) { const x = PALCO.esq + r() * LARG; const y = r() * 300; p.traco(liso([[x, y], [x + 14, y + 26], [x + 6, y + 52], [x + 20, y + 84]], false), tom(cor, -0.13), 1.5, { op: 0.5 }) }
}
function lambri(p, r, cor, y = 520) {
  p.cheio(ret(PALCO.esq, y, LARG, 180), tom(cor, -0.03))
  for (let x = PALCO.esq; x < PALCO.dir; x += 74) p.volume(ret(x + 4, y + 20, 66, 150, 3), tom(cor, (r() - 0.5) * 0.03), { larg: 5, esp: 1.4 })
  p.volume(ret(PALCO.esq - 10, y - 6, LARG + 20, 20, 4), tom(cor, 0.03), { larg: 5 })
}
const madeirame = (p, x, y, w, h, cor, r) => p.volume(ret(x, y, w, h, 4), cor, { larg: 6, esp: 2, dentro: () => veios(p, x, y, w, h, cor, r, { n: Math.max(3, Math.round(Math.min(w, h) / 9)) }) })

// ---------------------------------------------------------------- o armário da mercadoria
function armario(p, x0, x1, fileiras, topo, cor, r, o = {}) {
  const [x, w] = [x0 - 22, x1 - x0 + 44]
  const pe = 652
  p.cheio(ret(x + 16, topo + 18, w + 12, pe - topo, 8), alfa('#2c1f1c', 0.32), { borrao: 9 })
  if (o.fundo !== false) {
    const c = o.fundo ?? tom(cor, -0.11)
    p.cheio(ret(x, topo, w, pe - topo), linear(x, topo, x + w * 0.6, pe, [[0, tom(c, 0.02)], [1, tom(c, -0.05)]]))
    if (!o.liso) for (let k = x + 12; k < x + w; k += 62) p.traco(pol([[k, topo], [k, pe]], false), tom(c, -0.07), 2.2, { op: 0.7 })
  }
  for (const y of fileiras) {
    const alto = 172
    p.cheio(ret(x + 14, y - alto + 14, w - 28, 26), linear(0, y - alto + 14, 0, y - alto + 40, [[0, alfa('#241815', 0.42)], [1, alfa('#241815', 0)]]))
    madeirame(p, x + 6, y, w - 12, 17, tom(cor, 0.03), r)
    p.cheio(ret(x + 14, y + 17, w - 28, 22), linear(0, y + 17, 0, y + 39, [[0, alfa('#241815', 0.45)], [1, alfa('#241815', 0)]]))
  }
  // embaixo da última tábua, as portas fechadas do armário
  const baixo = fileiras.at(-1) + 34
  if (pe - baixo > 90) for (const k of [0, 1]) {
    const [dx, dw] = [x + 14 + k * (w - 28) / 2, (w - 28) / 2 - 4]
    madeirame(p, dx, baixo, dw, pe - baixo - 6, tom(cor, -0.02), r)
    p.volume(ret(dx + 22, baixo + 20, dw - 44, pe - baixo - 48, 4), tom(cor, 0.01), { larg: 6, esp: 1.7 })
    p.volume(elipse(dx + (k ? 13 : dw - 13), baixo + (pe - baixo) / 2 - 6, 6), '#b89552', { larg: 2 })
  }
  madeirame(p, x - 6, topo - 6, 22, pe - topo + 6, cor, r); madeirame(p, x + w - 16, topo - 6, 22, pe - topo + 6, cor, r)
  madeirame(p, x - 18, topo - 26, w + 36, 28, tom(cor, 0.02), r)
  p.cheio(ret(x - 12, topo + 2, w + 24, 14), linear(0, topo + 2, 0, topo + 16, [[0, alfa('#241815', 0.4)], [1, alfa('#241815', 0)]]))
}

// ---------------------------------------------------------------- coisas do lugar
function janela(p, cx, cy, w, h, cor, ceu = '#cfe3e2', arco = true) {
  const d = (g) => (arco ? liso([[cx - w / 2 - g, cy + h / 2 + g], [cx - w / 2 - g, cy - h * 0.12], [cx - w * 0.36, cy - h * 0.42 - g], [cx, cy - h / 2 - g], [cx + w * 0.36, cy - h * 0.42 - g], [cx + w / 2 + g, cy - h * 0.12], [cx + w / 2 + g, cy + h / 2 + g]], true, 0.42) : ret(cx - w / 2 - g, cy - h / 2 - g, w + 2 * g, h + 2 * g, 4))
  p.volume(d(20), cor, { larg: 7, esp: 2 })
  p.cheio(d(0), linear(cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2, [[0, '#fbf6df'], [0.45, ceu], [1, tom(ceu, -0.09)]]))
  p.grupo({ corta: d(0) }, () => {
    p.cheio(liso([[cx - w, cy + h * 0.3], [cx - w * 0.2, cy + h * 0.16], [cx + w * 0.3, cy + h * 0.27], [cx + w, cy + h * 0.1], [cx + w, cy + h], [cx - w, cy + h]]), '#9db58d', { op: 0.75 })
    p.cheio(liso([[cx - w, cy + h * 0.42], [cx, cy + h * 0.33], [cx + w, cy + h * 0.42], [cx + w, cy + h], [cx - w, cy + h]]), '#82a077', { op: 0.75 })
    for (const k of [-0.22, 0.12]) p.cheio(pol([[cx + w * k, cy - h], [cx + w * (k + 0.14), cy - h], [cx + w * (k - 0.2), cy + h], [cx + w * (k - 0.34), cy + h]]), '#ffffff', { op: 0.2 })
  })
  for (const k of [-1 / 6, 1 / 6]) p.traco(pol([[cx + w * k, cy - h / 2], [cx + w * k, cy + h / 2]], false), contorno(cor), 9).traco(pol([[cx + w * k, cy - h / 2], [cx + w * k, cy + h / 2]], false), cor, 6)
  for (const k of [-0.12, 0.2]) p.traco(pol([[cx - w / 2, cy + h * k], [cx + w / 2, cy + h * k]], false), contorno(cor), 9).traco(pol([[cx - w / 2, cy + h * k], [cx + w / 2, cy + h * k]], false), cor, 6)
  p.traco(d(0), contorno(cor), 2)
  p.volume(ret(cx - w / 2 - 34, cy + h / 2 + 12, w + 68, 20, 4), tom(cor, 0.03), { larg: 5 })
}
function lanterna(p, x, y, luz, s = 1) {
  p.traco(pol([[x, -10], [x, y - 40 * s]], false), '#4c4642', 3)
  p.cheio(elipse(x, y + 6, 190 * s, 170 * s), radial(x, y + 6, 190 * s, [[0, alfa(luz, 0.5)], [0.4, alfa(luz, 0.17)], [1, alfa(luz, 0)]]))
  p.grupo({ x, y, ex: s }, () => {
    p.cheio(ret(-19, -26, 38, 56, 6), radial(0, 6, 36, [[0, '#fff8dd'], [0.5, luz], [1, tom(luz, -0.16)]]))
    for (const k of [-19, 0, 19]) p.traco(pol([[k, -26], [k, 30]], false), '#4a4340', 3)
    p.volume(liso([[-28, -22], [-12, -44], [12, -44], [28, -22]], true, 0.4), '#5d5550', { larg: 4 }).volume(ret(-27, 28, 54, 12, 4), '#5d5550', { larg: 4 })
  })
}
function pendurados(p, y, x0, x1, coisas) {
  p.traco(liso([[x0, y - 8], [(x0 + x1) / 2, y + 7], [x1, y - 8]], false), '#6e5843', 4)
  coisas.forEach((c, i) => c((x0 + ((i + 0.5) / coisas.length) * (x1 - x0)), y))
}
const ramo = (p, r, cor) => (x, y) => {
  p.traco(pol([[x, y], [x, y + 22]], false), '#8a6f4e', 3)
  for (let i = 0; i < 15; i++) { const a = (r() - 0.5) * 1.1; const l = 34 + r() * 62; const [ex, ey] = [x + Math.sin(a) * l * 0.62, y + 20 + l]; p.traco(liso([[x, y + 20], [x + (ex - x) * 0.4, y + 20 + l * 0.5], [ex, ey]], false), tom(cor, -0.12), 1.6).volume(elipse(ex, ey - 6, 6, 11, -a * 40), tom(cor, (r() - 0.5) * 0.12), { larg: 1.6, esp: 1 }) }
  p.volume(ret(x - 8, y + 14, 16, 13, 4), '#b8906a', { larg: 2 })
}
function barril(p, cx, cy, s, r, cor = '#8d6440') {
  p.volume(elipse(cx, cy, s, s), tom(cor, -0.05), { larg: 8, esp: 2.2 })
  p.volume(elipse(cx, cy, s * 0.86, s * 0.86), cor, { larg: 6, esp: 1.6, dentro: () => { for (let i = -3; i <= 3; i++) { p.traco(pol([[cx + (i + 0.5) * s * 0.25, cy - s], [cx + (i + 0.5) * s * 0.25, cy + s]], false), tom(cor, -0.15), 2.2, { op: 0.75 }) } veios(p, cx - s, cy - s, 2 * s, 2 * s, cor, r, { deitado: false, n: 10, no: 0 }) } })
  p.traco(elipse(cx, cy, s * 0.93, s * 0.93), '#6f7478', s * 0.08).traco(elipse(cx, cy, s * 0.93, s * 0.93), '#a3a8aa', 1.6, { op: 0.6, dx: -1.6, dy: -1.6 })
}
function lombadas(p, r, x0, x1, y, alto = 128) {
  const cores = ['#7d4d48', '#4f6a5c', '#51607e', '#8d6b42', '#6a5270', '#a18657', '#5b4a43', '#8a5a3e']
  for (let x = x0; x < x1 - 12;) {
    const w = 17 + r() * 21
    const h = alto * (0.68 + r() * 0.32)
    const c = cores[Math.floor(r() * cores.length)]
    const giro = r() < 0.08 ? 7 : 0
    p.grupo({ giro, px: x + w / 2, py: y }, () => { p.volume(ret(x, y - h, w - 1.5, h, 3), c, { larg: 4, esp: 1.3 }); for (const k of [0.14, 0.2, 0.8]) p.traco(pol([[x + 2, y - h * (1 - k)], [x + w - 4, y - h * (1 - k)]], false), '#d3b573', 1.7, { op: 0.75 }) })
    x += w + (giro ? 7 : 0)
  }
}
function cortina(p, x0, x1, y0, y1, cor, dobras, preso = 0) {
  const w = (x1 - x0) / dobras
  for (let i = 0; i < dobras; i++) {
    const x = x0 + i * w
    const puxa = preso * (1 - i / dobras) * 90
    const d = liso([[x, y0], [x + w * 1.08, y0], [x + w * 1.1 - puxa * 0.6, (y0 + y1) / 2], [x + w * 1.08 - puxa, y1], [x - puxa, y1], [x - puxa * 0.6, (y0 + y1) / 2]], true, 0.5)
    p.cheio(d, linear(x, 0, x + w * 1.1, 0, [[0, tom(cor, -0.1)], [0.35, tom(cor, 0.06)], [0.7, tom(cor, -0.03)], [1, tom(cor, -0.15)]]))
  }
}
function caixote(p, x, y, w, h, cor, r) {
  p.chao(x + w / 2, y + h, w * 0.6, 14, 0.4)
  madeirame(p, x, y, w, h, tom(cor, -0.05), r)
  for (let k = 0; k < 4; k++) madeirame(p, x + 5, y + 5 + k * ((h - 10) / 4), w - 10, (h - 10) / 4 - 3, tom(cor, (r() - 0.5) * 0.05), r)
  p.grupo({ giro: (Math.atan2(h, w) * 180) / Math.PI, px: x + w / 2, py: y + h / 2 }, () => madeirame(p, x - 4, y + h / 2 - 8, w + 8, 16, tom(cor, 0.02), r))
  madeirame(p, x, y, 18, h, cor, r); madeirame(p, x + w - 18, y, 18, h, cor, r)
}
const PALETA_DE_SACO = ['#c4ab7e', '#b69a6c', '#cbb68d']
function sacao(p, x, y, s, r) {
  const c = PALETA_DE_SACO[Math.floor(r() * 3)]
  p.chao(x, y, s * 0.7, 12, 0.4)
  p.volume(liso([[x - s * 0.36, y - s * 0.95], [x - s * 0.58, y - s * 0.4], [x - s * 0.52, y - 4], [x, y + 3], [x + s * 0.52, y - 4], [x + s * 0.58, y - s * 0.4], [x + s * 0.36, y - s * 0.95], [x, y - s * 0.82]]), c, { larg: 9, esp: 2 })
  p.volume(liso([[x - s * 0.4, y - s * 1.02], [x, y - s * 1.18], [x + s * 0.4, y - s * 1.02], [x + s * 0.3, y - s * 0.84], [x - s * 0.3, y - s * 0.84]]), tom(c, 0.03), { larg: 5 })
}

const LUGAR = {
  ferreiro(p, r, c) {
    pedras(p, r, c.parede)
    for (const y of [0, 1]) if (!y) madeirame(p, PALCO.esq - 10, -14, LARG + 20, 46, c.madeira, r)
    // a fornalha acesa, atrás dele
    p.volume(liso([[-250, 660], [-250, 250], [-196, 150], [-120, 96], [120, 96], [196, 150], [250, 250], [250, 660]], true, 0.5), tom('#7f766c', -0.03), { larg: 10, esp: 2.4 })
    p.volume(liso([[-96, 104], [-70, -20], [70, -20], [96, 104]], true, 0.2), tom('#7f766c', -0.05), { larg: 8 })
    const boca = liso([[-186, 640], [-186, 330], [-130, 218], [0, 176], [130, 218], [186, 330], [186, 640]], true, 0.7)
    p.cheio(boca, radial(0, 560, 420, [[0, '#ffdf92'], [0.25, '#f79c46'], [0.6, '#b4502c'], [1, '#4a2a24']]))
    p.grupo({ corta: boca }, () => { for (let i = 0; i < 11; i++) { const x = -170 + i * 34; const h = 90 + r() * 150; p.cheio(liso([[x - 24, 640], [x - 16, 640 - h * 0.5], [x + (r() - 0.5) * 20, 640 - h], [x + 18, 640 - h * 0.45], [x + 26, 640]]), i % 2 ? '#ffd37a' : '#ff9d4a', { op: 0.5, borrao: 3 }) } })
    p.traco(boca, contorno('#7f766c'), 4)
    for (let i = 0; i < 13; i++) { const a = Math.PI * (1 - i / 12); p.grupo({ x: Math.cos(a) * 218, y: 372 - Math.sin(a) * 214, giro: 90 - (a * 180) / Math.PI }, () => p.volume(ret(-24, -17, 48, 34, 5), tom('#978c80', (r() - 0.5) * 0.07), { larg: 4, esp: 1.5 })) }
    armario(p, -792, -300, [236, 418], 62, c.madeira, r); armario(p, 336, 792, [392, 566], 228, c.madeira, r)
    for (const [x, d] of [[-1040, 0], [980, 0], [1100, 30]]) { p.cheio(elipse(x, 250 + d, 6), '#4b443f'); p.traco(liso([[x, 250 + d], [x - 40, 320 + d], [x - 34, 400 + d], [x + 4, 420 + d], [x + 40, 398 + d], [x + 40, 320 + d], [x, 250 + d]], false), '#5d6164', 9).traco(liso([[x, 250 + d], [x - 40, 320 + d], [x - 34, 400 + d], [x + 4, 420 + d]], false), '#9ea3a5', 2.4) }
  },
  boticario(p, r, c) {
    reboco(p, r, c.parede)
    lambri(p, r, mistura(c.madeira, '#7f9276', 0.45), 560)
    for (const x of [-1000, -258, 262, 1010]) madeirame(p, x - 14, 0, 28, 660, c.madeira, r)
    madeirame(p, PALCO.esq - 10, -10, LARG + 20, 34, c.madeira, r)
    janela(p, 0, 300, 300, 420, c.madeira)
    armario(p, -792, -300, [236, 418], 62, c.madeira, r, { fundo: '#7f9479' }); armario(p, 336, 792, [392, 566], 228, c.madeira, r, { fundo: '#7f9479' })
    pendurados(p, 34, -250, 252, [ramo(p, r, '#7f9c5c'), ramo(p, r, '#9a86b0'), ramo(p, r, '#a9924e'), ramo(p, r, '#6f9470')])
    pendurados(p, 34, -1190, -830, [ramo(p, r, '#8ba363'), ramo(p, r, '#b07a72'), ramo(p, r, '#7f9c5c')]); pendurados(p, 34, 830, 1190, [ramo(p, r, '#a9924e'), ramo(p, r, '#6f9470'), ramo(p, r, '#9a86b0')])
    for (const x0 of [-1190, 830]) for (let y = 250; y < 560; y += 74) for (let x = x0; x < x0 + 340; x += 86) { p.volume(ret(x, y, 80, 68, 4), tom(c.madeira, (r() - 0.5) * 0.04), { larg: 5 }); p.cheio(ret(x + 20, y + 14, 40, 16, 2), '#efe6cd').volume(elipse(x + 40, y + 46, 6), '#b89552', { larg: 2 }) }
  },
  taverna(p, r, c) {
    tabuas(p, r, c.parede)
    for (const x of [-1010, -262, 262, 1010]) madeirame(p, x - 20, 0, 40, 660, tom(c.madeira, -0.02), r)
    madeirame(p, PALCO.esq - 10, -16, LARG + 20, 54, tom(c.madeira, -0.02), r)
    for (const [x, y, s] of [[-118, 250, 104], [118, 250, 104], [-118, 486, 104], [118, 486, 104]]) barril(p, x, y, s, r, '#7b4a30')
    for (const x of [-118, 118]) { p.volume(ret(x - 8, 296, 16, 26, 3), '#b89552', { larg: 3 }); p.volume(ret(x - 14, 318, 28, 9, 3), '#b89552', { larg: 2 }) }
    madeirame(p, -246, 362, 492, 20, c.madeira, r); madeirame(p, -246, 598, 492, 22, c.madeira, r)
    armario(p, -792, -300, [236, 418], 62, c.madeira, r); armario(p, 336, 792, [392, 566], 228, c.madeira, r)
    lanterna(p, -900, 170, c.luz); lanterna(p, 880, 150, c.luz)
    for (const [x, s] of [[-1080, 92], [1090, 92]]) barril(p, x, 560, s, r)
  },
  livraria(p, r, c) {
    chapa(p, tom(c.madeira, -0.12))
    for (const [x0, x1] of [[-1200, -838], [-272, -190], [190, 300], [838, 1200]]) for (let y = 160; y < 660; y += 150) { lombadas(p, r, x0 + 6, x1 - 4, y, 124); madeirame(p, x0, y, x1 - x0, 15, c.madeira, r) }
    lombadas(p, r, 340, 800, 176, 124); madeirame(p, 300, 176, 540, 16, c.madeira, r)
    for (const x of [-1010, -852, -286, 286, 838, 1010]) madeirame(p, x - 11, 0, 22, 660, tom(c.madeira, 0.02), r)
    janela(p, 0, 310, 330, 480, c.madeira, '#d8dfcf')
    armario(p, -792, -300, [236, 418], 62, c.madeira, r); armario(p, 336, 792, [392, 566], 228, c.madeira, r)
    madeirame(p, PALCO.esq - 10, -14, LARG + 20, 44, tom(c.madeira, 0.02), r)
    p.grupo({ giro: 9, px: 900, py: 640 }, () => { for (const x of [862, 944]) madeirame(p, x, 60, 13, 620, tom(c.madeira, 0.07), r); for (let y = 110; y < 640; y += 62) madeirame(p, 866, y, 86, 11, tom(c.madeira, 0.08), r) })
  },
  joalheiro(p, r, c) {
    chapa(p, c.parede, 0.06)
    for (let x = PALCO.esq; x < PALCO.dir; x += 150) for (let y = 40; y < 520; y += 74) p.cheio(liso([[x + ((y / 74) % 2 | 0) * 75, y], [x + 10 + ((y / 74) % 2 | 0) * 75, y + 16], [x + ((y / 74) % 2 | 0) * 75, y + 32], [x - 10 + ((y / 74) % 2 | 0) * 75, y + 16]], true, 0.6), '#c5a768', { op: 0.2 })
    for (let x = PALCO.esq; x < PALCO.dir; x += 200) p.volume(ret(x + 8, 540, 184, 130, 4), tom(c.parede, -0.05), { larg: 6 }).traco(ret(x + 22, 554, 156, 110, 3), '#c5a768', 2.4, { op: 0.7 })
    p.volume(ret(PALCO.esq - 10, 520, LARG + 20, 16, 3), '#b89552', { larg: 4 }).volume(ret(PALCO.esq - 10, -10, LARG + 20, 34, 3), tom(c.madeira, 0.02), { larg: 6 }).volume(ret(PALCO.esq - 10, 24, LARG + 20, 9, 2), '#b89552', { larg: 3 })
    p.volume(liso([[-226, 660], [-226, 250], [-160, 130], [0, 84], [160, 130], [226, 250], [226, 660]], true, 0.6), '#b89552', { larg: 6 })
    p.cheio(liso([[-206, 660], [-206, 258], [-146, 148], [0, 106], [146, 148], [206, 258], [206, 660]], true, 0.6), radial(0, 300, 420, [[0, '#5b7f86'], [1, '#22404c']]))
    p.grupo({ corta: liso([[-206, 660], [-206, 258], [-146, 148], [0, 106], [146, 148], [206, 258], [206, 660]], true, 0.6) }, () => { cortina(p, -206, -90, 90, 660, '#6d3f52', 4, 1); p.grupo({ ex: -1, ey: 1 }, () => cortina(p, -206, -90, 90, 660, '#6d3f52', 4, 1)) })
    armario(p, -792, -300, [236, 418], 62, c.madeira, r, { fundo: '#4a3a4c', liso: true }); armario(p, 336, 792, [392, 566], 228, c.madeira, r, { fundo: '#4a3a4c', liso: true })
    for (const [x0, x1, y, h] of [[-812, -280, 62, 580], [316, 812, 228, 414]]) p.traco(ret(x0 + 8, y + 4, x1 - x0 - 16, h, 3), '#c5a768', 2.6, { op: 0.75 })
    lanterna(p, -250, 130, c.luz, 0.8); lanterna(p, 250, 130, c.luz, 0.8)
    for (const x of [-960, 960]) { p.volume(ret(x - 74, 130, 148, 280, 74), '#b89552', { larg: 7 }).cheio(ret(x - 60, 144, 120, 252, 60), linear(x - 60, 144, x + 60, 396, [[0, '#dcebe8'], [0.5, '#a9c3c5'], [1, '#6f9299']])); p.brilho(pol([[x - 30, 360], [x + 20, 190]], false), 12, 0.35) }
  },
  armazem(p, r, c) {
    tabuas(p, r, c.parede, 84, false)
    for (const x of [-1010, -262, 262, 1010]) madeirame(p, x - 17, 0, 34, 660, c.madeira, r)
    madeirame(p, PALCO.esq - 10, -14, LARG + 20, 46, c.madeira, r)
    for (const y of [206, 372]) { madeirame(p, -238, y, 476, 16, c.madeira, r); p.cheio(ret(-232, y + 16, 464, 18), linear(0, y + 16, 0, y + 34, [[0, alfa('#241815', 0.35)], [1, alfa('#241815', 0)]])) }
    for (let i = 0; i < 7; i++) p.volume(ret(-226 + i * 66, 126 + (i % 3) * 10, 54, 80 - (i % 3) * 10, 8), ['#8c5b4a', '#5f7f7a', '#b1934f', '#6f7f9a'][i % 4], { larg: 5 }).volume(ret(-222 + i * 66, 118 + (i % 3) * 10, 46, 13, 4), '#d9caa4', { larg: 3 })
    for (let i = 0; i < 5; i++) p.volume(ret(-222 + i * 92, 302, 78, 70, 5), ['#a37a4c', '#7f8f6a', '#95604f'][i % 3], { larg: 5 }).cheio(ret(-206 + i * 92, 322, 46, 28, 2), '#efe6cd')
    armario(p, -792, -300, [236, 418], 62, c.madeira, r, { fundo: tom(c.madeira, -0.06) }); armario(p, 336, 792, [392, 566], 228, c.madeira, r, { fundo: tom(c.madeira, -0.06) })
    for (const [x, y, s] of [[-1130, 650, 130], [-1000, 652, 120], [-900, 654, 96], [900, 654, 100], [1010, 652, 126], [1130, 650, 120]]) sacao(p, x, y, s, r)
    lanterna(p, -930, 190, c.luz); lanterna(p, 930, 180, c.luz)
  },
  viajante(p, r, c) {
    p.cheio(ret(PALCO.esq, 0, LARG, 700), linear(-400, 0, 300, 660, [[0, '#a9cbd2'], [0.6, '#dbe4d3'], [1, '#efe2bd']]))
    for (const [x, y, s] of [[-960, 190, 1], [-120, 150, 1.2], [560, 120, 0.9], [980, 230, 1]]) for (const [dx, dy, k] of [[-50, 8, 34], [0, -8, 44], [48, 6, 36], [90, 14, 22]]) p.cheio(elipse(x + dx * s, y + dy * s, k * s * 1.3, k * s * 0.8), '#ffffff', { op: 0.6, borrao: 2 })
    for (const [y, cor, a] of [[430, '#a4b9ad', 60], [490, '#93ad86', 46], [560, '#7f9b6c', 30]]) p.cheio(liso([[-1260, y + 20], [-900, y - a], [-500, y + 10], [-120, y - a * 0.8], [240, y + 14], [640, y - a], [1000, y + 6], [1260, y - 20], [1260, 700], [-1260, 700]]), linear(0, y - 60, 0, y + 160, [[0, tom(cor, 0.05)], [1, tom(cor, -0.05)]]))
    p.cheio(liso([[-40, 700], [-10, 600], [60, 540], [40, 500], [96, 470], [104, 470], [70, 502], [112, 545], [90, 610], [150, 700]]), '#dcc79a', { op: 0.9 })
    for (const [x, y, s] of [[-250, 520, 1], [240, 506, 0.9], [300, 530, 1.1], [-960, 520, 1.3], [920, 520, 1.3], [1080, 540, 1.5]]) { p.traco(pol([[x, y + 40 * s], [x, y]], false), '#7c6247', 7 * s); p.volume(liso([[x - 34 * s, y + 4], [x - 22 * s, y - 36 * s], [x, y - 62 * s], [x + 24 * s, y - 36 * s], [x + 34 * s, y + 4], [x, y + 14 * s]]), '#6f9160', { larg: 8 * s }) }
    armario(p, -792, -300, [236, 418], 100, c.madeira, r, { fundo: '#a5694a' }); armario(p, 336, 792, [392, 566], 250, c.madeira, r, { fundo: '#a5694a' })
    for (const x of [-838, 838]) madeirame(p, x - 14, 40, 28, 620, tom(c.madeira, 0.03), r)
    // o toldo listrado, com a barra em ondas
    const ondas = 20
    for (let i = 0; i < ondas; i++) { const x = -940 + i * 94; const cor = i % 2 ? '#b2554b' : '#eee0bd'; p.volume(liso([[x, -20], [x + 94, -20], [x + 94, 62], [x + 82, 92], [x + 47, 102], [x + 12, 92], [x, 62]], true, 0.5), cor, { larg: 7, esp: 1.8 }) }
    p.cheio(ret(-940, 100, 1880, 34), linear(0, 100, 0, 134, [[0, alfa('#2c1f1c', 0.28)], [1, alfa('#2c1f1c', 0)]]))
  },
  clandestino(p, r, c) {
    tijolos(p, r, c.parede)
    madeirame(p, PALCO.esq - 10, -14, LARG + 20, 40, c.madeira, r)
    // a porta dos fundos, com a portinhola
    p.volume(ret(-196, 96, 392, 580, 6), tom(c.madeira, -0.07), { larg: 8 })
    for (let i = 0; i < 5; i++) madeirame(p, -172 + i * 69, 118, 66, 560, tom(c.madeira, -0.02 + (r() - 0.5) * 0.03), r)
    for (const y of [180, 520]) p.volume(ret(-172, y, 344, 24, 4), '#5d5a5a', { larg: 5 })
    p.volume(ret(-62, 240, 124, 52, 5), '#5d5a5a', { larg: 5 }).cheio(ret(-50, 251, 100, 30, 3), '#2a2224')
    armario(p, -792, -300, [236, 418], 62, c.madeira, r, { fundo: tom(c.madeira, -0.13) }); armario(p, 336, 792, [392, 566], 228, c.madeira, r, { fundo: tom(c.madeira, -0.13) })
    lanterna(p, -240, 120, c.luz, 1.1)
    caixote(p, -1180, 470, 190, 180, c.madeira, r); caixote(p, -1010, 540, 150, 116, c.madeira, r); caixote(p, 900, 500, 170, 156, c.madeira, r); caixote(p, 1050, 400, 150, 256, c.madeira, r)
    p.cheio(ret(PALCO.esq, 0, LARG, 700), radial(-240, 130, 1150, [[0, alfa('#241a26', 0)], [0.45, alfa('#241a26', 0.12)], [1, alfa('#1d1524', 0.6)]]))
  },
  leilao(p, r, c) {
    chapa(p, tom(c.parede, -0.05))
    cortina(p, PALCO.esq - 20, PALCO.dir + 40, 0, 690, c.parede, 26)
    p.cheio(ret(PALCO.esq, 0, LARG, 200), linear(0, 60, 0, 200, [[0, alfa('#2a1218', 0.5)], [1, alfa('#2a1218', 0)]]))
    for (let i = 0; i < 9; i++) { const x = -1200 + i * 270; p.volume(liso([[x, -20], [x + 280, -20], [x + 276, 40], [x + 210, 96], [x + 140, 112], [x + 70, 96], [x + 4, 40]], true, 0.8), tom(c.parede, 0.01), { larg: 12, esp: 2 }); p.traco(liso([[x + 6, 42], [x + 70, 94], [x + 140, 110], [x + 210, 94], [x + 274, 42]], false), '#c9a052', 7, { trace: [5, 4] }) }
    armario(p, 336, 792, [392, 566], 228, c.madeira, r, { fundo: '#5e3036', liso: true })
    p.volume(elipse(0, 330, 236, 236), '#b89552', { larg: 10 }).volume(elipse(0, 330, 212, 212), '#5b2a33', { larg: 8 })
    lanterna(p, -250, 170, c.luz, 0.9); lanterna(p, 250, 170, c.luz, 0.9)
    // a grade por onde os compradores olham
    madeirame(p, -860, 566, 590, 26, tom(c.madeira, 0.05), r)
    for (let x = -838; x < -280; x += 58) p.volume(liso([[x - 8, 592], [x + 8, 592], [x + 13, 622], [x + 6, 660], [x - 6, 660], [x - 13, 622]]), tom(c.madeira, 0.03), { larg: 5 })
  },
}

/** A parede inteira do lugar, com o armário vazio. */
export function pintarParede(tipo, semente) {
  const p = criarPena()
  const c = CORES[tipo]
  LUGAR[tipo](p, sorteio(misturar(semente, tipo, 'parede')), c)
  // a luz de cima à esquerda e a sombra do outro lado; atrás dele fica mais claro, para o rosto saltar
  p.cheio(ret(PALCO.esq, 0, LARG, 700), radial(-430, -80, 1300, [[0, alfa(c.luz, 0.3)], [0.5, alfa(c.luz, 0.06)], [1, alfa('#1f1520', 0.3)]]))
  p.cheio(elipse(0, 330, 360, 330), radial(0, 330, 360, [[0, alfa(c.luz, 0.24)], [1, alfa(c.luz, 0)]]))
  p.cheio(ret(PALCO.esq, 560, LARG, 90), linear(0, 560, 0, 650, [[0, alfa('#1f1520', 0)], [1, alfa('#1f1520', 0.4)]]))
  return p.passos
}

const PANO = { ferreiro: '#6a5a50', boticario: '#6f8f74', taverna: '#8d4a42', livraria: '#4f5f7d', joalheiro: '#56324a', armazem: '#7c6a4a', viajante: '#2f6d74', clandestino: '#453a4d', leilao: '#7d343c' }
/** O balcão: o tampo onde as coisas ficam e a frente dele, que a faixa dela cobre. */
export function pintarBalcao(tipo, semente) {
  const p = criarPena()
  const c = CORES[tipo].balcao
  const r = sorteio(misturar(semente, tipo, 'balcao'))
  const { tampo, beira } = PALCO
  p.cheio(ret(PALCO.esq, tampo, LARG, beira - tampo), linear(-600, tampo, 500, beira, [[0, tom(c, 0.07)], [0.5, tom(c, 0.02)], [1, tom(c, -0.05)]]))
  const linhas = [tampo, tampo + 34, tampo + 76, tampo + 124, beira]
  for (let i = 0; i < 4; i++) {
    const [y0, y1] = [linhas[i], linhas[i + 1]]
    p.cheio(ret(PALCO.esq, y0, LARG, y1 - y0), tom(c, (r() - 0.5) * 0.035), { op: 0.65 })
    for (let x = PALCO.esq; x < PALCO.dir; x += 400) veios(p, x, y0 + 3, 400, y1 - y0 - 6, c, r, { deitado: true, n: 5, no: 0.6 })
    p.traco(pol([[PALCO.esq, y1], [PALCO.dir, y1]], false), tom(c, -0.17), 2.4, { op: i < 3 ? 0.75 : 0 }).traco(pol([[PALCO.esq, y1 + 2.4], [PALCO.dir, y1 + 2.4]], false), tom(c, 0.12), 1.4, { op: i < 3 ? 0.4 : 0 })
    const emenda = PALCO.esq + 300 + r() * 1700
    p.traco(pol([[emenda, y0], [emenda - (emenda / 900) * 6, y1]], false), tom(c, -0.17), 2, { op: 0.7 })
  }
  p.traco(pol([[PALCO.esq, tampo], [PALCO.dir, tampo]], false), contorno(c), 4)
  p.cheio(ret(PALCO.esq, tampo, LARG, 46), linear(0, tampo, 0, tampo + 46, [[0, alfa('#1f1520', 0.36)], [1, alfa('#1f1520', 0)]]))
  // o pano forrado do meio, onde a bandeja pousa
  const pano = PANO[tipo]
  p.volume(liso([[-262, tampo + 26], [402, tampo + 26], [446, beira + 2], [446, beira + 40], [-306, beira + 40], [-306, beira + 2]], true, 0.14), pano, { larg: 8, esp: 2 })
  p.traco(pol([[-248, tampo + 36], [390, tampo + 36], [430, beira - 4], [-290, beira - 4]]), mistura(pano, '#d8b770', 0.62), 2.6, { op: 0.8 })
  // a beira grossa e a frente do balcão
  p.volume(ret(PALCO.esq - 10, beira, LARG + 20, 34, 5), tom(c, 0.03), { larg: 8, esp: 2 })
  p.cheio(ret(PALCO.esq, beira + 34, LARG, 260), linear(0, beira + 34, 0, 1080, [[0, tom(c, -0.17)], [0.25, tom(c, -0.12)], [1, tom(c, -0.2)]]))
  for (let x = PALCO.esq + 40; x < PALCO.dir; x += 240) p.volume(ret(x, beira + 60, 210, 190, 5), tom(c, -0.1), { larg: 9, esp: 2 })
  p.cheio(ret(PALCO.esq, beira + 34, LARG, 40), linear(0, beira + 34, 0, beira + 74, [[0, alfa('#1f1520', 0.5)], [1, alfa('#1f1520', 0)]]))
  p.volume(liso([[-306, beira], [446, beira], [448, beira + 34], [446, beira + 58], [-306, beira + 58], [-308, beira + 34]], true, 0.14), tom(pano, -0.03), { larg: 7, esp: 2 })
  p.traco(pol([[-300, beira + 47], [440, beira + 47]], false), mistura(pano, '#d8b770', 0.62), 5, { trace: [3, 5] })
  return p.passos
}
export { CORES }
