/**
 * As versões do TRONCO CAÍDO COMPRIDO (22/12/2026, `../troncoComprido.ts`): a lisa (3 casas), a de raiz arrancada (6), a de
 * musgo com orelha-de-pau e a nevada. A tora é a mesma; muda a ponta e o que pousou em cima dela.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../../ruido'
import { tomDoMeio } from '../../materiais'
import type { MontarMovel, ContextoDoMovel } from '../contexto'
import { elipseGirada, type Forma } from '../formas'
import { contato, ruido, type Cena, type Textura } from '../motor'
import { DOIS_TOCOS, porTora, type Tora } from '../troncoComprido'

// ---------- o musgo ----------

/** Do vão entre as almofadas à ponta clara. */
const MUSGO: readonly Rgb[] = [0.52, 0.76, 0.98, 1.2].map((k) => rgb(tomDoMeio('musgo', k)))
/** O lado (px) de cada almofada do musgo. */
const ALMOFADA = 2.9

/** As manchas: onde (fração do comprimento), em que lado (-1 a 1), e o meio comprimento e a meia largura em raios da tora. */
const MANCHAS: readonly (readonly [onde: number, lado: number, comprida: number, larga: number])[] = [
  [0.2, -0.34, 1.7, 0.56],
  [0.47, 0.06, 1.1, 0.66],
  [0.61, -0.62, 1.5, 0.4],
  [0.86, -0.2, 0.9, 0.52],
]

/** Uma mancha de beira recortada. Só cresce até a beira da tora. */
function manchaDe(t: Tora, [onde, lado, comprida, larga]: (typeof MANCHAS)[number], semente: number): Forma {
  const x = t.x0 + (t.x1 - t.x0) * onde
  const r = t.raio(x)
  const y = t.meio(x) + lado * r
  const [a, b] = [comprida * r, larga * r]
  return {
    b: [x - a * 1.4, y - b * 1.6, x + a * 1.4, y + b * 1.6],
    d: (px, py) => Math.max((Math.hypot((px - x) / a, (py - y) / b) - 1) * b + 7 * ruido(px * 0.13 + semente, py * 0.16) + 2.4 * ruido(px * 0.4, py * 0.4 + semente), Math.abs(py - t.meio(px)) - t.raio(px) - 0.6),
  }
}

/** As almofadas: bolas miúdas de luz e sombra, cada uma no seu tom. */
const texDoMusgo = (t: Tora): Textura => (_u, _v, x, y, _p, s) => {
  const i = Math.floor(x / ALMOFADA)
  const j = Math.floor(y / ALMOFADA)
  let perto = Infinity
  let tom = 0
  for (let b = j - 1; b <= j + 1; b += 1) {
    for (let a = i - 1; a <= i + 1; a += 1) {
      const dx = (x - (a + hash(a, b, 351)) * ALMOFADA) / ALMOFADA
      const dy = (y - (b + hash(a, b, 352)) * ALMOFADA) / ALMOFADA
      const d = dx * dx + dy * dy
      if (d >= perto) continue
      perto = d
      tom = 1.35 + 0.9 * (hash(a, b, 353) - 0.5) + 1.7 * (dx * t.luz[0] + dy * t.luz[1])
    }
  }
  tom = Math.min(2.99, Math.max(0, tom - 1.1 * passoSuave(0.34, 0.8, perto) + 1.5 * ruido(x * 0.07, y * 0.09)))
  const cor = misturar(MUSGO[Math.floor(tom)], MUSGO[Math.floor(tom) + 1], tom % 1)
  s[0] = cor[0]
  s[1] = cor[1]
  s[2] = cor[2]
}

// ---------- a orelha-de-pau ----------

/** De dentro para a beira: o pardo, o ocre, a faixa clara e a beira creme. */
const ORELHA: readonly Rgb[] = ['#5f3f2e', '#9c6a42', '#c99b66', '#ecdcbc'].map(rgb)
/** Cada orelha: onde (fração do comprimento), o lado (-1 em cima, 1 embaixo) e o raio (px). */
const ORELHAS: readonly (readonly [onde: number, lado: -1 | 1, raio: number])[] = [[0.385, 1, 6.6], [0.44, 1, 8.6], [0.505, 1, 6], [0.8, -1, 6.6], [0.85, -1, 4.8]]

/** A prateleira de fungo: meia roda que sai do lado da tora, em faixas. */
function porOrelha(c: ContextoDoMovel, cena: Cena, t: Tora, [onde, lado, raio]: (typeof ORELHAS)[number], semente: number): void {
  const x0 = t.x0 + (t.x1 - t.x0) * onde
  const y0 = t.meio(x0) + lado * t.raio(x0) * 0.86
  const naRoda = (x: number, y: number): number => Math.hypot((x - x0) / raio, (y - y0) / (raio * 0.96)) + 0.12 * ruido(Math.atan2(y - y0, x - x0) * 2.2, semente)
  /** Px da linha em que ela gruda na casca, que não é reta. */
  const daCasca = (x: number, y: number): number => lado * (y - y0) + raio * 0.22 + 2.4 * ruido(x * 0.28, semente)
  const forma: Forma = { b: [x0 - raio * 1.1, y0 - raio * 1.1, x0 + raio * 1.1, y0 + raio * 1.1], d: (x, y) => Math.max((naRoda(x, y) - 1) * raio, -daCasca(x, y)) }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const q = naRoda(x, y)
    const faixa = Math.min(2.99, Math.max(0, 3.4 * q - 0.35 + 0.4 * Math.sin(q * 15)))
    const cor = misturar(ORELHA[Math.floor(faixa)], ORELHA[Math.floor(faixa) + 1], passoSuave(0.2, 0.8, faixa % 1))
    const claro = 1 - 0.4 * passoSuave(3, 0, daCasca(x, y))
    s[0] = cor[0] * claro
    s[1] = cor[1] * claro
    s[2] = cor[2] * claro
  }
  cena.sombras.push({ forma, z: c.g * 0.3, solta: true }, contato(forma, 0.16))
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: ORELHA[1] }, { textura, bisel: 1.2, contorno: 0.2, semente, projeta: { dist: 2, forca: 0.34, suave: 1.2 } }))
}

// ---------- a neve ----------

const NEVE: readonly Rgb[] = ['#b2c3d3', '#cedae5', '#e4ecf2', '#eff3f5'].map(rgb)
/** Os montes de neve no alto da tora: onde (fração do comprimento), o meio comprimento e a meia largura em raios. Onde dois se afastam, a casca aparece. */
const MONTES: readonly (readonly [onde: number, comprido: number, largo: number])[] = [[0.1, 1.2, 0.52], [0.21, 1.5, 0.64], [0.41, 0.8, 0.46], [0.52, 1.9, 0.66], [0.66, 1.3, 0.54], [0.85, 1.7, 0.6]]
/** Em que lado da tora (-1 a 1) a neve se deita: a parte de cima segura mais. */
const LADO_DA_NEVE = -0.26
/** Em quantos px um monte se funde no vizinho. */
const EMENDA = 9

function porNeve(c: ContextoDoMovel, cena: Cena, t: Tora): void {
  const montes = MONTES.map(([onde, comprido, largo]) => {
    const x = t.x0 + (t.x1 - t.x0) * onde
    const r = t.raio(x)
    return { x, y: t.meio(x) + LADO_DA_NEVE * r, a: comprido * r, b: largo * r }
  })
  const forma: Forma = {
    b: [t.x0, -c.hh, t.x1 + 4, c.hh],
    d: (x, y) => {
      let total = 99
      for (const { x: mx, y: my, a, b } of montes) {
        const d = (Math.hypot((x - mx) / a, (y - my) / b) - 1) * b
        const h = Math.max(EMENDA - Math.abs(total - d), 0) / EMENDA
        total = Math.min(total, d) - (h * h * EMENDA) / 4
      }
      // A neve para na casca: por cima do corte serrado, a ponta sumia.
      return Math.max(total + 5 * ruido(x * 0.11, y * 0.11 + 3) + 1.6 * ruido(x * 0.34, y * 0.34), t.x0 + 2 - x + 5 * ruido(y * 0.2, 3))
    },
  }
  const deitar = (monte: Forma, semente: number, alto: number): void => {
    const textura: Textura = (_u, _v, x, y, _p, s) => {
      // A beira que não vê a luz é a sombra azul, que sobe em degrau; no alto fica o brilho.
      const fundo = -monte.d(x, y)
      const naSombra = passoSuave(-0.5, 0.5, -((x - t.x0) * 0.02 * t.luz[0] + (y - t.meio(x) - LADO_DA_NEVE * t.raio(x)) * 0.13 * t.luz[1]))
      const tom = Math.min(2.99, Math.max(0, 2.35 - 2.4 * passoSuave(alto, 0.4, fundo + 2 * ruido(x * 0.12, 5)) * naSombra - 0.9 * passoSuave(0.08, 0.2, ruido(x * 0.045 + 11, y * 0.13)) + 0.5 * (1 - naSombra)))
      const cor = misturar(NEVE[Math.floor(tom)], NEVE[Math.floor(tom) + 1], passoSuave(0.3, 0.7, tom % 1))
      s[0] = cor[0]
      s[1] = cor[1]
      s[2] = cor[2]
    }
    cena.partes.push(c.peca(monte, { classe: 'liso', rgb: NEVE[2] }, { textura, bisel: 1.8, contorno: 0.08, semente, projeta: { dist: 2, forca: 0.3, suave: 1.4 } }))
  }
  t.galhos.forEach(({ x, y, rumo, ate, grosso }, i) => {
    const longe = ate * 0.86
    deitar(elipseGirada(x + Math.cos(rumo) * longe - 0.6, y + Math.sin(rumo) * longe - 0.8, grosso * 0.8, grosso * 0.66, rumo), 91 + i, 3)
  })
  deitar(forma, 90, 6)
}

export const versoesDoTroncoComprido: Record<string, MontarMovel> = {
  liso: (c, cena) => {
    porTora(c, cena, { tocos: [], fim: 'lasca' })
  },
  raizArrancada: (c, cena) => {
    porTora(c, cena, { tocos: [[0.46, -1, 50, 5]], fim: 'raiz' })
  },
  musgo: (c, cena) => {
    const tora = porTora(c, cena, { tocos: DOIS_TOCOS, fim: 'lasca' })
    MANCHAS.forEach((mancha, i) => {
      cena.partes.push(c.peca(manchaDe(tora, mancha, i * 31), { classe: 'liso', rgb: MUSGO[1] }, { textura: texDoMusgo(tora), bisel: 1.3, contorno: 0.14, semente: 100 + i, projeta: { dist: 1.2, forca: 0.24, suave: 1 } }))
    })
    ORELHAS.forEach((orelha, i) => porOrelha(c, cena, tora, orelha, 110 + i))
  },
  nevado: (c, cena) => {
    porNeve(c, cena, porTora(c, cena, { tocos: DOIS_TOCOS, fim: 'lasca', frio: true }))
  },
}
