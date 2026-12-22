/**
 * TRONCO CAÍDO COMPRIDO (22/12/2026): a tora deitada que atravessa a trilha e serve de ponte ou de cobertura, vista de
 * cima. A 25% de zoom sobram a faixa clara no alto, a sombra embaixo e as duas pontas diferentes: a serrada, com a
 * madeira clara, e a partida, em lasca ou em raiz.
 *
 * A grossura sai da altura da pegada e o detalhe tem tamanho fixo: esticada, a tora fica mais comprida, não mais gorda.
 * A casca são seis faces ao longo, com um sulco em cada divisa. Lisa, em degradê de cilindro, ela lia como cano.
 *
 * Material: `lenha` (a casca; o corte sai dela, como em `troncos.ts`). As versões estão em `versoes/troncoCompridoVersoes.ts`.
 */
import { hash, limitar01, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { elipse, elipseGirada, poligono, type Caixa, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { desgirado } from './pedraLapidada'

/** A altura da tora (casas) e a grossura dela em fração da pegada: a sobra é do toco de galho e da raiz. */
const ALTURA = 0.6
const GROSSURA = 0.62
/** O rumo da luz na tela. */
const LUZ: Ponto = [-0.79, -0.61]

// ---------- as cores ----------

/** A casca da sombra à luz, em cinco tons: vezes a cor do material. A bétula já é clara e tem menos para subir. */
const DEGRAUS = [0.53, 0.75, 1.01, 1.32, 1.64]
const DEGRAUS_DA_BETULA = [0.5, 0.68, 0.86, 1, 1.12]
const CERNE_DO_CARVALHO = rgb('#b08a5e')
const CERNE_DO_PINHO = rgb('#bf9b69')
const CERNE_DA_BETULA = rgb('#c6b28b')
/** A casca do pinho é a mais clara das duas fendidas: a luz dela separa do carvalho. */
const VERMELHO_DA_CASCA_DO_PINHO = 115
const TERRA: readonly Rgb[] = ['#3f3026', '#5a4635', '#775f48'].map(rgb)
const PEDRINHA = rgb('#8f887b')

const vezes = (c: Rgb, k: number): Rgb => [Math.min(245, c[0] * k), Math.min(245, c[1] * k), Math.min(245, c[2] * k)]

export interface MadeiraDaTora {
  readonly escada: readonly Rgb[]
  readonly cerne: Rgb
  readonly betula: boolean
}

function madeiraDa(casca: MaterialDaPeca, frio: boolean): MadeiraDaTora {
  const betula = casca.casca === 'betula'
  const tons = (betula ? DEGRAUS_DA_BETULA : DEGRAUS).map((k) => vezes(casca.rgb, k))
  return {
    escada: frio ? tons.map((t): Rgb => [t[0] * 0.9, t[1] * 0.96, Math.min(245, t[2] * 1.14)]) : tons,
    cerne: betula ? CERNE_DA_BETULA : casca.rgb[0] >= VERMELHO_DA_CASCA_DO_PINHO ? CERNE_DO_PINHO : CERNE_DO_CARVALHO,
    betula,
  }
}

// ---------- a casca ----------

/** Px entre as rachas de través, e quanto o fio de luz se afasta do sulco. */
const CHAPA = 21
/** Px entre as cicatrizes de galho da bétula. */
const VAO_DA_CICATRIZ = 40
const DO_SULCO_AO_FIO = 1.5
/** Menos grosso que isto (px), o pau tem quatro faces e não racha de través. */
const FINO = 9

/** O sulco numa linha a `longe` px: soma a escuridão e o fio de luz da beira que olha para ela. */
function sulco(longe: number, meia: number, forca: number, claro: number, soma: { fundo: number; fio: number }): void {
  if (forca <= 0) return
  soma.fundo = Math.max(soma.fundo, forca * (1 - Math.abs(longe) / meia))
  soma.fio = Math.max(soma.fio, forca * (1 - Math.abs(longe + (claro > 0 ? -DO_SULCO_AO_FIO : DO_SULCO_AO_FIO)) / 0.9))
}

/** Quanto a face mais clara se afasta do alto do pau (radianos): fica no meio do caminho entre a luz e quem vê. `daLuz` = quanto o lado 1 olha para a luz. */
const claroEm = (daLuz: number): number => Math.atan2(daLuz, 0.72)

/** Pinta em `s` a casca no lado `l` (-1 a 1) de um pau de `raio` px, a `a` px do pé. `claro` vem de `claroEm`. */
function pintarCasca(s: Float32Array, m: MadeiraDaTora, l: number, a: number, raio: number, claro: number, semente: number): void {
  const faces = raio < FINO ? 4 : 6
  const fi = Math.asin(l) + 0.24 * ruido(a * 0.026, semente) + 0.12 * ruido(a * 0.11, semente + 9)
  const onde = (fi / Math.PI + 0.5) * faces
  const k = Math.min(faces - 1, Math.max(0, Math.floor(onde)))
  let tom = 3.9 - 1.95 * Math.abs(((k + 0.5) / faces - 0.5) * Math.PI - claro) + 0.8 * ruido(a * 0.03 + k * 17, k * 3.3 + semente)
  const px = (Math.PI / faces) * raio * Math.cos(fi)
  const soma = { fundo: 0, fio: 0 }
  if (m.betula) {
    // A bétula não tem sulco: tem riscos de través em volta do tronco, cada um do seu comprimento, e as cicatrizes escuras
    // dos galhos que caíram. Só com riscos iguais, lia como bambu.
    const c = Math.floor(a / 7)
    const perto = Math.abs(a - (c + 0.2 + 0.6 * hash(c, k, 311)) * 7)
    const meio = 0.08 + 0.44 * hash(c, k, 313)
    if (hash(c, k, 312) < 0.5) soma.fundo = (1 - perto / 1.1) * passoSuave(meio + 0.12, meio - 0.08, Math.abs(onde - k - 0.5))
    const v = Math.floor(a / VAO_DA_CICATRIZ)
    const daCicatriz = Math.hypot(a - (v + 0.2 + 0.6 * hash(v, 1, 314)) * VAO_DA_CICATRIZ, 1.6 * px * (onde - 1 - (faces - 2) * hash(v, 2, 314))) + 3 * ruido(a * 0.5, onde * 3)
    soma.fundo = Math.max(soma.fundo, Math.min(1, 1.4 - daCicatriz / 3))
  } else {
    const divisa = Math.round(onde)
    if (divisa > 0 && divisa < faces) sulco((onde - divisa) * px, 0.8 + 0.03 * raio, passoSuave(-0.34, -0.08, ruido(a * 0.045 + divisa * 41, divisa * 5.7 + semente)), claro, soma)
    // No meio da face o sulco é mais curto, e só cabe no pau grosso.
    if (faces === 6) {
      sulco((onde - k - 0.5) * px, 0.85, 0.85 * passoSuave(-0.04, 0.12, ruido(a * 0.05 + k * 23, k * 7.1 + semente)), claro, soma)
      // As chapas da casca: cada uma um nada mais clara ou mais escura que a vizinha. A racha entre elas sai de um sulco e
      // morre antes do outro: de lado a lado, lia como emenda de tábua.
      const c = Math.floor((a + k * 7.3) / CHAPA)
      const lado = hash(c, k, 304) < 0.5 ? 1 : -1
      const racha = a + k * 7.3 - (c + 0.3 + 0.4 * hash(c, k, 301)) * CHAPA + (onde - k - 0.5) * lado * 6 + 5 * ruido(onde * 2.6, c * 3.1 + k)
      const antes = hash(c - 1, k, 303)
      tom += 0.75 * (antes + (hash(c, k, 303) - antes) * passoSuave(-1.6, 1.6, racha) - 0.5)
      if (hash(c, k, 302) < 0.5) soma.fundo = Math.max(soma.fundo, 0.8 * (1 - Math.abs(racha) / 0.8) * passoSuave(0.3, -0.25, (onde - k - 0.5) * lado) * passoSuave(2.4, 4.6, px))
    }
  }
  tom = Math.min(4, Math.max(0, tom))
  tom += 0.5 * Math.max(0, soma.fio) * (4 - tom)
  tom -= 0.82 * Math.max(0, soma.fundo) * tom
  const de = Math.min(3, Math.floor(tom))
  const cor = misturar(m.escada[de], m.escada[de + 1], tom - de)
  s[0] = cor[0]
  s[1] = cor[1]
  s[2] = cor[2]
}

// ---------- o pau torto: o toco de galho e a raiz ----------

interface Pau {
  readonly forma: Forma
  /** Quanto o ponto está para dentro: 1 no miolo, 0 na casca, negativo fora. */
  readonly dentro: (x: number, y: number) => number
  readonly textura: Textura
}

/** Os números de cada trecho do pau na tabela: o pé (x, y), o rumo (x, y), o comprimento, o raio no pé, quanto afina por px, de onde vem o veio e a luz (`claroEm`). */
const DO_TRECHO = 9

/** Um pau que passa pelos `pontos`, da grossura `raios` em cada um. `andou` = de onde vem o veio. */
function pau(pontos: readonly Ponto[], raios: readonly number[], m: MadeiraDaTora, luz: Ponto, andou: number): Pau {
  const T = new Float64Array((pontos.length - 1) * DO_TRECHO)
  let veio = andou
  for (let o = 0, i = 0; o < T.length; o += DO_TRECHO, i += 1) {
    const [ax, ay] = pontos[i]
    const [bx, by] = pontos[i + 1]
    const comprimento = Math.hypot(bx - ax, by - ay)
    const ex = (bx - ax) / comprimento
    const ey = (by - ay) / comprimento
    T.set([ax, ay, ex, ey, comprimento, raios[i], (raios[i + 1] - raios[i]) / comprimento, veio, claroEm(luz[1] * ex - luz[0] * ey)], o)
    veio += comprimento
  }
  /** O trecho mais perto do último ponto perguntado, e quanto se andou nele. */
  let trecho = 0
  let andado = 0
  const distancia = (x: number, y: number): number => {
    let longe = Infinity
    for (let o = 0; o < T.length; o += DO_TRECHO) {
      const px = x - T[o]
      const py = y - T[o + 1]
      const u = Math.min(T[o + 4], Math.max(0, px * T[o + 2] + py * T[o + 3]))
      const dx = px - T[o + 2] * u
      const dy = py - T[o + 3] * u
      const d = Math.sqrt(dx * dx + dy * dy) - T[o + 5] - T[o + 6] * u
      if (d >= longe) continue
      longe = d
      trecho = o
      andado = u
    }
    return longe
  }
  const b: Caixa = [
    Math.min(...pontos.map((p, i) => p[0] - raios[i])),
    Math.min(...pontos.map((p, i) => p[1] - raios[i])),
    Math.max(...pontos.map((p, i) => p[0] + raios[i])),
    Math.max(...pontos.map((p, i) => p[1] + raios[i])),
  ]
  const foraDaCaixa = (x: number, y: number): number => Math.max(b[0] - x, x - b[2], b[1] - y, y - b[3])
  return {
    forma: {
      b,
      d: (x, y) => {
        // Longe da caixa a conta não precisa ser exata.
        const longe = foraDaCaixa(x, y)
        return longe > 5 ? longe : distancia(x, y)
      },
    },
    dentro: (x, y) => {
      if (foraDaCaixa(x, y) > 1) return -Infinity
      const d = distancia(x, y)
      return -d / (T[trecho + 5] + T[trecho + 6] * andado)
    },
    textura: (_u, _v, x, y, p, s) => {
      distancia(x, y)
      const o = trecho
      const raio = T[o + 5] + T[o + 6] * andado
      const l = Math.min(0.98, Math.max(-0.98, ((y - T[o + 1]) * T[o + 2] - (x - T[o]) * T[o + 3]) / raio))
      pintarCasca(s, m, l, T[o + 7] + andado, raio, T[o + 8], p.semente)
    },
  }
}

/** Px entre os nós da tabela de distância das raízes. */
const MALHA = 0.75

/** As `formas` juntas numa tabela de distâncias: as raízes somam cem trechos, e a sombra pergunta por elas várias vezes por ponto. */
function juntas(formas: readonly Forma[]): Forma {
  const b: Caixa = [Math.min(...formas.map((f) => f.b[0])) - 1, Math.min(...formas.map((f) => f.b[1])) - 1, Math.max(...formas.map((f) => f.b[2])) + 1, Math.max(...formas.map((f) => f.b[3])) + 1]
  const W = Math.ceil((b[2] - b[0]) / MALHA) + 1
  const H = Math.ceil((b[3] - b[1]) / MALHA) + 1
  const T = new Float32Array(W * H).fill(Infinity)
  for (let j = 0, o = 0; j < H; j += 1) for (let i = 0; i < W; i += 1, o += 1) for (const f of formas) T[o] = Math.min(T[o], f.d(b[0] + i * MALHA, b[1] + j * MALHA))
  return {
    b,
    d: (x, y) => {
      const fx = Math.min(W - 1.001, Math.max(0, (x - b[0]) / MALHA))
      const fy = Math.min(H - 1.001, Math.max(0, (y - b[1]) / MALHA))
      const i = Math.floor(fx)
      const j = Math.floor(fy)
      const o = j * W + i
      const emCima = T[o] + (T[o + 1] - T[o]) * (fx - i)
      const embaixo = T[o + W] + (T[o + W + 1] - T[o + W]) * (fx - i)
      return emCima + (embaixo - emCima) * (fy - j)
    },
  }
}

/** O corte serrado, de lado: a elipse estreita com os anéis, e a racha que vem do miolo. `rumo` = para onde ele olha. */
function porCorte(c: ContextoDoMovel, cena: Cena, m: MadeiraDaTora, luz: Ponto, x0: number, y0: number, meia: number, largo: number, rumo: number, semente: number): void {
  const co = Math.cos(rumo)
  const si = Math.sin(rumo)
  const cor = vezes(m.cerne, 0.96 + 0.13 * (co * luz[0] + si * luz[1]))
  const anel = vezes(cor, 0.7)
  const aneis = Math.max(2.4, meia / 3.6)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const u = ((x - x0) * co + (y - y0) * si) / largo - 0.12
    const v = (-(x - x0) * si + (y - y0) * co) / meia + 0.1
    const q = Math.hypot(u, v) + ruido(x * 0.3 + semente, y * 0.3) * 0.07
    const escuro = Math.max(0.8 * passoSuave(0.15, 0.85, Math.sin(q * aneis * Math.PI * 2)), passoSuave(0.2, 0.08, q))
    // A racha vai do miolo à beira e abre no caminho.
    const racha = passoSuave(1, 0.4, Math.abs((u * largo) / 0.9 - v * 0.9 + 1.2 * ruido(v * 3, semente)) / (0.35 + 0.9 * v)) * passoSuave(-0.02, 0.08, v)
    const tinta = misturar(misturar(cor, anel, escuro), vezes(m.cerne, 0.36), racha)
    s[0] = tinta[0]
    s[1] = tinta[1]
    s[2] = tinta[2]
  }
  cena.partes.push(c.peca(elipseGirada(x0, y0, largo, meia, rumo), { classe: 'liso', rgb: cor }, { textura, bisel: 0.9, contorno: 0.2, semente }))
}

// ---------- a tora ----------

/** Um toco de galho: onde sai (fração do comprimento), o lado (-1 em cima, 1 embaixo), a inclinação (graus) e a grossura (px). */
export type TocoDeGalho = readonly [onde: number, lado: -1 | 1, inclina: number, grosso: number]

export interface JeitoDaTora {
  readonly tocos: readonly TocoDeGalho[]
  readonly fim: 'lasca' | 'raiz'
  /** A casca fria de inverno. */
  readonly frio?: boolean
}

/** A tora pronta, para quem põe musgo ou neve em cima: onde a casca começa e acaba, a linha do meio e o raio em cada `x`, e os tocos de galho. */
export interface Tora {
  readonly x0: number
  readonly x1: number
  readonly luz: Ponto
  readonly meio: (x: number) => number
  readonly raio: (x: number) => number
  /** De onde sai cada toco, para onde vai (radianos), o comprimento e a grossura (px). */
  readonly galhos: readonly { readonly x: number; readonly y: number; readonly rumo: number; readonly ate: number; readonly grosso: number }[]
}

/** Px que a lasca e a raiz ocupam na ponta. */
const LASCA = 22
const RAIZ = 42
/** Px de tora, antes da ponta, em que a raiz já aparece como vinco na casca. */
const PE_DA_RAIZ = 24

export function porTora(c: ContextoDoMovel, cena: Cena, j: JeitoDaTora): Tora {
  const { hw, hh, g, peca: P } = c
  const m = madeiraDa(c.m.lenha, j.frio === true)
  const luz = desgirado(LUZ[0], LUZ[1], c.giro)
  const liso: MaterialDaPeca = { classe: 'liso', rgb: m.escada[2] }
  const r = hh * GROSSURA
  const x0 = -hw + 0.6
  const x1 = hw - (j.fim === 'raiz' ? RAIZ : LASCA)
  const tocos = j.tocos.map(([onde, lado, inclina, grosso]) => ({ x: x0 + (x1 - x0) * onde, lado, inclina: (inclina * Math.PI) / 180, grosso }))
  const meio = (x: number): number => 1.5 * Math.sin((x - x0) * 0.019 + 0.8) + 1.4 * ruido((x - x0) * 0.03, 3.7)
  const raio = (x: number): number => {
    let k = 1 - 0.07 * limitar01((x - x0) / (x1 - x0)) + 0.1 * ruido((x - x0) * 0.022, 8.1)
    for (const t of tocos) k += 0.09 * Math.exp(-(((x - t.x) / (t.grosso * 1.7)) ** 2))
    // A raiz engrossa o pé da árvore.
    if (j.fim === 'raiz') k += 0.16 * passoSuave(x1 - 30, x1 + 2, x)
    return r * k + 0.9 * ruido((x - x0) * 0.3, 21)
  }

  // A beira de cima e a de baixo ficam em tabela, dois nós por px: a pintura e a sombra perguntam por elas várias vezes por ponto.
  const n = Math.ceil(x1 - x0) * 2 + 8
  const cima = Float32Array.from({ length: n }, (_v, i) => meio(x0 + i / 2) - raio(x0 + i / 2))
  const baixo = Float32Array.from({ length: n }, (_v, i) => meio(x0 + i / 2) + raio(x0 + i / 2))
  const no = (x: number): number => Math.max(0, Math.min(n - 1, Math.round((x - x0) * 2)))
  const bojo = r * 0.4
  const xs = x0 + bojo
  const ponta = elipse(xs, meio(xs), bojo, raio(xs))
  /** Onde a casca acaba do lado partido: em dentes. */
  const rasgo = (y: number): number => x1 - 4 + 10 * ruido(y * 0.17, 5.3) + 4 * ruido(y * 0.55, 8.7)
  const raizes = j.fim === 'raiz' ? raizesDe(c, m, luz, x1, meio(x1), raio(x1)) : []
  const soTora: Forma = {
    b: [x0, -r * 1.3, x1 + 4, r * 1.3],
    d: (x, y) => {
      if (x < xs) return ponta.d(x, y)
      const i = no(x)
      const daBeira = Math.max(cima[i] - y, y - baixo[i])
      return x < x1 - 14 ? daBeira : Math.max(daBeira, x - (j.fim === 'raiz' ? x1 : rasgo(y)))
    },
  }
  const leque = raizes.length > 0 ? juntas(raizes.map((raiz) => raiz.forma)) : undefined
  const corpo: Forma =
    leque === undefined
      ? soTora
      : { b: [x0, Math.min(soTora.b[1], leque.b[1]), leque.b[2], Math.max(soTora.b[3], leque.b[3])], d: (x, y) => (x < x1 - PE_DA_RAIZ ? soTora.d(x, y) : Math.min(soTora.d(x, y), leque.d(x, y))) }
  /** A raiz que manda no ponto: nasce como um vinco no pé da tora e na ponta toma a largura toda. */
  const raizEm = (x: number, y: number): Pau | undefined => {
    let dona: Pau | undefined
    let mais = x > x1 ? -Infinity : (x1 - x) / PE_DA_RAIZ
    for (const raiz of raizes) {
      const dentro = raiz.dentro(x, y)
      if (dentro <= mais) continue
      mais = dentro
      dona = raiz
    }
    return dona
  }

  // Os tocos de galho saem por debaixo da tora, com o corte na ponta.
  const galhos = tocos.map((t) => {
    const rumo = t.lado * t.inclina
    const y = meio(t.x)
    // Com o corte e tudo, o toco acaba dentro da pegada.
    return { x: t.x, y, rumo, grosso: t.grosso, ate: (hh - 1.8 - t.lado * y - t.grosso * 0.84 * Math.cos(rumo)) / Math.abs(Math.sin(rumo)) - t.grosso * 0.9 }
  })
  galhos.forEach(({ x, y, rumo, ate, grosso }, i) => {
    const co = Math.cos(rumo)
    const si = Math.sin(rumo)
    const galho = pau([[x, y], [x + co * ate * 0.6, y + si * ate * 0.6], [x + co * ate, y + si * ate]], [grosso * 1.35, grosso * 1.05, grosso], m, luz, 40 * i)
    cena.sombras.push({ forma: galho.forma, z: g * ALTURA * 0.6 }, contato(galho.forma, 0.24))
    cena.partes.push(P(galho.forma, liso, { textura: galho.textura, bisel: 1.6, contorno: 0.18, semente: 30 + i }))
    porCorte(c, cena, m, luz, x + co * (ate + grosso * 0.55), y + si * (ate + grosso * 0.55), grosso * 0.84, grosso * 0.42, rumo, 40 + i)
  })
  if (j.fim === 'raiz') porTorrao(c, cena, x1, meio(x1), raio(x1))
  else porLasca(c, cena, m, luz, x1, meio(x1), raio(x1))

  cena.sombras.push({ forma: soTora, z: g * ALTURA }, contato(soTora, 0.34))
  if (leque !== undefined) cena.sombras.push({ forma: leque, z: g * ALTURA * 0.6 }, contato(leque, 0.3))
  const claro = claroEm(luz[1])
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    const raiz = x < x1 - PE_DA_RAIZ ? undefined : raizEm(x, y)
    if (raiz !== undefined) {
      raiz.textura(u, v, x, y, p, s, escala)
      return
    }
    const i = no(x)
    const l = Math.min(0.985, Math.max(-0.985, (2 * y - cima[i] - baixo[i]) / (baixo[i] - cima[i])))
    pintarCasca(s, m, l, x - x0, r, claro, p.semente)
  }
  cena.partes.push(P(corpo, liso, { textura, bisel: 2.2, contorno: 0.1, semente: 5, projeta: { dist: 3, forca: 0.4, suave: 1.6 } }))
  porCorte(c, cena, m, luz, xs, meio(xs), raio(xs) * 0.86, bojo * 0.84, Math.PI, 6)
  return { x0: xs, x1, luz, meio, raio, galhos }
}

/**
 * As lascas da ponta partida: onde fica o bico de cada uma na largura (-1 a 1), até onde vai e onde começa o vão da seguinte
 * (px da ponta). O rasgo corre de través, com a língua mais comprida de um lado e os vãos rasos: em bicos iguais e fundos, lia
 * como fila de estacas.
 */
const LASCAS: readonly (readonly [bico: number, ate: number, vao: number])[] = [[-0.78, 17, 13], [-0.44, 22, 12], [-0.22, 15, 9], [0.1, 14, 5], [0.32, 8, 5], [0.62, 11, 1], [0.85, 4, 0]]
/** Metade da largura da ponta cega do bico (px). */
const PONTA_CEGA = 0.9

/** A ponta partida: as lascas compridas de madeira clara que saem de dentro da casca, cada uma com o lado da luz e o da sombra. */
function porLasca(c: ContextoDoMovel, cena: Cena, m: MadeiraDaTora, luz: Ponto, x1: number, y0: number, r: number): void {
  const vaos = LASCAS.map(([bico], i) => (i + 1 < LASCAS.length ? (bico + LASCAS[i + 1][0]) / 2 : 0.92))
  const pontos: Ponto[] = [[x1 - 14, y0 - r * 0.92], [x1 - 1, y0 - r * 0.92]]
  LASCAS.forEach(([bico, ate, vao], i) => pontos.push([x1 + ate, y0 + r * bico - PONTA_CEGA], [x1 + ate - 1.5, y0 + r * bico + PONTA_CEGA], [x1 + vao, y0 + r * vaos[i]]))
  pontos.push([x1 - 14, y0 + r * 0.92])
  const forma = poligono(pontos)
  const tons = [0.44, 0.7, 0.97, 1.16].map((k) => vezes(m.cerne, k))
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const l = (y - y0) / r
    const i = Math.max(0, vaos.findIndex((v) => l < v))
    // O bico entorta com a fibra: a quina entre os dois lados não sai de régua.
    const lado = l - LASCAS[i][0] + 0.12 * ruido(x * 0.18, i * 9)
    const fibra = passoSuave(0.06, 0.22, ruido(y * 0.75, x * 0.035 + 7))
    const tom = Math.min(2.99, Math.max(0, 1.9 + (lado * luz[1] > 0 ? 0.8 : -0.5) + 0.7 * l * luz[1] - 1.1 * fibra - 1.2 * passoSuave(4, -5, x - x1)))
    const cor = misturar(tons[Math.floor(tom)], tons[Math.floor(tom) + 1], tom % 1)
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
  }
  cena.sombras.push({ forma, z: c.g * ALTURA * 0.5 }, contato(forma, 0.24))
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: m.cerne }, { textura, bisel: 1, contorno: 0.18, semente: 12 }))
}

/** As raízes: em que altura do pé nascem (-1 a 1), o rumo (graus), o comprimento (fração do que cabe), a grossura (fração do raio) e a curva. */
const RAIZES: readonly (readonly [nasce: number, rumo: number, comprimento: number, grossura: number, curva: number])[] = [
  [-0.8, -40, 0.94, 0.31, 0.9],
  [0.82, 42, 0.88, 0.32, -0.8],
  [-0.4, -14, 1, 0.34, -0.6],
  [0.42, 22, 1, 0.35, 0.5],
  [0.02, 6, 0.8, 0.33, -0.7],
]

/** As raízes partidas do pé arrancado: correm um pouco na casca, abrem em leque, e cada uma larga uma raizinha para o outro lado. */
function raizesDe(c: ContextoDoMovel, m: MadeiraDaTora, luz: Ponto, x1: number, y0: number, r: number): readonly Pau[] {
  const uma = (de: Ponto, reto: number, rumo: number, solta: number, grosso: number, curva: number, semente: number): readonly [Pau, readonly Ponto[]] => {
    const PASSOS = 10
    const total = reto + solta
    const pontos: Ponto[] = [de]
    // Dentro da tora ela começa fina: é um vinco, não um degrau na casca.
    const engrossa = (andou: number): number => (reto > 0 ? 0.35 + 0.65 * passoSuave(0, reto * 0.8, andou) : 1)
    const raios = [grosso * engrossa(0)]
    for (let k = 1; k <= PASSOS; k += 1) {
      const andou = (k / PASSOS) * total
      const raio = (1.1 + (grosso - 1.1) * Math.pow(1 - andou / total, 0.7)) * engrossa(andou)
      const vira = rumo * passoSuave(reto * 0.5 - 1, reto * 1.3, andou) + curva * passoSuave(reto, total, andou) + ruido(andou * 0.09, semente * 1.7) * passoSuave(reto * 0.6 - 1, reto * 1.4, andou)
      const [x, y] = pontos[k - 1]
      // Sem lugar para o lado, a raiz corre pela beira da pegada.
      const beira = c.hh - raio - 1.8
      pontos.push([x + (Math.cos(vira) * total) / PASSOS, Math.max(-beira, Math.min(beira, y + (Math.sin(vira) * total) / PASSOS))])
      raios.push(raio)
    }
    return [pau(pontos, raios, m, luz, 31 * semente), pontos]
  }
  return RAIZES.flatMap(([nasce, graus, comprimento, grossura, curva], i) => {
    const rumo = (graus * Math.PI) / 180
    const solta = (RAIZ - 5) * comprimento
    const [raiz, pontos] = uma([x1 - PE_DA_RAIZ, y0 + nasce * r * 0.8], PE_DA_RAIZ, rumo, solta, r * grossura, curva, i)
    const [raizinha] = uma(pontos[6], 0, rumo - Math.sign(curva) * 0.9, solta * 0.46, r * grossura * 0.5, curva * 0.8, 7 + i)
    return [raiz, raizinha]
  })
}

/** O torrão de terra que veio com as raízes, visto de quina, com as pedrinhas. */
function porTorrao(c: ContextoDoMovel, cena: Cena, x1: number, y0: number, r: number): void {
  const xt = x1 + 5
  const beira = (x: number, y: number): number => Math.hypot((x - xt) / 14, (y - y0) / (r * 1.22)) + 0.4 * ruido(x * 0.16, y * 0.16)
  const torrao: Forma = { b: [xt - 17, 0.6 - c.hh, xt + 17, c.hh - 0.6], d: (x, y) => Math.max((beira(x, y) - 1) * 12, Math.abs(y) - c.hh + 1.4) }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const grao = ruido(x * 0.24, y * 0.24) + 0.6 * ruido(x * 0.6 + 9, y * 0.6)
    const cor = misturar(misturar(TERRA[1], TERRA[2], passoSuave(0.05, 0.2, grao)), TERRA[0], passoSuave(-0.05, -0.22, grao))
    s[0] = cor[0]
    s[1] = cor[1]
    s[2] = cor[2]
  }
  cena.sombras.push(contato(torrao, 0.24))
  cena.partes.push(c.peca(torrao, { classe: 'liso', rgb: TERRA[1] }, { textura, bisel: 1.8, contorno: 0.16, semente: 80 }))
  // As pedrinhas presas na terra e os torrõezinhos que caíram na frente.
  for (let i = 0; i < 12; i += 1) {
    const caiu = i >= 6
    const x = xt + (caiu ? 15 + 18 * hash(i, 1, 341) : 1 + 12 * hash(i, 1, 341))
    const y = (caiu ? c.hh - 3 : r) * 2 * (hash(i, 2, 341) - 0.5)
    const grao = elipse(x, y, 1.6 + hash(i, 3, 341), 1.3 + 0.8 * hash(i, 4, 341))
    if (caiu) cena.sombras.push(contato(grao, 0.2))
    cena.partes.push(c.peca(grao, { classe: 'liso', rgb: caiu ? TERRA[1] : PEDRINHA }, { bisel: 1.1, contorno: 0.16, semente: 81 + i }))
  }
}

export const DOIS_TOCOS: readonly TocoDeGalho[] = [[0.3, -1, 46, 5.2], [0.68, 1, 52, 4.5]]

/** A de 4,5 casas: dois tocos de galho, uma ponta serrada e a outra em lasca. */
export const montarTroncoComprido: MontarMovel = (c, cena) => {
  porTora(c, cena, { tocos: DOIS_TOCOS, fim: 'lasca' })
}
