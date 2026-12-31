/** OS TRÊS FORMATOS EM QUE A ÁGUA MANDA: a fortaleza na ilha do lago, a península com baía e os bairros entre canais. Puro. */
import { comprimento, entre, mistura, type Ponto } from '../contas'
import { curva } from '../mar/curvas'
import { amaciar, areaDaVolta, malhaDaBeira, manchaDoRio, voltasDaMalha } from './contorno'
import { angulosEmVolta, bocaPedida, disco, linhaDe, oval, rioNaLinha, rumoDoRio, voltaDe, type Conversa } from './conversa'
import { beiraDaMargem, type AguaDoPlano, type AvenidaDoPlano, type DesenhoDoFormato, type NucleoDoPlano } from './plano'
import { aoLongoDoRio, emGrade, emRoda, ondaDaVolta, type Tracado } from './tracados'

const VOLTA = Math.PI * 2
/** Além da moldura: o rio e o mar passam dela, senão a beira do mapa ganharia praia. */
const ALEM = 60

/** A fortaleza na ilha do meio do lago, com bairros redondos nas pontas e a cidade nas duas margens. */
export function fortaleza(c: Conversa): DesenhoDoFormato {
  const { x, y, q, R, jeito, escala } = c
  const rumo = rumoDoRio(c)
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u: number, v: number): Ponto => [x + u * co - v * si, y + u * si + v * co]
  const [a, b] = [R * 0.56, R * 0.25]
  const braco = 21 * escala * (0.7 + 0.6 * jeito.largRio)
  const entorta = (u: number): number => c.serpente * R * 0.1 * Math.sin(u / (R * 0.5) + q(22) * VOLTA)
  const longe = c.L + c.A
  const meiaEm = (u: number): number => mistura(b * 0.42 + braco, b + braco, Math.exp(-((u / (a * 1.35)) ** 4)))
  const eixo = linhaDe(120, (t) => mistura(-longe, longe, t)).map((u) => em(u, entorta(u)))
  const lago: AguaDoPlano = { tipo: 'lago', eixo, meia: b + braco, p: manchaDoRio(eixo, (s) => meiaEm(s - longe) * (1 + 0.05 * Math.sin(s / 31))), beira: beiraDaMargem(jeito.margem) }
  const pontas = [-1, 1].map((l) => ({ l, r: b * 0.66, c: em(l * (a + b * 0.42), entorta(l * a)) }))
  const nucleoDaIlha = oval(em(0, entorta(0)), a * 0.94, b * 0.8, rumo, ondaDaVolta(q, 0.6))
  const discosDasPontas = pontas.map((p, k) => disco(p.c[0], p.c[1], p.r, ondaDaVolta((v) => q(v + 20 + k), 0.3)))
  const daIlha = (px: number, py: number): number => Math.max(nucleoDaIlha(px, py), ...discosDasPontas.map((f) => f(px, py)))
  const m = malhaDaBeira([x - R * 1.3, y - R * 1.3, x + R * 1.3, y + R * 1.3], 4, (px, py) => daIlha(px, py) + 9)
  const [contorno] = voltasDaMalha(m).sort((u, v) => areaDaVolta(v) - areaDaVolta(u))
  const ilha: AguaDoPlano = { tipo: 'ilha', faz: 'terra', p: amaciar(contorno, 5), beira: 'cais' }
  const daCidade = oval([x, y], R * 1.12, R * 1.02, rumo, ondaDaVolta((k) => q(k + 9)))
  const naMargem = (lado: number) => (px: number, py: number): number => {
    const v = (py - y) * co - (px - x) * si
    return Math.min(daCidade(px, py), v * lado - (b * 0.42 + braco) * 0.55, -daIlha(px, py) - 12)
  }
  const pontes = entre(jeito.pontes ?? 2, 1, 4)
  const lugares = Array.from({ length: pontes }, (_, k) => (pontes === 1 ? 0 : mistura(-1, 1, k / (pontes - 1))) * a * 0.6 + q(180 + k) * 12)
  const daMargem = (lado: number): Tracado => {
    const [px, py] = em(0, lado * (b + braco))
    return aoLongoDoRio({ quadra: c.quadra, x: px, y: py, rumo, eixo: () => 0, meiaU: R * 1.12, meiaV: R * 0.8, q: (k) => q(k + lado * 7 + 30), pontes: 3, sai: (k) => k !== 1, longe })
  }
  return {
    aguas: [lago, ilha],
    nucleos: [
      { f: nucleoDaIlha, traca: emGrade({ quadra: c.quadra, x, y, alcance: a * 1.1, q, giro: rumo, torto: 0.25 }), praca: em(q(181) * a * 0.3, entorta(0)), velho: true },
      ...pontas.map((p, k): NucleoDoPlano => ({
        f: (px, py) => Math.min(discosDasPontas[k](px, py), -nucleoDaIlha(px, py) - 4),
        traca: emRoda({ quadra: c.quadra, x: p.c[0], y: p.c[1], de: 10, ate: p.r - 6, q: (v) => q(v + 60 * k), angulos: angulosEmVolta(5, q, 190 + k * 9, [rumo + (p.l > 0 ? Math.PI : 0)]), passo: 26 }),
        praca: p.c, pracaMenor: true, semMuro: true, pieres: { c: p.c, r: p.r, rumo: rumo + (p.l > 0 ? 0 : Math.PI) },
      })),
      ...[-1, 1].map((lado): NucleoDoPlano => ({ f: naMargem(lado), traca: daMargem(lado), praca: em(q(182 + lado) * R * 0.4, lado * (b + braco + R * 0.24)), margem: true })),
    ],
    muros: [{ f: nucleoDaIlha }, { f: naMargem(-1) }, { f: naMargem(1) }],
    avenidas: [
      ...lugares.map((u): AvenidaDoPlano => ({ p: [em(u, -(b + braco * 2 + 62)), em(u + q(184) * 6, 0), em(u, b + braco * 2 + 62)], ponte: 'torres', largura: 5 })),
      ...pontas.map((p): AvenidaDoPlano => ({ p: [em(p.l * a * 0.4, entorta(0)), p.c], largura: 4 })),
    ],
  }
}

/** Mar por três lados e uma baía que entra no flanco. */
export function peninsula(c: Conversa): DesenhoDoFormato {
  const { x, y, q, h, R, jeito } = c
  const rumo = bocaPedida(c) ?? Math.floor(h(20) * 4) * (Math.PI / 2) + q(21) * 0.5
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u: number, v: number): Ponto => [x + u * co - v * si, y + u * si + v * co]
  const onda = ondaDaVolta(q, 1.1)
  const corpo = oval(em(-R * 0.08, 0), R * 1.06, R * 0.8, rumo, onda, 2.3)
  const flanco = h(200) < 0.5 ? 1 : -1
  const baia = oval(em(-R * 0.3, flanco * R * 0.86), R * 0.42, R * 0.4 * (0.7 + 0.6 * c.serpente), rumo + flanco * 0.35, ondaDaVolta((k) => q(k + 5), 1.2), 2)
  const terraFirme = (px: number, py: number): number => {
    const u = (px - x) * co + (py - y) * si
    const v = (py - y) * co - (px - x) * si
    return -u - R * 0.92 - Math.abs(v) * 0.1 + Math.sin(v / 38 + q(201) * VOLTA) * 9 + Math.sin(v / 15) * 3
  }
  /** Junta dois pedaços de terra com um canto macio, como a areia faz. */
  const juntar = (a: number, b: number, k: number): number => {
    const t = entre(0.5 + (a - b) / (2 * k), 0, 1)
    return mistura(b, a, t) + k * t * (1 - t)
  }
  const terra = (px: number, py: number): number => Math.min(juntar(corpo(px, py) + 6, terraFirme(px, py), R * 0.3), -baia(px, py))
  const m = malhaDaBeira([-ALEM, -ALEM, c.L + ALEM, c.A + ALEM], 5, terra)
  const aguas = voltasDaMalha(m).filter((v) => areaDaVolta(v) > 900).map((v): AguaDoPlano => ({ tipo: 'terra', faz: 'terra', p: amaciar(v, 3), beira: beiraDaMargem(jeito.margem) }))
  const ilhota = em(R * 1.05, -flanco * R * 0.75)
  if (h(202) < 0.7) aguas.push({ tipo: 'ilhota', faz: 'terra', p: voltaDe(14, (a) => [ilhota[0] + Math.cos(a) * R * 0.13 * onda(a * 2), ilhota[1] + Math.sin(a) * R * 0.1 * onda(a + 1)]), beira: 'falesia' })
  const cidade = (px: number, py: number): number => Math.min(corpo(px, py) + 14, terra(px, py))
  for (let k = 0; k < entre(jeito.rios ?? 0, 0, 2); k += 1) {
    // Um sai no mar, do lado aberto; o outro, na baía.
    const [boca, de, ate] = k > 0 ? [-R * 0.3, flanco * R * 0.3, flanco * R * 0.9] : [R * 0.2, -flanco * R * 0.1, -flanco * R * 1.1]
    aguas.push(rioNaLinha(c, curva(linhaDe(12, (t) => em(mistura(-R * 1.7, boca, t ** 0.9), mistura(de, ate, t ** 2.2) + c.serpente * 18 * Math.sin(t * 9 + k))), 6), c.meia * 0.8, 50 + k))
  }
  // O centro velho na ponta, um bairro em grade no meio e outro torto no pescoço.
  const centro = em(R * 0.42, -flanco * R * 0.02)
  const velho = disco(centro[0], centro[1], R * 0.46, ondaDaVolta((k) => q(k + 3), 0.5))
  const divide = (px: number, py: number): number => (px - x) * co + (py - y) * si + R * 0.42 + Math.sin(((py - y) * co - (px - x) * si) / 40) * 8
  const doMeio = (px: number, py: number): number => Math.min(-velho(px, py), divide(px, py))
  const doPescoco = (px: number, py: number): number => Math.min(-velho(px, py) - 18, -divide(px, py))
  const angulos = angulosEmVolta(7, q, 210, [rumo + Math.PI])
  const [meio, pescoco] = [em(-R * 0.05, 0), em(-R * 0.75, 0)]
  return {
    base: 'agua', aguas,
    nucleos: [
      { f: (px, py) => Math.min(cidade(px, py), velho(px, py)), muro: cidade, divisa: velho, traca: emRoda({ quadra: c.quadra, x: centro[0], y: centro[1], de: c.castelo > 0 ? 14 : c.meio, ate: R * 0.46 - 2, q, angulos, passo: 31, onda: ondaDaVolta((k) => q(k + 3), 0.5) }), praca: centro, velho: true },
      { f: (px, py) => Math.min(cidade(px, py), doMeio(px, py)), muro: cidade, divisa: doMeio, recuo: 19, traca: emGrade({ quadra: c.quadra, x: meio[0], y: meio[1], alcance: R * 1.1, q: (k) => q(k + 90), giro: rumo + q(211) * 0.5 }), praca: null },
      { f: (px, py) => Math.min(cidade(px, py), doPescoco(px, py)), muro: cidade, divisa: doPescoco, traca: emGrade({ quadra: c.quadra, x: pescoco[0], y: pescoco[1], alcance: R * 0.9, q: (k) => q(k + 190), giro: rumo + 0.4, torto: 1, sai: (qual, k) => qual === 'u' && k % 4 === 0, longe: c.L + c.A }), praca: null },
    ],
    muros: [{ f: cidade }],
    avenidas: [{ p: [centro, em(-R * 0.2, 0), em(-R * 0.85, q(212) * 20), em(-(c.L + c.A), q(212) * 30)] }],
  }
}

/** Do meio, o lugar que mais avança no rumo `a`. */
const maisNoRumo = (lugares: readonly Ponto[], x: number, y: number, a: number): number => {
  const avanca = ([px, py]: Ponto): number => (px - x) * Math.cos(a) + (py - y) * Math.sin(a)
  return lugares.reduce((m, p, k) => (avanca(p) > avanca(lugares[m]) ? k : m), 0)
}

/** Cada bairro no seu pedaço de terra, com canais e braços de mar entre eles. */
export function separados(c: Conversa): DesenhoDoFormato {
  const { x, y, q, h, R, jeito, meia } = c
  const n = entre(jeito.pedacos, 3, 9)
  const giro = h(220) * VOLTA
  const lugares: Ponto[] = [[x + q(221) * R * 0.16, y + q(222) * R * 0.16], ...Array.from({ length: n - 1 }, (_, k): Ponto => {
    const a = giro + ((k + q(223 + k) * 0.36) / (n - 1)) * VOLTA
    const r = R * (0.68 + q(234 + k) * 0.18)
    return [x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 0.95]
  })]
  const peso = lugares.map((_, k) => (k > 0 ? q(245 + k) * R * 0.12 : R * 0.03))
  const onde = (v: number, a: number, b: number): number => c.serpente * R * (0.13 * Math.sin(v / (R * 0.36) + a) + 0.045 * Math.sin(v / (R * 0.13) + b))
  const [f1, f2, f3, f4] = [q(256) * VOLTA, q(259) * VOLTA, q(257) * VOLTA, q(260) * VOLTA]
  const costa = ondaDaVolta(q, 2)
  const naCidade = disco(x, y, R * 1.08, (a) => costa(a) * (1 + 0.035 * Math.sin(a * 7 + q(261) * VOLTA) + 0.02 * Math.sin(a * 13)))
  /** Até a beira de cada pedaço: a meia distância do vizinho mais perto. O pedaço mais perto e o segundo saem numa passada só, para o mesmo ponto não ser medido uma vez por pedaço. */
  const perto = new Float64Array(n)
  let [ultimoX, ultimoY, primeiro, segundo, qual, daCidade] = [NaN, NaN, 0, 0, 0, 0]
  const medir = (px: number, py: number): void => {
    if (px === ultimoX && py === ultimoY) return
    ultimoX = px
    ultimoY = py
    const [ux, uy] = [px + onde(py, f1, f2), py + onde(px, f3, f4)]
    primeiro = Infinity
    segundo = Infinity
    for (let i = 0; i < n; i += 1) {
      const d = comprimento(ux - lugares[i][0], uy - lugares[i][1]) - peso[i]
      perto[i] = d
      if (d < primeiro) {
        segundo = primeiro
        primeiro = d
        qual = i
      } else if (d < segundo) segundo = d
    }
    daCidade = naCidade(px, py) + 8
  }
  const pedaco = (k: number) => (px: number, py: number): number => {
    medir(px, py)
    // O canal alarga e aperta pelo caminho.
    return Math.min(((qual === k ? segundo : primeiro) - perto[k]) / 2 - meia * (0.95 + 0.4 * Math.sin((px + py) / 47 + k)), daCidade)
  }
  const pedacos = lugares.map((_, k) => pedaco(k))
  /** O mais de dentro de todos: dentro de um pedaço, os outros já estão do outro lado do canal. */
  const emAlgum = (px: number, py: number): number => {
    medir(px, py)
    const doMaisPerto = pedacos[qual](px, py)
    return doMaisPerto > 0 ? doMaisPerto : Math.max(...pedacos.map((f) => f(px, py)))
  }
  const murados = Math.max(1, jeito.muralhas)
  // Um lado continua terra adentro: é de lá que vêm as estradas.
  const daTerra = giro + q(258)
  const firme = (px: number, py: number): number => (px - x) * Math.cos(daTerra) + (py - y) * Math.sin(daTerra) - R * 1.06 - meia * 2 + Math.sin(((py - y) * Math.cos(daTerra) - (px - x) * Math.sin(daTerra)) / 40) * 10
  const m = malhaDaBeira([-ALEM, -ALEM, c.L + ALEM, c.A + ALEM], 4, (px, py) => Math.max(emAlgum(px, py), firme(px, py)))
  const aguas = voltasDaMalha(m).filter((v) => areaDaVolta(v) > 500).map((v): AguaDoPlano => ({ tipo: 'terra', faz: 'terra', p: amaciar(v, 4), beira: beiraDaMargem(jeito.margem) }))
  return {
    base: 'agua', aguas,
    nucleos: lugares.map((p, k): NucleoDoPlano => {
      const roda = k === 0 || h(260 + k) < 0.34
      const traca = roda
        ? emRoda({ quadra: c.quadra, x: p[0], y: p[1], de: 13, ate: R * 0.56, q: (v) => q(v + 37 * k), angulos: angulosEmVolta(6, q, 270 + 7 * k), passo: 31 })
        : emGrade({ quadra: c.quadra, x: p[0], y: p[1], alcance: R * 0.6, q: (v) => q(v + 37 * k), giro: h(280 + k) * 1.5, torto: h(290 + k) < 0.45 ? 1 : 0 })
      return { f: pedacos[k], traca, praca: roda ? p : null, ...(k > 0 ? { pracaMenor: true } : {}), semMuro: k >= murados }
    }),
    muros: pedacos.slice(0, murados).map((f) => ({ f })),
    // Do meio para cada bairro, e de cada um para o do lado.
    avenidas: [
      ...lugares.slice(1).map((p) => ({ p: [lugares[0], p] })),
      ...lugares.slice(1).flatMap((p, k) => (k % 2 === 0 || n < 6 ? [{ p: [p, lugares[1 + ((k + 1) % (n - 1))]] }] : [])),
      { p: [lugares[1 + maisNoRumo(lugares.slice(1), x, y, daTerra)], [x + Math.cos(daTerra) * (c.L + c.A), y + Math.sin(daTerra) * (c.L + c.A)]] },
    ],
  }
}
