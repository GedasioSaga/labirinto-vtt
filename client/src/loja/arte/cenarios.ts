/**
 * OS LUGARES DA LOJA: a parede, o móvel da vitrine, o balcão e o que dá o ofício de cada um. Tudo na régua do palco (1080 de altura, zero no
 * meio dele). A luz vem de cima, à esquerda. O móvel ocupa o centro e fica quieto, para a mercadoria saltar; o lugar aparece dos lados.
 */
import type { DesenhoDaCoisa } from '../../regras/loja/desenhoDaCategoria'
import { VITRINE } from '../../regras/loja/grade'
import { misturar, sorteio, type Sorte } from '../../regras/loja/sorteio'
import type { LugarDaLoja } from '../../types/mapa/loja'
import { pintarItem } from './itens'
import { alfa, contorno, criarPena, elipse, linear, liso, mistura, pol, radial, ret, tom, veios, type Passo, type Pena } from './pena'

export interface CoresDoLugar {
  parede: string
  madeira: string
  balcao: string
  luz: string
  /** O que fica atrás das coisas, sempre um tom médio, para coisa clara e coisa escura aparecerem. */
  fundo: string
  /** O metal do acabamento. */
  fio: string
  pano: string
  toldo?: readonly [string, string]
}
export interface MovelDaVitrine {
  linhas: number
  /** De uma tábua à outra. */
  altura: number
  /** A testa da tábua, onde as plaquetas ficam. */
  tabua: number
  /** Sem o fundo, para quando a parede é uma imagem do mestre. */
  vazado?: boolean
}

export const PALCO = { esq: -1200, dir: 1200, alto: 1080, tampo: 674, beira: 812 }
const LARG = PALCO.dir - PALCO.esq
/** Onde a vitrine começa, e o corpo do móvel em volta dela. */
export const VITRINE_Y = 80
const MOVEL = { x: -782, w: 1564, topo: 22, pe: PALCO.tampo }

export const CORES: Readonly<Record<LugarDaLoja, CoresDoLugar>> = {
  feira: { parede: '#a9ccd2', madeira: '#b98a58', balcao: '#b0804e', luz: '#fff3cf', fundo: '#bfa67c', fio: '#8a6a42', pano: '#33737c', toldo: ['#33808a', '#f1e4c4'] },
  liso: { parede: '#cdc4b2', madeira: '#a5825c', balcao: '#9c7852', luz: '#fff6e2', fundo: '#a99d88', fio: '#8c7350', pano: '#7d766a' },
  ferreiro: { parede: '#8f867a', madeira: '#7a5a3d', balcao: '#7d5a3c', luz: '#ffb45e', fundo: '#75604c', fio: '#5d6164', pano: '#6a5a50' },
  boticario: { parede: '#a3b096', madeira: '#a37e55', balcao: '#94704b', luz: '#fff0c4', fundo: '#7f9479', fio: '#b89552', pano: '#6f8f74' },
  taverna: { parede: '#a5835e', madeira: '#6f4f36', balcao: '#86603f', luz: '#ffcf86', fundo: '#8a6a4b', fio: '#a0793f', pano: '#8d4a42' },
  livraria: { parede: '#7d6152', madeira: '#704b35', balcao: '#7d573c', luz: '#ffe2ac', fundo: '#8c7a5e', fio: '#b89552', pano: '#4f5f7d' },
  joalheiro: { parede: '#3d6170', madeira: '#6a4640', balcao: '#5b3d3a', luz: '#ffe6b8', fundo: '#574459', fio: '#c5a768', pano: '#56324a' },
  armazem: { parede: '#cdbf9f', madeira: '#b08b5c', balcao: '#a47e53', luz: '#fff2cc', fundo: '#a48a63', fio: '#8a6f4e', pano: '#7c6a4a' },
  viajante: { parede: '#c3d7d3', madeira: '#ab7845', balcao: '#b07c48', luz: '#fff3cf', fundo: '#9b6b4c', fio: '#b2554b', pano: '#2f6d74', toldo: ['#b2554b', '#eee0bd'] },
  clandestino: { parede: '#75625a', madeira: '#64503f', balcao: '#6e5743', luz: '#ffc474', fundo: '#5f5048', fio: '#5d5a5a', pano: '#453a4d' },
  leilao: { parede: '#813b41', madeira: '#74482e', balcao: '#74482e', luz: '#ffdf9e', fundo: '#6b3a40', fio: '#c9a052', pano: '#7d343c' },
}

// ---------------------------------------------------------------- paredes
const chapa = (p: Pena, cor: string, f = 0.05): Pena => p.cheio(ret(PALCO.esq, 0, LARG, 700), linear(-900, 0, 700, 700, [[0, tom(cor, f)], [0.55, cor], [1, tom(cor, -f * 1.3)]]))

function pedras(p: Pena, r: Sorte, cor: string, alto = 62): void {
  chapa(p, tom(cor, -0.14))
  for (let y = -6; y < 690; y += alto) for (let x = PALCO.esq - r() * 90; x < PALCO.dir;) {
    const w = 92 + r() * 88
    const c = tom(cor, (r() - 0.5) * 0.07)
    const d = liso([[x + 6, y + 4 + r() * 4], [x + w * 0.5, y + 2 + r() * 3], [x + w - 7, y + 4 + r() * 4], [x + w - 4, y + alto - 7], [x + w * 0.5, y + alto - 4 - r() * 3], [x + 5, y + alto - 7 - r() * 3]], true, 0.5)
    p.volume(d, c, { larg: 5, esp: 1.3, forca: 0.75, contorno: tom(cor, -0.21) })
    if (r() < 0.3) p.traco(liso([[x + w * 0.3, y + 16], [x + w * 0.42, y + 30], [x + w * 0.4, y + 44]], false), tom(c, -0.1), 1.6, { op: 0.6 })
    x += w
  }
}
function tijolos(p: Pena, r: Sorte, cor: string): void {
  chapa(p, tom(cor, -0.12))
  for (let y = 0, l = 0; y < 690; y += 37, l++) for (let x = PALCO.esq - (l % 2) * 46; x < PALCO.dir; x += 92) {
    const c = tom(cor, (r() - 0.5) * 0.08)
    p.volume(ret(x + 3, y + 3, 86, 31, 4), c, { larg: 3, esp: 1.1, forca: 0.7, contorno: tom(cor, -0.19) })
  }
}
function tabuas(p: Pena, r: Sorte, cor: string, larg = 96, pregos = true): void {
  chapa(p, cor)
  for (let x = PALCO.esq; x < PALCO.dir; x += larg) {
    p.cheio(ret(x, 0, larg, 700), tom(cor, (r() - 0.5) * 0.045), { op: 0.8 })
    veios(p, x + 4, 0, larg - 8, 690, cor, r, { deitado: false, n: 6, no: 0.7 })
    p.traco(pol([[x, 0], [x, 700]], false), tom(cor, -0.19), 3.4, { op: 0.85 }).traco(pol([[x + 3, 0], [x + 3, 700]], false), tom(cor, 0.1), 1.6, { op: 0.5 })
    if (pregos) for (const y of [70, 610]) p.cheio(elipse(x + larg / 2, y, 3), tom(cor, -0.24))
  }
}
function reboco(p: Pena, r: Sorte, cor: string): void {
  chapa(p, cor)
  for (let i = 0; i < 60; i++) p.cheio(elipse(PALCO.esq + r() * LARG, r() * 640, 60 + r() * 120, 24 + r() * 40, r() * 40 - 20), tom(cor, (r() - 0.5) * 0.06), { op: 0.3 })
  for (let i = 0; i < 5; i++) { const x = PALCO.esq + r() * LARG; const y = r() * 300; p.traco(liso([[x, y], [x + 14, y + 26], [x + 6, y + 52], [x + 20, y + 84]], false), tom(cor, -0.13), 1.5, { op: 0.5 }) }
}
function lambri(p: Pena, r: Sorte, cor: string, y = 520): void {
  p.cheio(ret(PALCO.esq, y, LARG, 180), tom(cor, -0.03))
  for (let x = PALCO.esq; x < PALCO.dir; x += 74) p.volume(ret(x + 4, y + 20, 66, 150, 3), tom(cor, (r() - 0.5) * 0.03), { larg: 5, esp: 1.4 })
  p.volume(ret(PALCO.esq - 10, y - 6, LARG + 20, 20, 4), tom(cor, 0.03), { larg: 5 })
}
const madeirame = (p: Pena, x: number, y: number, w: number, h: number, cor: string, r: Sorte): Pena => p.volume(ret(x, y, w, h, 4), cor, { larg: 6, esp: 2, dentro: () => veios(p, x, y, w, h, cor, r, { n: Math.max(3, Math.round(Math.min(w, h) / 9)) }) })

// ---------------------------------------------------------------- o móvel da vitrine
const sombraDeCima = (p: Pena, x: number, y: number, w: number, h: number, op: number): Pena => p.cheio(ret(x, y, w, h), linear(0, y, 0, y + h, [[0, alfa('#241815', op)], [1, alfa('#241815', 0)]]))

/** O fundo das prateleiras: tábua, pano ou veludo, conforme o lugar. */
type FundoDoMovel = 'pano' | 'tabua' | 'veludo' | 'pedra'
const FUNDOS: Record<FundoDoMovel, (p: Pena, r: Sorte, cor: string, x: number, y: number, w: number, h: number) => void> = {
  pano(p, r, c, x, y, w, h) { for (let i = 0; i < 13; i++) { const k = x + ((i + r() * 0.6) / 13) * w; p.cheio(liso([[k, y], [k + 34, y], [k + 26, y + h], [k - 12, y + h]], true, 0.6), tom(c, r() < 0.5 ? 0.035 : -0.035), { op: 0.5, borrao: 6 }) } },
  tabua(p, r, c, x, y, w, h) { for (let k = x + 8; k < x + w; k += 86) { p.cheio(ret(k, y, 86, h), tom(c, (r() - 0.5) * 0.035), { op: 0.7 }); veios(p, k + 5, y, 76, h, c, r, { deitado: false, n: 4, no: 0.5 }); p.traco(pol([[k, y], [k, y + h]], false), tom(c, -0.085), 2.4, { op: 0.7 }) } },
  veludo(p, _r, c, x, y) { for (let i = -1; i < 16; i++) for (let j = 0; j < 7; j++) { const [a, b] = [x + (i + (j % 2) / 2) * 104, y + j * 104]; p.traco(liso([[a, b], [a + 52, b + 48], [a + 104, b]], false, 0.6), tom(c, -0.06), 2, { op: 0.55 }).traco(liso([[a, b + 3], [a + 52, b + 51], [a + 104, b + 3]], false, 0.6), tom(c, 0.07), 1.4, { op: 0.35 }).cheio(elipse(a + 52, b + 50, 3.6), tom(c, -0.1), { op: 0.7 }) } },
  pedra(p, r, c, x, y, w, h) { for (let b = y, l = 0; b < y + h; b += 52, l++) for (let a = x - (l % 2) * 60; a < x + w; a += 120) p.volume(ret(a + 3, b + 3, 114, 46, 7), tom(c, (r() - 0.5) * 0.045), { larg: 4, esp: 1.2, forca: 0.5, contorno: tom(c, -0.1) }) },
}
const FUNDO_DE: Record<LugarDaLoja, FundoDoMovel> = { feira: 'pano', liso: 'tabua', ferreiro: 'tabua', boticario: 'tabua', taverna: 'tabua', livraria: 'tabua', joalheiro: 'veludo', armazem: 'tabua', viajante: 'pano', clandestino: 'pedra', leilao: 'veludo' }

/** O que cada lugar põe na cimalha, por cima da madeira. */
const ACABAMENTO: Partial<Record<LugarDaLoja, (p: Pena, c: CoresDoLugar) => void>> = {
  ferreiro(p, c) { for (const x of [-770, 726]) p.volume(ret(x, 16, 44, 70, 6), c.fio, { larg: 5 }); for (const x of [-748, 748]) for (const y of [32, 70]) p.volume(elipse(x, y, 6), tom(c.fio, 0.1), { larg: 2 }) },
  boticario(p, c) { p.traco(pol([[-760, 72], [760, 72]], false), c.fio, 3, { op: 0.8 }); for (const x of [-740, 740]) p.volume(elipse(x, 50, 13), c.fio, { larg: 4 }) },
  joalheiro(p, c) { p.traco(ret(-772, 30, 1544, 42, 5), c.fio, 3, { op: 0.9 }); for (const x of [-756, 756]) p.volume(liso([[x, 34], [x + 13, 51], [x, 68], [x - 13, 51]], true, 0.3), tom(c.fio, 0.05), { larg: 4 }) },
  leilao(p, c) { p.volume(ret(-790, 70, 1580, 10, 3), c.fio, { larg: 3 }); for (let i = 0; i < 79; i++) p.traco(pol([[-780 + i * 20, 80], [-780 + i * 20, 94]], false), c.fio, 5, { op: 0.9 }) },
  livraria(p, c) { p.traco(pol([[-764, 34], [764, 34]], false), c.fio, 2.4, { op: 0.6 }).traco(pol([[-764, 70], [764, 70]], false), c.fio, 2.4, { op: 0.6 }) },
  taverna(p, c) { for (let i = 0; i < 8; i++) { const x = -735 + i * 210; p.volume(elipse(x, 51, 7), c.fio, { larg: 2.4 }) } },
}
/** O toldo listrado, com a barra em ondas. */
function toldo(p: Pena, [a, b]: readonly [string, string]): void {
  const [n, w] = [18, 94]
  for (let i = 0; i < n; i++) { const x = -(n * w) / 2 + i * w; p.volume(liso([[x, -20], [x + w, -20], [x + w, 58], [x + w - 12, 80], [x + w / 2, 88], [x + 12, 80], [x, 58]], true, 0.5), i % 2 ? a : b, { larg: 7, esp: 1.8 }) }
  sombraDeCima(p, MOVEL.x, 86, MOVEL.w, 30, 0.3)
}

/**
 * O móvel, com as tábuas onde a grade manda. `vazado`: sem o fundo, para quando a parede é uma imagem do mestre.
 * `altura`: de uma tábua à outra; `tabua`: a testa da tábua, onde as plaquetas ficam.
 */
export function pintarMovel(lugar: LugarDaLoja, { linhas, altura, tabua, vazado = false }: MovelDaVitrine): Passo[] {
  const p = criarPena()
  const c = CORES[lugar]
  const r = sorteio(misturar(7, lugar, 'movel'))
  const { x, w, topo, pe } = MOVEL
  p.cheio(ret(x + 10, topo + 14, w + 14, pe - topo, 10), alfa('#2c1f1c', 0.36), { borrao: 12 })
  if (vazado) p.cheio(ret(x, topo, w, pe - topo), linear(0, topo, 0, pe, [[0, alfa('#1b1210', 0.34)], [1, alfa('#1b1210', 0.52)]]))
  else {
    p.cheio(ret(x, topo, w, pe - topo), linear(x, topo, x + w * 0.5, pe, [[0, tom(c.fundo, 0.045)], [0.6, c.fundo], [1, tom(c.fundo, -0.05)]]))
    p.grupo({ corta: ret(x, topo, w, pe - topo) }, () => FUNDOS[FUNDO_DE[lugar]](p, r, c.fundo, x, topo, w, pe - topo))
  }
  // a sombra dos cantos: é ela que dá fundura
  for (const [a, b] of [[x + 20, x + 150], [x + w - 20, x + w - 150]]) p.cheio(ret(Math.min(a, b), topo, 130, pe - topo), linear(a, 0, b, 0, [[0, alfa('#241815', 0.4)], [1, alfa('#241815', 0)]]))
  sombraDeCima(p, x, 78, w, 46, 0.42)
  for (let i = 1; i <= linhas; i++) {
    const y = VITRINE_Y + i * altura - tabua
    p.cheio(ret(x + 20, y - 26, w - 40, 26), linear(0, y - 26, 0, y, [[0, alfa('#241815', 0)], [1, alfa('#241815', 0.26)]]))
    p.cheio(pol([[x + 26, y - 9], [x + w - 26, y - 9], [x + w - 14, y + 1], [x + 14, y + 1]]), tom(c.madeira, 0.1))
    madeirame(p, x + 10, y, w - 20, tabua - 7, tom(c.madeira, 0.015), r)
    if (i < linhas) sombraDeCima(p, x + 18, y + tabua - 7, w - 36, 34, 0.46)
  }
  for (const k of [x - 8, x + w - 22]) madeirame(p, k, topo, 30, pe - topo + 4, c.madeira, r)
  if (c.toldo !== undefined) toldo(p, c.toldo)
  else {
    madeirame(p, x - 22, topo, w + 44, 58, tom(c.madeira, 0.02), r)
    p.volume(ret(x - 30, topo - 10, w + 60, 15, 4), tom(c.madeira, 0.05), { larg: 5 })
    sombraDeCima(p, x + 18, topo + 58, w - 36, 16, 0.4)
    ACABAMENTO[lugar]?.(p, c)
  }
  return p.passos
}

// ---------------------------------------------------------------- coisas do lugar
function lanterna(p: Pena, x: number, y: number, luz: string, s = 1): void {
  p.traco(pol([[x, -10], [x, y - 40 * s]], false), '#4c4642', 3)
  p.cheio(elipse(x, y + 6, 190 * s, 170 * s), radial(x, y + 6, 190 * s, [[0, alfa(luz, 0.5)], [0.4, alfa(luz, 0.17)], [1, alfa(luz, 0)]]))
  p.grupo({ x, y, ex: s }, () => {
    p.cheio(ret(-19, -26, 38, 56, 6), radial(0, 6, 36, [[0, '#fff8dd'], [0.5, luz], [1, tom(luz, -0.16)]]))
    for (const k of [-19, 0, 19]) p.traco(pol([[k, -26], [k, 30]], false), '#4a4340', 3)
    p.volume(liso([[-28, -22], [-12, -44], [12, -44], [28, -22]], true, 0.4), '#5d5550', { larg: 4 }).volume(ret(-27, 28, 54, 12, 4), '#5d5550', { larg: 4 })
  })
}
type Pendurado = (x: number, y: number) => void
function pendurados(p: Pena, y: number, x0: number, x1: number, coisas: readonly Pendurado[]): void {
  p.traco(liso([[x0, y - 8], [(x0 + x1) / 2, y + 7], [x1, y - 8]], false), '#6e5843', 4)
  coisas.forEach((c, i) => c((x0 + ((i + 0.5) / coisas.length) * (x1 - x0)), y))
}
const ramo = (p: Pena, r: Sorte, cor: string): Pendurado => (x, y) => {
  p.traco(pol([[x, y], [x, y + 22]], false), '#8a6f4e', 3)
  for (let i = 0; i < 15; i++) { const a = (r() - 0.5) * 1.1; const l = 34 + r() * 62; const [ex, ey] = [x + Math.sin(a) * l * 0.62, y + 20 + l]; p.traco(liso([[x, y + 20], [x + (ex - x) * 0.4, y + 20 + l * 0.5], [ex, ey]], false), tom(cor, -0.12), 1.6).volume(elipse(ex, ey - 6, 6, 11, -a * 40), tom(cor, (r() - 0.5) * 0.12), { larg: 1.6, esp: 1 }) }
  p.volume(ret(x - 8, y + 14, 16, 13, 4), '#b8906a', { larg: 2 })
}
function barril(p: Pena, cx: number, cy: number, s: number, r: Sorte, cor = '#8d6440'): void {
  p.volume(elipse(cx, cy, s, s), tom(cor, -0.05), { larg: 8, esp: 2.2 })
  p.volume(elipse(cx, cy, s * 0.86, s * 0.86), cor, { larg: 6, esp: 1.6, dentro: () => { for (let i = -3; i <= 3; i++) { p.traco(pol([[cx + (i + 0.5) * s * 0.25, cy - s], [cx + (i + 0.5) * s * 0.25, cy + s]], false), tom(cor, -0.15), 2.2, { op: 0.75 }) } veios(p, cx - s, cy - s, 2 * s, 2 * s, cor, r, { deitado: false, n: 10, no: 0 }) } })
  p.traco(elipse(cx, cy, s * 0.93, s * 0.93), '#6f7478', s * 0.08).traco(elipse(cx, cy, s * 0.93, s * 0.93), '#a3a8aa', 1.6, { op: 0.6, dx: -1.6, dy: -1.6 })
}
function lombadas(p: Pena, r: Sorte, x0: number, x1: number, y: number, alto = 128): void {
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
function cortina(p: Pena, x0: number, x1: number, y0: number, y1: number, cor: string, dobras: number): void {
  const w = (x1 - x0) / dobras
  for (let i = 0; i < dobras; i++) {
    const x = x0 + i * w
    const d = liso([[x, y0], [x + w * 1.08, y0], [x + w * 1.1, (y0 + y1) / 2], [x + w * 1.08, y1], [x, y1], [x, (y0 + y1) / 2]], true, 0.5)
    p.cheio(d, linear(x, 0, x + w * 1.1, 0, [[0, tom(cor, -0.1)], [0.35, tom(cor, 0.06)], [0.7, tom(cor, -0.03)], [1, tom(cor, -0.15)]]))
  }
}
function caixote(p: Pena, x: number, y: number, w: number, h: number, cor: string, r: Sorte): void {
  p.chao(x + w / 2, y + h, w * 0.6, 14, 0.4)
  madeirame(p, x, y, w, h, tom(cor, -0.05), r)
  for (let k = 0; k < 4; k++) madeirame(p, x + 5, y + 5 + k * ((h - 10) / 4), w - 10, (h - 10) / 4 - 3, tom(cor, (r() - 0.5) * 0.05), r)
  p.grupo({ giro: (Math.atan2(h, w) * 180) / Math.PI, px: x + w / 2, py: y + h / 2 }, () => madeirame(p, x - 4, y + h / 2 - 8, w + 8, 16, tom(cor, 0.02), r))
  madeirame(p, x, y, 18, h, cor, r); madeirame(p, x + w - 18, y, 18, h, cor, r)
}
const PALETA_DE_SACO = ['#c4ab7e', '#b69a6c', '#cbb68d']
function sacao(p: Pena, x: number, y: number, s: number, r: Sorte): void {
  const c = PALETA_DE_SACO[Math.floor(r() * 3)]
  p.chao(x, y, s * 0.7, 12, 0.4)
  p.volume(liso([[x - s * 0.36, y - s * 0.95], [x - s * 0.58, y - s * 0.4], [x - s * 0.52, y - 4], [x, y + 3], [x + s * 0.52, y - 4], [x + s * 0.58, y - s * 0.4], [x + s * 0.36, y - s * 0.95], [x, y - s * 0.82]]), c, { larg: 9, esp: 2 })
  p.volume(liso([[x - s * 0.4, y - s * 1.02], [x, y - s * 1.18], [x + s * 0.4, y - s * 1.02], [x + s * 0.3, y - s * 0.84], [x - s * 0.3, y - s * 0.84]]), tom(c, 0.03), { larg: 5 })
}

const LADOS = [-905, 905]
const LUGAR: Record<LugarDaLoja, (p: Pena, r: Sorte, c: CoresDoLugar) => void> = {
  feira(p, r) {
    p.cheio(ret(PALCO.esq, 0, LARG, 700), linear(-400, 0, 300, 660, [[0, '#9fc9d4'], [0.6, '#d5e4d8'], [1, '#efe3c0']]))
    for (const [x, y, s] of [[-930, 210, 1], [890, 170, 1.1]]) for (const [dx, dy, k] of [[-50, 8, 34], [0, -8, 44], [48, 6, 36]]) p.cheio(elipse(x + dx * s, y + dy * s, k * s * 1.3, k * s * 0.8), '#ffffff', { op: 0.7, borrao: 2 })
    // a praça ao fundo: casas, outras barracas e as bandeirinhas
    for (const [x, w, h, cor] of [[-1200, 170, 330, '#c9a284'], [-1040, 150, 260, '#d8c19a'], [-900, 140, 300, '#b98f78'], [770, 150, 280, '#d8c19a'], [910, 150, 340, '#c08d74'], [1050, 170, 290, '#cdb18c']] as const) {
      p.volume(ret(x, 620 - h, w, h + 60, 3), cor, { larg: 6, esp: 1.8 }).volume(liso([[x - 12, 622 - h], [x + w / 2, 560 - h], [x + w + 12, 622 - h]], true, 0.1), '#8f5a48', { larg: 6, esp: 1.8 })
      for (const k of [0.28, 0.68]) p.volume(ret(x + w * k - 14, 660 - h, 28, 38, 3), '#5f7580', { larg: 4, esp: 1.4 })
    }
    for (const [x, a, b] of [[-1010, '#b2554b', '#eee0bd'], [1000, '#7a8f4e', '#f1e4c4']] as const) for (let i = 0; i < 6; i++) p.volume(liso([[x - 102 + i * 34, 470], [x - 68 + i * 34, 470], [x - 68 + i * 34, 520], [x - 85 + i * 34, 530], [x - 102 + i * 34, 520]], true, 0.4), i % 2 ? a : b, { larg: 4, esp: 1.4 })
    for (const x of [-1010, 1000]) { for (const d of [-94, 90]) madeirame(p, x + d, 516, 10, 170, '#8a6847', r); madeirame(p, x - 104, 606, 210, 14, '#a57c50', r); for (let i = 0; i < 6; i++) p.volume(elipse(x - 78 + i * 31, 594, 15), ['#c25b46', '#d9a441', '#7f9c4e'][i % 3], { larg: 4, esp: 1.4 }) }
    for (const [x0, x1] of [[-1200, -790], [790, 1200]]) { p.traco(liso([[x0, 90], [(x0 + x1) / 2, 158], [x1, 96]], false), '#6e5843', 3); for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9; const [x, y] = [x0 + (x1 - x0) * t, 92 + 62 * 4 * t * (1 - t)]; p.volume(pol([[x - 15, y], [x + 15, y], [x, y + 32]]), ['#b2554b', '#e0b04c', '#33808a', '#7a8f4e'][i % 4], { larg: 3, esp: 1.2 }) } }
  },
  liso(p, r, c) { reboco(p, r, c.parede); lambri(p, r, c.madeira, 560); madeirame(p, PALCO.esq - 10, -12, LARG + 20, 30, c.madeira, r) },
  ferreiro(p, r, c) {
    pedras(p, r, c.parede)
    madeirame(p, PALCO.esq - 10, -14, LARG + 20, 40, c.madeira, r)
    // a fornalha acesa, do lado
    p.volume(liso([[-1040, 700], [-1040, 470], [-1010, 400], [-905, 356], [-800, 400], [-770, 470], [-770, 700]], true, 0.5), tom('#7f766c', -0.03), { larg: 9, esp: 2.4 })
    const boca = liso([[-1002, 690], [-1002, 500], [-966, 440], [-905, 416], [-844, 440], [-808, 500], [-808, 690]], true, 0.6)
    p.cheio(boca, radial(-905, 670, 250, [[0, '#ffdf92'], [0.3, '#f79c46'], [0.65, '#b4502c'], [1, '#4a2a24']]))
    p.grupo({ corta: boca }, () => { for (let i = 0; i < 9; i++) { const x = -1000 + i * 24; const h = 70 + r() * 120; p.cheio(liso([[x - 18, 692], [x - 12, 692 - h * 0.5], [x + (r() - 0.5) * 16, 692 - h], [x + 14, 692 - h * 0.45], [x + 20, 692]]), i % 2 ? '#ffd37a' : '#ff9d4a', { op: 0.55, borrao: 3 }) } })
    p.traco(boca, contorno('#7f766c'), 3.4)
    p.cheio(elipse(-905, 560, 300, 260), radial(-905, 560, 300, [[0, alfa('#ffb45e', 0.34)], [1, alfa('#ffb45e', 0)]]))
    madeirame(p, 800, 250, 210, 20, c.madeira, r)
    for (const [x, d] of [[842, 0], [968, 16]]) { p.cheio(elipse(x, 278 + d, 5), '#4b443f'); p.traco(liso([[x, 278 + d], [x - 30, 334 + d], [x - 26, 396 + d], [x + 3, 412 + d], [x + 30, 394 + d], [x + 30, 334 + d], [x, 278 + d]], false), '#5d6164', 8).traco(liso([[x, 278 + d], [x - 30, 334 + d], [x - 26, 396 + d]], false), '#9ea3a5', 2.2) }
    p.volume(liso([[806, 560], [830, 540], [986, 540], [1010, 566], [960, 584], [950, 610], [980, 640], [840, 640], [868, 610], [858, 584]], true, 0.4), '#5d6164', { larg: 7, esp: 2 }); barril(p, 905, 700, 62, r)
  },
  boticario(p, r, c) {
    reboco(p, r, c.parede)
    lambri(p, r, mistura(c.madeira, '#7f9276', 0.45), 580)
    madeirame(p, PALCO.esq - 10, -10, LARG + 20, 34, c.madeira, r)
    pendurados(p, 34, -1100, -800, [ramo(p, r, '#8ba363'), ramo(p, r, '#b07a72'), ramo(p, r, '#7f9c5c')]); pendurados(p, 34, 800, 1100, [ramo(p, r, '#a9924e'), ramo(p, r, '#6f9470'), ramo(p, r, '#9a86b0')])
    for (const x0 of [-1174, 816]) for (let y = 300; y < 610; y += 76) for (let x = x0; x < x0 + 340; x += 90) { p.volume(ret(x, y, 84, 70, 4), tom(c.madeira, (r() - 0.5) * 0.04), { larg: 5 }); p.cheio(ret(x + 20, y + 14, 44, 17, 2), '#efe6cd').volume(elipse(x + 42, y + 49, 6), '#b89552', { larg: 2 }) }
  },
  taverna(p, r, c) {
    tabuas(p, r, c.parede)
    madeirame(p, PALCO.esq - 10, -16, LARG + 20, 48, tom(c.madeira, -0.02), r)
    for (const x of [-1100, 1100]) madeirame(p, x - 20, 0, 40, 700, tom(c.madeira, -0.02), r)
    for (const x of LADOS) { barril(p, x, 610, 88, r, '#7b4a30'); barril(p, x - 6, 436, 84, r, '#8a5636'); p.volume(ret(x - 8, 650, 16, 24, 3), '#b89552', { larg: 3 }).volume(ret(x - 14, 670, 28, 9, 3), '#b89552', { larg: 2 }) }
    lanterna(p, 905, 190, c.luz)
  },
  livraria(p, r, c) {
    chapa(p, tom(c.madeira, -0.12))
    for (const [x0, x1] of [[-1200, -790], [790, 1200]]) for (let y = 160; y < 700; y += 134) { lombadas(p, r, x0 + 6, x1 - 4, y, 112); madeirame(p, x0, y, x1 - x0, 14, c.madeira, r) }
    for (const x of [-1040, 1040]) madeirame(p, x - 11, 0, 22, 700, tom(c.madeira, 0.02), r)
    madeirame(p, PALCO.esq - 10, -14, LARG + 20, 40, tom(c.madeira, 0.02), r)
    p.grupo({ giro: 7, px: 910, py: 690 }, () => { for (const x of [858, 948]) madeirame(p, x, 60, 13, 660, tom(c.madeira, 0.07), r); for (let y = 110; y < 690; y += 62) madeirame(p, 862, y, 94, 11, tom(c.madeira, 0.08), r) })
  },
  joalheiro(p, _r, c) {
    chapa(p, c.parede, 0.06)
    for (let x = PALCO.esq; x < PALCO.dir; x += 110) for (let y = 40, l = 0; y < 540; y += 74, l++) { const a = x + (l % 2) * 55; p.cheio(liso([[a, y], [a + 10, y + 16], [a, y + 32], [a - 10, y + 16]], true, 0.6), '#c5a768', { op: 0.24 }) }
    for (let x = PALCO.esq; x < PALCO.dir; x += 200) p.volume(ret(x + 8, 570, 184, 130, 4), tom(c.parede, -0.05), { larg: 6 }).traco(ret(x + 22, 584, 156, 110, 3), '#c5a768', 2.4, { op: 0.7 })
    p.volume(ret(PALCO.esq - 10, 550, LARG + 20, 16, 3), '#b89552', { larg: 4 }).volume(ret(PALCO.esq - 10, -10, LARG + 20, 34, 3), tom(c.madeira, 0.02), { larg: 6 }).volume(ret(PALCO.esq - 10, 24, LARG + 20, 9, 2), '#b89552', { larg: 3 })
    p.volume(ret(836, 210, 138, 300, 69), '#b89552', { larg: 7 }).cheio(ret(850, 224, 110, 272, 55), linear(850, 224, 960, 496, [[0, '#dcebe8'], [0.5, '#a9c3c5'], [1, '#6f9299']])); p.brilho(pol([[880, 460], [926, 280]], false), 11, 0.35)
    lanterna(p, -905, 470, c.luz, 0.85)
  },
  armazem(p, r, c) {
    tabuas(p, r, c.parede, 84, false)
    madeirame(p, PALCO.esq - 10, -14, LARG + 20, 42, c.madeira, r)
    for (const [x0, y] of [[-1190, 380], [800, 300], [800, 440]]) { madeirame(p, x0, y, 390, 16, c.madeira, r); for (let i = 0; i < 6; i++) p.volume(ret(x0 + 14 + i * 62, y - 74 + (i % 3) * 9, 50, 74 - (i % 3) * 9, 8), ['#8c5b4a', '#5f7f7a', '#b1934f', '#6f7f9a'][i % 4], { larg: 5 }).volume(ret(x0 + 18 + i * 62, y - 82 + (i % 3) * 9, 42, 12, 4), '#d9caa4', { larg: 3 }) }
    for (const [x, y, s] of [[-1090, 700, 120], [-960, 702, 124], [-860, 704, 96], [866, 704, 104], [975, 702, 126], [1090, 700, 120]]) sacao(p, x, y, s, r)
  },
  viajante(p) {
    p.cheio(ret(PALCO.esq, 0, LARG, 700), linear(-400, 0, 300, 660, [[0, '#a9cbd2'], [0.6, '#dbe4d3'], [1, '#efe2bd']]))
    for (const [x, y, s] of [[-930, 170, 1], [920, 210, 1.1]]) for (const [dx, dy, k] of [[-50, 8, 34], [0, -8, 44], [48, 6, 36], [90, 14, 22]]) p.cheio(elipse(x + dx * s, y + dy * s, k * s * 1.3, k * s * 0.8), '#ffffff', { op: 0.6, borrao: 2 })
    for (const [y, cor, a] of [[430, '#a4b9ad', 60], [490, '#93ad86', 46], [560, '#7f9b6c', 30]] as const) p.cheio(liso([[-1260, y + 20], [-900, y - a], [-500, y + 10], [-120, y - a * 0.8], [240, y + 14], [640, y - a], [1000, y + 6], [1260, y - 20], [1260, 700], [-1260, 700]]), linear(0, y - 60, 0, y + 160, [[0, tom(cor, 0.05)], [1, tom(cor, -0.05)]]))
    p.cheio(liso([[-1000, 700], [-980, 620], [-900, 560], [-930, 510], [-880, 480], [-870, 482], [-890, 512], [-850, 566], [-880, 630], [-830, 700]]), '#dcc79a', { op: 0.9 })
    for (const [x, y, s] of [[-1040, 520, 1.3], [850, 520, 1.1], [980, 540, 1.5]]) { p.traco(pol([[x, y + 40 * s], [x, y]], false), '#7c6247', 7 * s); p.volume(liso([[x - 34 * s, y + 4], [x - 22 * s, y - 36 * s], [x, y - 62 * s], [x + 24 * s, y - 36 * s], [x + 34 * s, y + 4], [x, y + 14 * s]]), '#6f9160', { larg: 8 * s }) }
    // a roda da carroça
    p.traco(elipse(930, 660, 104, 104), contorno('#8a5f38'), 25).traco(elipse(930, 660, 104, 104), '#9a6b40', 20).traco(elipse(930, 660, 112, 112), '#6f7478', 5)
    for (let i = 0; i < 8; i++) { const a = (i / 8) * Math.PI * 2 + 0.2; p.traco(pol([[930, 660], [930 + Math.cos(a) * 98, 660 + Math.sin(a) * 98]], false), contorno('#9a6b40'), 13).traco(pol([[930, 660], [930 + Math.cos(a) * 98, 660 + Math.sin(a) * 98]], false), '#a87a4a', 9) }
    p.volume(elipse(930, 660, 22), '#8a5f38', { larg: 5 })
  },
  clandestino(p, r, c) {
    tijolos(p, r, c.parede)
    madeirame(p, PALCO.esq - 10, -14, LARG + 20, 38, c.madeira, r)
    lanterna(p, 905, 190, c.luz, 1.1)
    caixote(p, -1130, 480, 180, 220, c.madeira, r); caixote(p, -960, 560, 160, 140, c.madeira, r); caixote(p, 810, 540, 180, 160, c.madeira, r); caixote(p, 970, 430, 150, 270, c.madeira, r)
    p.cheio(ret(PALCO.esq, 0, LARG, 700), radial(860, 190, 1500, [[0, alfa('#241a26', 0)], [0.35, alfa('#241a26', 0.12)], [1, alfa('#1d1524', 0.55)]]))
  },
  leilao(p, _r, c) {
    chapa(p, tom(c.parede, -0.05))
    cortina(p, PALCO.esq - 20, PALCO.dir + 40, 0, 700, c.parede, 26)
    for (let i = 0; i < 9; i++) { const x = -1200 + i * 270; p.volume(liso([[x, -20], [x + 280, -20], [x + 276, 40], [x + 210, 96], [x + 140, 112], [x + 70, 96], [x + 4, 40]], true, 0.8), tom(c.parede, 0.01), { larg: 12, esp: 2 }); p.traco(liso([[x + 6, 42], [x + 70, 94], [x + 140, 110], [x + 210, 94], [x + 274, 42]], false), '#c9a052', 7, { trace: [5, 4] }) }
    for (const x of LADOS) { p.volume(liso([[x - 34, 700], [x - 20, 560], [x - 28, 540], [x + 28, 540], [x + 20, 560], [x + 34, 700]], true, 0.3), '#b89552', { larg: 6 }); lanterna(p, x, 500, c.luz, 0.8) }
  },
}

/** A parede inteira do lugar. */
export function pintarParede(lugar: LugarDaLoja, semente: number): Passo[] {
  const p = criarPena()
  const c = CORES[lugar]
  LUGAR[lugar](p, sorteio(misturar(semente, lugar, 'parede')), c)
  luzDoLugar(p, c)
  return p.passos
}
/** A luz de cima, à esquerda, e a sombra do outro lado e junto do balcão. Vai também por cima da imagem do mestre. */
export function luzDoLugar(p: Pena, c: CoresDoLugar): void {
  p.cheio(ret(PALCO.esq, 0, LARG, 700), radial(-430, -80, 1300, [[0, alfa(c.luz, 0.3)], [0.5, alfa(c.luz, 0.06)], [1, alfa('#1f1520', 0.3)]]))
  p.cheio(ret(PALCO.esq, 600, LARG, 100), linear(0, 600, 0, 700, [[0, alfa('#1f1520', 0)], [1, alfa('#1f1520', 0.4)]]))
}

/** O balcão: o tampo onde as coisas ficam e a frente dele, que a faixa dela cobre. */
export function pintarBalcao(lugar: LugarDaLoja, semente: number): Passo[] {
  const p = criarPena()
  const { balcao: c, pano } = CORES[lugar]
  const r = sorteio(misturar(semente, lugar, 'balcao'))
  const { tampo, beira } = PALCO
  p.cheio(ret(PALCO.esq, tampo, LARG, beira - tampo), linear(-600, tampo, 500, beira, [[0, tom(c, 0.07)], [0.5, tom(c, 0.02)], [1, tom(c, -0.05)]]))
  const linhas = [tampo, tampo + 28, tampo + 62, tampo + 100, beira]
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
  p.volume(liso([[-332, tampo + 22], [332, tampo + 22], [376, beira + 2], [376, beira + 38], [-376, beira + 38], [-376, beira + 2]], true, 0.14), pano, { larg: 8, esp: 2 })
  p.traco(pol([[-318, tampo + 32], [318, tampo + 32], [360, beira - 4], [-360, beira - 4]]), mistura(pano, '#d8b770', 0.62), 2.6, { op: 0.8 })
  // a beira grossa e a frente do balcão
  p.volume(ret(PALCO.esq - 10, beira, LARG + 20, 34, 5), tom(c, 0.03), { larg: 8, esp: 2 })
  p.cheio(ret(PALCO.esq, beira + 34, LARG, 260), linear(0, beira + 34, 0, 1080, [[0, tom(c, -0.17)], [0.25, tom(c, -0.12)], [1, tom(c, -0.2)]]))
  for (let x = PALCO.esq + 40; x < PALCO.dir; x += 240) p.volume(ret(x, beira + 56, 210, 160, 5), tom(c, -0.1), { larg: 9, esp: 2 })
  p.cheio(ret(PALCO.esq, beira + 34, LARG, 40), linear(0, beira + 34, 0, beira + 74, [[0, alfa('#1f1520', 0.5)], [1, alfa('#1f1520', 0)]]))
  p.volume(liso([[-376, beira], [376, beira], [378, beira + 32], [376, beira + 54], [-376, beira + 54], [-378, beira + 32]], true, 0.14), tom(pano, -0.03), { larg: 7, esp: 2 })
  p.traco(pol([[-370, beira + 44], [370, beira + 44]], false), mistura(pano, '#d8b770', 0.62), 5, { trace: [3, 5] })
  return p.passos
}

/** O lugar inteiro em miniatura, com algumas coisas dele na vitrine: é como o mestre escolhe onde a loja fica. */
export function pintarMiniatura(lugar: LugarDaLoja, exemplos: readonly DesenhoDaCoisa[]): Passo[] {
  const [linhas, altura, tabua, s] = [2, VITRINE.h / 2, 46, 2.1]
  const passo = 1420 / Math.ceil(exemplos.length / linhas)
  const coisas = exemplos.flatMap((desenho, i): Passo[] => {
    const l = i % linhas
    const [x, y] = [-710 + (Math.floor(i / linhas) + 0.5) * passo - 50 * s, VITRINE_Y + (l + 1) * altura - tabua - 97 * s]
    return [{ t: 'g', x, y, giro: 0, ex: s, ey: s, px: 0, py: 0, op: 1 }, ...pintarItem(desenho), { t: 'f' }]
  })
  return [...pintarParede(lugar, 7), ...pintarMovel(lugar, { linhas, altura, tabua }), ...coisas, ...pintarBalcao(lugar, 7)]
}
