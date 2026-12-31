/**
 * OS PLANOS DE CADA FORMATO: onde fica a água, onde ficam os pedaços da cidade e por onde passam os muros, tudo a partir de
 * um raio só. Puro: nenhum plano conhece casa nem estado. Cada pedaço (`nucleos`) diz quanto um ponto está dentro dele
 * (`f`, em quadrados, positivo dentro) e o traçado das ruas dele.
 */
import { comprimento, curva, distanciaAoTrecho, entre, mistura } from '../contas.js'
import { amaciar, dentroDaVolta, malhaDe, manchaDoRio, voltasDaMalha, areaDaVolta } from './contorno.js'
import { RAIO_DO_CASTELO } from './castelo.js'
import { RAIO_DO_PALACIO } from './capitalNoFormato.js'
import { COM_CASTELO } from './qualFormato.js'
import { aoLongoDoRio, emGrade, emRoda, espalhar, ondaDaVolta } from './tracados.js'

const VOLTA = Math.PI * 2
/** O raio em que as medidas de fábrica valem; na cidade maior, rio e ponte crescem menos que ela. */
const RAIO_DE_FABRICA = 170
/** Além da moldura: o rio e o mar passam dela, senão a beira do mapa ganharia praia. */
const ALEM = 60

const disco = (x, y, r, onda = () => 1) => (px, py) => {
  const [dx, dy] = [px - x, py - y]
  return r * onda(Math.atan2(dy, dx)) - comprimento(dx, dy)
}
/** Um oval de cantos cheios, na direção `rumo`: a distância conta pelo raio que passa no ponto. */
const oval = (x, y, a, b, rumo, onda = () => 1, p = 2.6) => (px, py) => {
  const [dx, dy] = [px - x, py - y]
  const [u, v] = [dx * Math.cos(rumo) + dy * Math.sin(rumo), dy * Math.cos(rumo) - dx * Math.sin(rumo)]
  const k = (Math.abs(u / a) ** p + Math.abs(v / b) ** p) ** (1 / p) / onda(Math.atan2(v, u))
  const rho = comprimento(dx, dy)
  return k < 1e-6 ? Math.min(a, b) : rho / k - rho
}
const linhaDe = (n, f) => Array.from({ length: n + 1 }, (_, k) => f(k / n))
const voltaDe = (n, f) => Array.from({ length: n }, (_, k) => f((k / n) * VOLTA))

/** A metade da largura do rio, que respira ao longo dele. */
const respira = (meia, q, k0) => (s) => meia * (1 + 0.13 * Math.sin(s / 37 + q(k0) * VOLTA) + 0.07 * Math.sin(s / 14 + q(k0 + 1) * VOLTA))

/** O rumo do rio pelo lado em que ele entra: 0 é da esquerda para a direita. */
function rumoDoRio({ jeito, q, h }) {
  const qual = jeito.entra ?? ['lado', 'cima', 'diagonal'][Math.floor(h(20) * 3)]
  return ({ lado: 0, cima: Math.PI / 2, diagonal: Math.PI / 4 }[qual] ?? 0) + q(21) * 0.24
}

/** Os ângulos das avenidas, espalhados em volta; `fixos` são os que já têm motivo (uma ponte, o círculo vizinho). */
function angulosEmVolta(n, q, k0, fixos = [], giro = q(k0) * VOLTA) {
  const o = [...fixos]
  const longe = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)))
  for (let k = 0; k < n; k += 1) {
    const a = giro + ((k + q(k0 + 1 + k) * 0.3) / n) * VOLTA
    if (fixos.every((v) => longe(v, a) > (VOLTA / n) * 0.55)) o.push(a)
  }
  return o
}

/** Rio solto que cruza o mapa ao lado do meio, para os formatos que não nascem com o próprio. */
export function rioSolto(c, k, afasta) {
  const { x, y, q, R, meia, serpente, jeito } = c
  const rumo = rumoDoRio(c) + (k ? (k % 2 ? 1 : -1) * (0.5 + q(31 + k) * 0.5) : 0)
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const longe = c.L + c.A
  const amp = serpente * R * 0.24
  const desvio = (u) => afasta + amp * (Math.sin(u / (R * 0.42) + q(40 + k) * VOLTA) + 0.35 * Math.sin(u / (R * 0.19) + q(44 + k) * VOLTA))
  const eixo = curva(linhaDe(40, (t) => mistura(-longe, longe, t)).map((u) => [x + u * co - desvio(u) * si, y + u * si + desvio(u) * co]), 6)
  return { tipo: 'rio', eixo, meia, p: manchaDoRio(eixo, respira(meia, q, 50 + k)), beira: beiraDe(jeito) }
}
const beiraDe = (jeito) => ({ areia: 'praia', pedra: 'falesia', cais: 'cais' }[jeito.margem] || 'praia')

/** Um rio menor que vem de um lado do mapa e acaba no maior. */
function afluente(c, eixo, k = 0, foge = null) {
  const { q, meia } = c
  const alvo = eixo[Math.floor(eixo.length * (0.5 + q(70 + k) * 0.16))]
  const vizinho = eixo[Math.min(eixo.length - 1, eixo.indexOf(alvo) + 4)]
  // Na volta do rio ele vem de fora: por dentro cortaria a cidade velha.
  const rumo = foge ? Math.atan2(alvo[1] - foge[1], alvo[0] - foge[0]) + q(72 + k) * 0.7 : Math.atan2(vizinho[1] - alvo[1], vizinho[0] - alvo[0]) + (q(71 + k) > 0 ? 1 : -1) * (1.1 + q(72 + k) * 0.5)
  const longe = c.L + c.A
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const amp = c.serpente * c.R * 0.16
  const pontos = linhaDe(16, (t) => {
    const u = t * longe
    const v = amp * Math.sin(u / (c.R * 0.34) + q(73 + k) * VOLTA) * entre(u / 60, 0, 1)
    return [alvo[0] + u * co - v * si, alvo[1] + u * si + v * co]
  })
  const linha = curva(pontos, 6)
  return { tipo: 'rio', eixo: linha, meia: meia * 0.62, p: manchaDoRio(linha, respira(meia * 0.62, q, 76 + k)), beira: beiraDe(c.jeito) }
}

/** Afasta o rio, de passo em passo, até o castelo do meio caber inteiro com a rua em volta dele. */
function longeDoCastelo(c, fazer) {
  let rio = fazer(0)
  for (let passo = 6; c.castelo && passo < c.R && distanciaAoEixo(rio.eixo, c.x, c.y) < c.castelo + rio.meia * 1.2 + 14; passo += 6) rio = fazer(passo)
  return rio
}

/** O canal de pedra em volta de um meio. */
export function canalEmAnel(c, x, y, r, onda) {
  const meia = 3.6 * Math.min(1.5, c.escala)
  const volta = (raio) => voltaDe(Math.max(28, Math.round(r / 2.2)), (a) => [x + Math.cos(a) * raio * onda(a), y + Math.sin(a) * raio * onda(a)])
  return [{ tipo: 'canal', p: volta(r + meia), beira: 'cais', reta: true, meia }, { tipo: 'miolo', faz: 'terra', p: volta(r - meia), beira: 'cais', reta: true }]
}

function lagoEm(c, x, y, r) {
  const onda = ondaDaVolta((k) => c.q(k + 80), 1.7)
  return { tipo: 'lago', p: voltaDe(26, (a) => [x + Math.cos(a) * r * 1.25 * onda(a), y + Math.sin(a) * r * 0.85 * onda(a)]), beira: beiraDe(c.jeito) }
}

// ---------------------------------------------------------------- os formatos

/** A cidade nas duas margens, com ruas que correm com o rio e pontes que as emendam. */
function rio(c) {
  const { x, y, q, R, jeito, meia, serpente } = c
  const rumo = rumoDoRio(c)
  const [meiaU, meiaV] = [R * 1.14, R * 0.94]
  const n = entre(jeito.rios ?? 1, 1, 3)
  const amp = serpente * R * 0.24
  const [fa, fb] = [q(22) * VOLTA, q(23) * VOLTA]
  const eixo = (u) => amp * (Math.sin(u / (R * 0.4) + fa) + 0.32 * Math.sin(u / (R * 0.17) + fb))
  const pontes = jeito.pontes ?? Math.max(3, Math.round(meiaU / 62))
  const traca = aoLongoDoRio({ quadra: c.quadra, x, y, rumo, eixo, meiaU, meiaV, q, pontes, sai: (k) => k % 2 === 0 || pontes < 3, longe: c.L + c.A })
  const lugares = n === 1 ? [q(24) * R * 0.3] : n === 2 ? [-R * 0.36, R * 0.38] : [-R * 0.6, q(24) * R * 0.1, R * 0.6]
  const longe = c.L + c.A
  const aguas = lugares.map((v, k) => {
    const linha = curva(linhaDe(46, (t) => traca.em(mistura(-longe, longe, t), v)), 6)
    const largo = n > 1 && k ? meia * 0.75 : meia
    return { tipo: 'rio', eixo: linha, meia: largo, p: manchaDoRio(linha, respira(largo, q, 50 + k)), beira: beiraDe(jeito) }
  })
  if (jeito.afluente) aguas.push(afluente(c, aguas[0].eixo))
  const f = oval(x, y, meiaU, meiaV, rumo, ondaDaVolta(q))
  // A praça grande fica na margem de cá, na cabeça de uma ponte.
  const lado = q(25) > 0 ? 1 : -1
  const praca = [q(26) * R * 0.3, lugares[0] + lado * (meia + Math.max(R * 0.3, c.castelo + 26))]
  return { aguas, nucleos: [{ f, traca, praca: traca.em(...(c.castelo ? ondeOCasteloCabe(praca) : praca)) }], muros: [f] }

  /** Entre o rio e o muro, o lugar mais perto do pedido em que o castelo cabe inteiro, com uma rua em volta. */
  function ondeOCasteloCabe([u, v]) {
    const livre = (p) => Math.min(f(...p), ...aguas.map((a) => distanciaAoEixo(a.eixo, ...p) - a.meia * 1.15)) - c.castelo - 12
    const lugar = (a, b) => ({ a, b, livre: livre(traca.em(a, b)), longe: comprimento(a - u, b - v) })
    const pedido = lugar(u, v)
    if (pedido.livre >= 0) return [u, v]
    const outros = [pedido]
    for (let a = -R * 0.8; a <= R * 0.8; a += R * 0.1) for (let b = -R * 0.8; b <= R * 0.8; b += R * 0.08) outros.push(lugar(a, b))
    const cabem = outros.filter((o) => o.livre >= 0).sort((a, b) => a.longe - b.longe)
    const melhor = cabem[0] || outros.sort((a, b) => b.livre - a.livre)[0]
    return [melhor.a, melhor.b]
  }
}

/** O núcleo velho, redondo e murado, na volta do rio; os bairros de fora continuam as voltas dele. */
function voltaDoRio(c) {
  const { x, y, q, h, R, jeito, meia, serpente } = c
  const boca = { lado: h(20) < 0.5 ? 0 : Math.PI, cima: h(20) < 0.5 ? Math.PI / 2 : -Math.PI / 2, diagonal: Math.PI / 4 + Math.floor(h(20) * 4) * (Math.PI / 2) }[jeito.entra] ?? h(20) * VOLTA
  const velha = R * 0.4
  const [cx, cy] = [x + Math.cos(boca) * R * 0.14, y + Math.sin(boca) * R * 0.14]
  const onda = ondaDaVolta(q, 0.8)
  const doRio = velha + 7 + meia
  const abre = 0.42 + (1 - serpente) * 0.7
  const longe = (c.L + c.A) / doRio
  // De uma ponta à outra da volta; nas pontas o raio cresce, e o rio vai embora sem fazer quina.
  const eixo = curva(linhaDe(64, (t) => {
    const a = mistura(-0.5, VOLTA + 0.5 - abre * 2, t)
    const fora = Math.max(0, 1 - (a + 0.5) / 0.85, 1 - (VOLTA + 0.5 - abre * 2 - a) / 0.85)
    const r = doRio * (1 + longe * fora ** 3.2) * mistura(onda(boca + abre + a), 1, fora)
    const rumo = boca + abre + a + (t < 0.5 ? 1 : -1) * fora * 0.35 + fora ** 1.5 * 0.2 * serpente * Math.sin(fora * 15 + t * 9 + q(23) * VOLTA)
    return [cx + Math.cos(rumo) * r, cy + Math.sin(rumo) * r]
  }), 6)
  const aguas = [{ tipo: 'rio', eixo, meia, p: manchaDoRio(eixo, respira(meia, q, 50)), beira: beiraDe(jeito) }]
  if (jeito.afluente) aguas.push(afluente(c, eixo, 0, [cx, cy]))
  const pontes = jeito.pontes ?? Math.max(5, Math.round(R / 34 / c.menos))
  const angulos = angulosEmVolta(pontes, q, 100, [boca])
  const dentro = disco(cx, cy, velha, onda)
  const daCidade = disco(x, y, R, ondaDaVolta((k) => q(k + 7)))
  const fora = (px, py) => Math.min(daCidade(px, py), -dentro(px, py) - 10)
  return {
    aguas,
    nucleos: [
      { f: dentro, traca: emRoda({ quadra: c.quadra, x: cx, y: cy, de: c.meio, ate: velha - 11, q, onda, angulos, passo: 30 }), praca: [cx, cy], velho: true },
      { f: fora, traca: emRoda({ quadra: c.quadra, x: cx, y: cy, de: doRio + meia + 34, desde: velha * 0.8, ate: R * 1.12, q: (k) => q(k + 500), onda: (a) => mistura(onda(a), 1, 0.5), angulos, sai: (k) => k % 2 === 0, alcance: c.L + c.A }), semMuro: true },
    ],
    muros: [dentro, ...((jeito.muralhas ?? 1) > 1 ? [daCidade] : [])],
    avenidas: angulos.map((a) => ({ p: [[cx + Math.cos(a) * (velha - 14) * onda(a), cy + Math.sin(a) * (velha - 14) * onda(a)], [cx + Math.cos(a) * (doRio + meia + 40), cy + Math.sin(a) * (doRio + meia + 40)]] })),
  }
}

/** Dois a cinco círculos, cada um com o tamanho, os anéis e a muralha dele, encostados uns nos outros. */
function circulos(c) {
  const { q, h, R, jeito, meia } = c
  const n = entre(jeito.circulos ?? 4, 2, 5)
  const tamanhos = [0.62, 0.45, 0.37, 0.31, 0.27].slice(0, n).map((f, k) => R * f * (k ? 1 + q(110 + k) * 0.22 : 1))
  const rios = entre(jeito.rios ?? 1, 0, 2)
  const agua = rios ? (meia + 7) * 2 : 0
  const postos = [{ x: 0, y: 0, r: tamanhos[0] }]
  // Como bolhas: na outra margem ficam vizinhos que se mordem; na mesma, um que morde o maior pelo lado livre.
  const MORDIDA = 0.3
  const segundo = rios > 1 || (rios && jeito.afluente) ? agua * 0.8 : 0
  const mesmaMargem = (k) => !rios || k === 3
  const vao = (de, k) => {
    if (de === 0) return mesmaMargem(k) ? -MORDIDA * tamanhos[k] : agua
    if (rios && (k === 3 || de === 3)) return agua
    return de === 1 && k === 2 && segundo ? segundo : -MORDIDA * tamanhos[k]
  }
  const giro = h(111) * VOLTA
  for (let k = 1; k < n; k += 1) {
    const d = tamanhos[0] + tamanhos[k] + vao(0, k)
    const no = (a) => ({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: tamanhos[k], de: postos[0] })
    if (k === 1) postos.push(no(giro))
    else if (rios && k === 3) postos.push(no(Math.atan2(-postos[1].y - postos[2].y, -postos[1].x - postos[2].x) + (h(123) - 0.5) * 0.7))
    else {
      // Rente ao maior e a mais um: os dois lados de cada vizinho, e fica o que não entra em ninguém.
      const lados = postos.slice(1).flatMap((o, i) => {
        const [de, ate] = [comprimento(o.x, o.y), o.r + tamanhos[k] + vao(i + 1, k)]
        const abre = Math.acos(entre((d * d + de * de - ate * ate) / (2 * d * de), -1, 1))
        return [abre, -abre].map((v) => no(Math.atan2(o.y, o.x) + v))
      })
      const aperto = (p) => postos.slice(1).reduce((soma, o, i) => soma + Math.max(0, o.r + p.r + vao(i + 1, k) - comprimento(p.x - o.x, p.y - o.y) - 0.5), 0)
      const notas = lados.map((p, i) => aperto(p) * 40 + h(120 + k * 80 + i) * R * 0.1)
      postos.push(lados[notas.indexOf(Math.min(...notas))])
    }
  }
  const caixa = postos.reduce((b, o) => [Math.min(b[0], o.x - o.r), Math.min(b[1], o.y - o.r), Math.max(b[2], o.x + o.r), Math.max(b[3], o.y + o.r)], [0, 0, 0, 0])
  const [dx, dy] = [c.x - (caixa[0] + caixa[2]) / 2, c.y - (caixa[1] + caixa[3]) / 2]
  for (const o of postos) [o.x, o.y] = [o.x + dx, o.y + dy]
  const ondas = postos.map((_, k) => ondaDaVolta((v) => q(v + 11 * k), 0.45))
  const discos = postos.map((o, k) => disco(o.x, o.y, o.r, ondas[k]))
  const aguas = []
  if (rios) aguas.push(...riosEntreCirculos(c, postos, rios))
  const nucleos = postos.map((o, k) => {
    const f = (x, y) => discos.slice(0, k).reduce((m, d) => Math.min(m, -d(x, y) - 4), discos[k](x, y))
    const vizinhos = postos.flatMap((v) => (v !== o && (v.de === o || o.de === v) ? [Math.atan2(v.y - o.y, v.x - o.x)] : []))
    const angulos = angulosEmVolta(Math.max(4, Math.round(o.r / 15 / c.menos)), q, 130 + k * 20, vizinhos)
    const deFora = Math.atan2(o.y - c.y, o.x - c.x)
    return {
      f, praca: [o.x, o.y], anel: k === 0 ? o : null, onda: ondas[k],
      traca: emRoda({ quadra: c.quadra, x: o.x, y: o.y, de: k ? c.outroMeio : c.meio, ate: o.r - 11, q: (v) => q(v + 40 * k), onda: ondas[k], angulos, passo: k ? 29 : 33, sai: (i) => i >= vizinhos.length && Math.cos(angulos[i] - deFora) > 0.3 && i % 2 === vizinhos.length % 2, alcance: c.L + c.A }),
    }
  })
  const avenidas = postos.slice(1).map((o) => ({ p: [[o.de.x, o.de.y], [o.x, o.y]] }))
  return { aguas, nucleos, muros: nucleos.map((v) => v.f), avenidas }
}

/** O rio contorna o círculo grande pelo lado dos vizinhos; o segundo vem de fora e se junta a ele. */
function riosEntreCirculos(c, postos, rios) {
  const { q, meia, jeito } = c
  const [um, ...outros] = postos
  const longe = c.L + c.A
  /** Entre dois círculos, o meio do vão; longe deles, o rio segue o rumo dele. */
  const lados = outros.filter((o) => o.de === um && comprimento(o.x - um.x, o.y - um.y) > um.r + o.r + meia).map((o) => Math.atan2(o.y - um.y, o.x - um.x)).sort((a, b) => a - b)
  if (!lados.length) lados.push(q(140) * VOLTA)
  // O arco que passa na frente de todos os vizinhos, pelo caminho mais curto.
  let [vao, de] = [0, 0]
  lados.forEach((a, k) => {
    const proximo = k + 1 < lados.length ? lados[k + 1] : lados[0] + VOLTA
    if (proximo - a >= vao) [vao, de] = [proximo - a, k]
  })
  const comeco = lados[(de + 1) % lados.length]
  const comprido = VOLTA - vao
  const r = um.r + 7 + meia
  const solta = 0.75
  const eixo = curva(linhaDe(48, (t) => {
    const a = mistura(-solta, comprido + solta, t)
    const fora = Math.max(0, -a / solta, (a - comprido) / solta)
    const perto = r * (1 + 0.1 * fora) + longe * fora ** 3
    const rumo = comeco + a - (a < 0 ? -1 : 1) * fora * fora * 0.25
    return [um.x + Math.cos(rumo) * perto, um.y + Math.sin(rumo) * perto]
  }), 6)
  const aguas = [{ tipo: 'rio', eixo, meia, p: manchaDoRio(eixo, respira(meia, q, 50)), beira: beiraDe(jeito) }]
  if (rios > 1 || jeito.afluente) {
    // O segundo passa no vão entre dois vizinhos; se só há um, vem pelo lado livre dele.
    const [a, b] = [outros[0], outros[1] || null]
    const rumo = b ? Math.atan2((a.y - um.y) / comprimento(a.x - um.x, a.y - um.y) + (b.y - um.y) / comprimento(b.x - um.x, b.y - um.y), (a.x - um.x) / comprimento(a.x - um.x, a.y - um.y) + (b.x - um.x) / comprimento(b.x - um.x, b.y - um.y)) : comeco + comprido + 1.1
    const pe = eixo.reduce((m, p) => (comprimento(p[0] - um.x - Math.cos(rumo) * r, p[1] - um.y - Math.sin(rumo) * r) < comprimento(m[0] - um.x - Math.cos(rumo) * r, m[1] - um.y - Math.sin(rumo) * r) ? p : m))
    const linha = curva([0, 0.12, 0.3, 0.6, 1].map((t, k) => [um.x + Math.cos(rumo + (k > 1 ? q(141 + k) * 0.12 : 0)) * (r + t * longe), um.y + Math.sin(rumo + (k > 1 ? q(141 + k) * 0.12 : 0)) * (r + t * longe)]).map((p, k) => (k ? p : pe)), 6)
    aguas.push({ tipo: 'rio', eixo: linha, meia: meia * 0.7, p: manchaDoRio(linha, respira(meia * 0.7, q, 56)), beira: beiraDe(jeito) })
  }
  return aguas
}

/** O chão entre um degrau e o outro: dá para duas ruas, com casa dos dois lados. */
const TERRACO = 44
/** Muralhas em degraus: cada volta mais alta que a de fora, o castelo no alto e o abismo em volta. */
function degraus(c) {
  const { x, y, q, h, R, jeito } = c
  const alto = Math.max(R * 0.26, c.meio + 27)
  // Terraço estreito não tem onde pôr casa dos dois lados da rua: na cidade pequena há menos deles.
  const n = Math.min(entre(jeito.degraus ?? 4, 2, 6), Math.floor((R - alto) / TERRACO) + 1)
  const frente = { lado: 0, cima: Math.PI / 2, diagonal: Math.PI / 4 }[jeito.entra] ?? [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.floor(h(150) * 4)] + q(151) * 0.5
  const onda = ondaDaVolta(q, 0.7)
  const [cx, cy] = [x, y]
  const raios = Array.from({ length: n }, (_, k) => mistura(R, alto, k / (n - 1 || 1)) + (k && k < n - 1 ? q(152 + k) * 5 : 0))
  const discos = raios.map((r) => disco(cx, cy, r, onda))
  const angulos = angulosEmVolta(Math.max(6, Math.round(R / 24)), q, 160, [frente], frente)
  const nucleos = raios.map((r, k) => {
    const dentro = k + 1 < n ? raios[k + 1] : 0
    const f = (px, py) => Math.min(discos[k](px, py), k + 1 < n ? -discos[k + 1](px, py) - 5 : Infinity)
    return {
      f, praca: k === n - 1 ? [cx, cy] : null, altura: k,
      traca: emRoda({ quadra: c.quadra, x: cx, y: cy, de: dentro ? dentro + 15 : c.meio, desde: dentro * 0.9, ate: r - 11, q: (v) => q(v + 30 * k), onda, angulos, passo: 31, sai: (i) => !k && (i === 0 || i % 3 === 0), alcance: c.L + c.A }),
    }
  }).reverse()
  const aguas = []
  if (jeito.abismo ?? true) {
    const meia = 26 * c.escala
    // O penhasco morde a volta de fora: a muralha dela segue a beira.
    const r = R - 20 * c.escala + meia
    const abre = 1.5
    const eixo = curva(linhaDe(40, (t) => {
      const a = mistura(-abre - 0.6, abre + 0.6, t)
      const fora = Math.max(0, (Math.abs(a) - abre) / 0.6)
      return [cx + Math.cos(frente + a) * (r + (c.L + c.A) * fora ** 2.4), cy + Math.sin(frente + a) * (r + (c.L + c.A) * fora ** 2.4)]
    }), 6)
    aguas.push({ tipo: 'abismo', eixo, meia, p: manchaDoRio(eixo, respira(meia, q, 50)), beira: 'falesia' })
  }
  const deLa = R + 32 * c.escala + 8
  const naBeira = (k) => Math.abs(Math.atan2(Math.sin(angulos[k] - frente), Math.cos(angulos[k] - frente))) < 0.5
  return {
    aguas, nucleos, muros: discos.map((f, k) => Object.assign((px, py) => f(px, py), { degrau: k + 1 })),
    // Do castelo ao abismo, e a ponte comprida até a vila do outro lado.
    avenidas: [{ p: [[cx + Math.cos(frente) * 16, cy + Math.sin(frente) * 16], [cx + Math.cos(frente) * (deLa + 40), cy + Math.sin(frente) * (deLa + 40)]], ponte: 'castelo', largura: 6 }],
    vilas: jeito.abismo ?? true ? [{ x: cx + Math.cos(frente) * (deLa + 22), y: cy + Math.sin(frente) * (deLa + 22), r: 38 * c.escala, rumo: frente }] : [],
    rumoDoCastelo: frente,
    // Os muros que cortam cada terraço em bairros, do pé de um degrau até o outro.
    divisas: jeito.divisas ?? true ? raios.slice(0, -1).flatMap((r, k) => angulos.flatMap((a, i) => {
      if ((i + k) % 3 || naBeira(i)) return []
      const rumo = a + VOLTA / angulos.length / 2 + q(172 + k * 9 + i) * 0.12
      return [[raios[k + 1] - 1, r + 1].map((d) => [cx + Math.cos(rumo) * d * onda(rumo), cy + Math.sin(rumo) * d * onda(rumo)])]
    })) : [],
  }
}

/** A fortaleza na ilha do meio do lago, com bairros redondos nas pontas e a cidade nas duas margens. */
function fortaleza(c) {
  const { x, y, q, R, jeito, escala } = c
  const rumo = rumoDoRio(c)
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u, v) => [x + u * co - v * si, y + u * si + v * co]
  const [a, b] = [R * 0.56, R * 0.25]
  const braco = 21 * escala * (0.7 + 0.6 * (jeito.largRio ?? 0.5))
  const entorta = (u) => c.serpente * R * 0.1 * Math.sin(u / (R * 0.5) + q(22) * VOLTA)
  const longe = c.L + c.A
  const meiaEm = (u) => mistura(b * 0.42 + braco, b + braco, Math.exp(-((u / (a * 1.35)) ** 4)))
  const eixo = linhaDe(120, (t) => mistura(-longe, longe, t)).map((u) => em(u, entorta(u)))
  let s0 = 0
  const lago = { tipo: 'lago', eixo, meia: b + braco, p: manchaDoRio(eixo, (s) => { s0 = s; return meiaEm(s0 - longe) * (1 + 0.05 * Math.sin(s0 / 31)) }), beira: beiraDe(jeito) }
  const pontas = [-1, 1].map((l) => ({ l, r: b * 0.66, c: em(l * (a + b * 0.42), entorta(l * a)) }))
  const nucleoDaIlha = oval(...em(0, entorta(0)), a * 0.94, b * 0.8, rumo, ondaDaVolta(q, 0.6))
  const discosDasPontas = pontas.map((p, k) => disco(...p.c, p.r, ondaDaVolta((v) => q(v + 20 + k), 0.3)))
  const chao = [nucleoDaIlha, ...discosDasPontas]
  const m = malhaDe([x - R * 1.3, y - R * 1.3, x + R * 1.3, y + R * 1.3], 4, (px, py) => Math.max(...chao.map((f) => f(px, py))) + 9)
  const [contorno] = voltasDaMalha(m).sort((u, v) => areaDaVolta(v) - areaDaVolta(u))
  const ilha = { tipo: 'ilha', faz: 'terra', p: amaciar(contorno, 5), beira: 'cais' }
  const daCidade = oval(x, y, R * 1.12, R * 1.02, rumo, ondaDaVolta((k) => q(k + 9)))
  const naMargem = (lado) => (px, py) => {
    const v = (py - y) * co - (px - x) * si
    return Math.min(daCidade(px, py), v * lado - (b * 0.42 + braco) * 0.55, -Math.max(...chao.map((f) => f(px, py))) - 12)
  }
  const pontes = entre(jeito.pontes ?? 2, 1, 4)
  const lugares = Array.from({ length: pontes }, (_, k) => (pontes === 1 ? 0 : mistura(-1, 1, k / (pontes - 1))) * a * 0.6 + q(180 + k) * 12)
  const daMargem = (lado) => aoLongoDoRio({ quadra: c.quadra, x: em(0, lado * (b + braco))[0], y: em(0, lado * (b + braco))[1], rumo, eixo: () => 0, meiaU: R * 1.12, meiaV: R * 0.8, q: (k) => q(k + lado * 7 + 30), pontes: 3, sai: (k) => k !== 1, longe })
  return {
    aguas: [lago, ilha],
    nucleos: [
      { f: nucleoDaIlha, traca: emGrade({ quadra: c.quadra, x: em(0, 0)[0], y: em(0, 0)[1], alcance: a * 1.1, q, giro: rumo, torto: 0.25 }), praca: em(q(181) * a * 0.3, entorta(0)), velho: true },
      ...pontas.map((p, k) => ({ f: (px, py) => Math.min(discosDasPontas[k](px, py), -nucleoDaIlha(px, py) - 4), traca: emRoda({ quadra: c.quadra, x: p.c[0], y: p.c[1], de: 10, ate: p.r - 6, q: (v) => q(v + 60 * k), angulos: angulosEmVolta(5, q, 190 + k * 9, [rumo + (p.l > 0 ? Math.PI : 0)]), passo: 26 }), praca: p.c, pracaMenor: true, semMuro: true, pieres: { c: p.c, r: p.r, rumo: rumo + (p.l > 0 ? 0 : Math.PI) } })),
      ...[-1, 1].map((lado) => ({ f: naMargem(lado), traca: daMargem(lado), praca: em(q(182 + lado) * R * 0.4, lado * (b + braco + R * 0.24)), margem: true })),
    ],
    muros: [nucleoDaIlha, naMargem(-1), naMargem(1)],
    avenidas: [
      ...lugares.map((u) => ({ p: [em(u, -(b + braco * 2 + 62)), em(u + q(184) * 6, 0), em(u, b + braco * 2 + 62)], ponte: 'castelo', largura: 5 })),
      ...pontas.map((p) => ({ p: [em(p.l * a * 0.4, entorta(0)), p.c], largura: 4 })),
    ],
  }
}

/** Mar por três lados e uma baía que entra no flanco. */
function peninsula(c) {
  const { x, y, q, h, R, jeito } = c
  const rumo = { lado: h(20) < 0.5 ? 0 : Math.PI, cima: h(20) < 0.5 ? Math.PI / 2 : -Math.PI / 2, diagonal: Math.PI / 4 + Math.floor(h(20) * 4) * (Math.PI / 2) }[jeito.entra] ?? Math.floor(h(20) * 4) * (Math.PI / 2) + q(21) * 0.5
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const em = (u, v) => [x + u * co - v * si, y + u * si + v * co]
  const onda = ondaDaVolta(q, 1.1)
  const corpo = oval(...em(-R * 0.08, 0), R * 1.06, R * 0.8, rumo, onda, 2.3)
  const flanco = h(200) < 0.5 ? 1 : -1
  const baia = oval(...em(-R * 0.3, flanco * R * 0.86), R * 0.42, R * 0.4 * (0.7 + 0.6 * c.serpente), rumo + flanco * 0.35, ondaDaVolta((k) => q(k + 5), 1.2), 2)
  const terraFirme = (px, py) => {
    const u = (px - x) * co + (py - y) * si
    const v = (py - y) * co - (px - x) * si
    return -u - R * 0.92 - Math.abs(v) * 0.1 + Math.sin(v / 38 + q(201) * VOLTA) * 9 + Math.sin(v / 15) * 3
  }
  /** Junta dois pedaços de terra com um canto macio, como a areia faz. */
  const juntar = (a, b, k) => {
    const t = entre(0.5 + (a - b) / (2 * k), 0, 1)
    return mistura(b, a, t) + k * t * (1 - t)
  }
  const terra = (px, py) => Math.min(juntar(corpo(px, py) + 6, terraFirme(px, py), R * 0.3), -baia(px, py))
  const m = malhaDe([-ALEM, -ALEM, c.L + ALEM, c.A + ALEM], 5, terra)
  const formas = voltasDaMalha(m).filter((v) => areaDaVolta(v) > 900).map((v) => ({ tipo: 'terra', faz: 'terra', p: amaciar(v, 3), beira: beiraDe(jeito) }))
  const ilhota = em(R * 1.05, -flanco * R * 0.75)
  if (h(202) < 0.7) formas.push({ tipo: 'ilhota', faz: 'terra', p: voltaDe(14, (a) => [ilhota[0] + Math.cos(a) * R * 0.13 * onda(a * 2), ilhota[1] + Math.sin(a) * R * 0.1 * onda(a + 1)]), beira: 'falesia' })
  const cidade = (px, py) => Math.min(corpo(px, py) + 14, terra(px, py))
  const aguas = [...formas]
  const rios = entre(jeito.rios ?? 0, 0, 2)
  for (let k = 0; k < rios; k += 1) {
    // Um sai no mar, do lado aberto; o outro, na baía.
    const [boca, de, ate] = k ? [-R * 0.3, flanco * R * 0.3, flanco * R * 0.9] : [R * 0.2, -flanco * R * 0.1, -flanco * R * 1.1]
    const linha = curva(linhaDe(12, (t) => em(mistura(-R * 1.7, boca, t ** 0.9), mistura(de, ate, t ** 2.2) + c.serpente * 18 * Math.sin(t * 9 + k))), 6)
    aguas.push({ tipo: 'rio', eixo: linha, meia: c.meia * 0.8, p: manchaDoRio(linha, respira(c.meia * 0.8, q, 50 + k)), beira: beiraDe(jeito) })
  }
  // O centro velho na ponta, um bairro em grade no meio e outro torto no pescoço.
  const centro = em(R * 0.42, -flanco * R * 0.02)
  const velho = disco(...centro, R * 0.46, ondaDaVolta((k) => q(k + 3), 0.5))
  const divide = (px, py) => (px - x) * co + (py - y) * si + R * 0.42 + Math.sin(((py - y) * co - (px - x) * si) / 40) * 8
  const doMeio = (px, py) => Math.min(-velho(px, py), divide(px, py))
  const doPescoco = (px, py) => Math.min(-velho(px, py) - 18, -divide(px, py))
  const angulos = angulosEmVolta(c.menos > 1 ? 5 : 7, q, 210, [rumo + Math.PI])
  return {
    base: 'agua', aguas,
    nucleos: [
      { f: (px, py) => Math.min(cidade(px, py), velho(px, py)), muro: cidade, divisa: velho, traca: emRoda({ quadra: c.quadra, x: centro[0], y: centro[1], de: c.castelo ? 14 : c.meio, ate: R * 0.46 - 2, q, angulos, passo: 31, onda: ondaDaVolta((k) => q(k + 3), 0.5) }), praca: centro, velho: true },
      { f: (px, py) => Math.min(cidade(px, py), doMeio(px, py)), muro: cidade, divisa: doMeio, recuo: 19, traca: emGrade({ quadra: c.quadra, x: em(-R * 0.05, 0)[0], y: em(-R * 0.05, 0)[1], alcance: R * 1.1, q: (k) => q(k + 90), giro: rumo + q(211) * 0.5 }), largo: true },
      { f: (px, py) => Math.min(cidade(px, py), doPescoco(px, py)), muro: cidade, divisa: doPescoco, traca: emGrade({ quadra: c.quadra, x: em(-R * 0.75, 0)[0], y: em(-R * 0.75, 0)[1], alcance: R * 0.9, q: (k) => q(k + 190), giro: rumo + 0.4, torto: 1, sai: (qual, k) => qual === 'u' && k % 4 === 0, longe: c.L + c.A }), largo: true },
    ],
    muros: [cidade],
    avenidas: [{ p: [centro, em(-R * 0.2, 0), em(-R * 0.85, q(212) * 20), em(-(c.L + c.A), q(212) * 30)], sai: true }],
  }
}

/** Cada bairro no seu pedaço de terra, com canais e braços de mar entre eles. */
function separados(c) {
  const { x, y, q, h, R, jeito, meia } = c
  const n = entre(jeito.pedacos ?? 6, 3, 9)
  const giro = h(220) * VOLTA
  const lugares = [[x + q(221) * R * 0.16, y + q(222) * R * 0.16], ...Array.from({ length: n - 1 }, (_, k) => {
    const a = giro + ((k + q(223 + k) * 0.36) / (n - 1)) * VOLTA
    const r = R * (0.68 + q(234 + k) * 0.18)
    return [x + Math.cos(a) * r * 1.1, y + Math.sin(a) * r * 0.95]
  })]
  const peso = lugares.map((_, k) => (k ? q(245 + k) * R * 0.12 : R * 0.03))
  const onde = (n, a, b) => c.serpente * R * (0.13 * Math.sin(n / (R * 0.36) + a) + 0.045 * Math.sin(n / (R * 0.13) + b))
  const torce = (px, py) => [px + onde(py, q(256) * VOLTA, q(259) * VOLTA), py + onde(px, q(257) * VOLTA, q(260) * VOLTA)]
  const costa = ondaDaVolta(q, 2)
  const naCidade = disco(x, y, R * 1.08, (a) => costa(a) * (1 + 0.035 * Math.sin(a * 7 + q(261) * VOLTA) + 0.02 * Math.sin(a * 13)))
  /** Quanto o ponto está dentro do pedaço `k`: a meia distância até o vizinho mais perto. */
  const pedaco = (k) => (px, py) => {
    const [ux, uy] = torce(px, py)
    const d = comprimento(ux - lugares[k][0], uy - lugares[k][1]) - peso[k]
    let vizinho = Infinity
    lugares.forEach((o, i) => { if (i !== k) vizinho = Math.min(vizinho, comprimento(ux - o[0], uy - o[1]) - peso[i]) })
    // O canal alarga e aperta pelo caminho.
    return Math.min((vizinho - d) / 2 - meia * (0.95 + 0.4 * Math.sin((px + py) / 47 + k)), naCidade(px, py) + 8)
  }
  const pedacos = lugares.map((_, k) => pedaco(k))
  const murados = Math.max(1, jeito.muralhas ?? 1)
  // Um lado continua terra adentro: é de lá que vêm as estradas.
  const daTerra = giro + q(258)
  const firme = (px, py) => (px - x) * Math.cos(daTerra) + (py - y) * Math.sin(daTerra) - R * 1.06 - meia * 2 + Math.sin(((py - y) * Math.cos(daTerra) - (px - x) * Math.sin(daTerra)) / 40) * 10
  const m = malhaDe([-ALEM, -ALEM, c.L + ALEM, c.A + ALEM], 4, (px, py) => Math.max(...pedacos.map((f) => f(px, py)), firme(px, py)))
  const aguas = voltasDaMalha(m).filter((v) => areaDaVolta(v) > 500).map((v) => ({ tipo: 'terra', faz: 'terra', p: amaciar(v, 4), beira: beiraDe(jeito) }))
  return {
    base: 'agua', aguas,
    nucleos: lugares.map((p, k) => {
      const f = pedacos[k]
      const roda = k === 0 || h(260 + k) < 0.34
      const traca = roda
        ? emRoda({ quadra: c.quadra, x: p[0], y: p[1], de: 13, ate: R * 0.56, q: (v) => q(v + 37 * k), angulos: angulosEmVolta(6, q, 270 + 7 * k), passo: 31 })
        : emGrade({ quadra: c.quadra, x: p[0], y: p[1], alcance: R * 0.6, q: (v) => q(v + 37 * k), giro: h(280 + k) * 1.5, torto: h(290 + k) < 0.45 ? 1 : 0 })
      return { f, traca, praca: k === 0 || roda ? p : null, pracaMenor: k > 0, largo: !roda, semMuro: k >= murados }
    }),
    muros: pedacos.slice(0, murados),
    // Do meio para cada bairro, e de cada um para o do lado.
    avenidas: [
      ...lugares.slice(1).map((p) => ({ p: [lugares[0], p] })),
      ...lugares.slice(1).map((p, k) => ({ p: [p, lugares[1 + ((k + 1) % (n - 1))]], so: k % 2 === 0 || n < 6 })).filter((v) => v.so),
      { p: [lugares[1 + maisNoRumo(lugares.slice(1), x, y, daTerra)], [x + Math.cos(daTerra) * (c.L + c.A), y + Math.sin(daTerra) * (c.L + c.A)]], sai: true },
    ],
  }
}
const maisNoRumo = (lugares, x, y, a) => lugares.reduce((m, p, k) => ((p[0] - x) * Math.cos(a) + (p[1] - y) * Math.sin(a) > (lugares[m][0] - x) * Math.cos(a) + (lugares[m][1] - y) * Math.sin(a) ? k : m), 0)

/** A cidade em volta de um centro só, para quando ele põe água dentro dela. */
function centro(c) {
  const { x, y, q, R, jeito } = c
  const onda = ondaDaVolta(q)
  const f = oval(x, y, R * 1.02, R, 0, onda, 3)
  const rios = entre(jeito.rios ?? 0, 0, 3)
  const aguas = Array.from({ length: rios }, (_, k) => longeDoCastelo(c, (passo) => rioSolto(c, k, [R * 0.42 + passo, -R * 0.45 - passo, R * 0.66 + passo][k] * (q(30) > 0 ? 1 : -1))))
  if (jeito.afluente && aguas.length) aguas.push(longeDoCastelo(c, (passo) => afluente(c, aguas[0].eixo, 0, passo ? [x, y] : null)))
  const angulos = angulosEmVolta((jeito.ruas ?? 4) * 2, q, 100)
  const emQuadras = ['grade', 'torto'].includes(jeito.tracado) && emGrade({ quadra: c.quadra, x, y, alcance: R * 1.15, q, giro: q(101) * 0.6, torto: jeito.tracado === 'torto' ? 1 : 0, sai: (_qual, k) => k % 4 === 0, longe: c.L + c.A })
  return { aguas, nucleos: [{ f, traca: emQuadras || emRoda({ quadra: c.quadra, x, y, de: c.meio + 1, ate: R - 10, q, onda, angulos, sai: (k) => k % 2 === 0, alcance: c.L + c.A }), praca: [x, y] }], muros: [f] }
}

const PLANOS = { centro, rio, volta: voltaDoRio, circulos, degraus, fortaleza, peninsula, separados }
/** Quanto do lado do mapa cada formato pede em volta do raio dele. */
const MAPAS = { centro: [2.3, 2.2], rio: [2.62, 2.28], volta: [2.5, 2.35], circulos: [2.5, 2.3], degraus: [2.75, 2.6], fortaleza: [2.7, 2.5], peninsula: [2.75, 2.35], separados: [2.75, 2.5] }

/** A quadra da capital é maior: um monumento tem de caber entre duas ruas. */
const QUADRA_DA_CAPITAL = 1.34
/** As cidades de hoje têm rua larga e prédio fundo: quadra maior e menos avenida. `deHoje` é o raio do meio delas. */
const [QUADRA_DE_HOJE, MENOS_AVENIDAS] = [1.26, 1.7]

/** O plano de um formato com o raio `R`: `q` sorteia de -0,5 a 0,5 e `h` de 0 a 1. */
export function planoDoFormato(formato, { R, q, h, jeito, capital = false, deHoje = 0 }) {
  const campo = deHoje ? 0 : 14 + (jeito.campo ?? 0)
  const [L, A] = MAPAS[formato].map((f) => Math.round((R * f) / 5) * 5 + campo * 2)
  const escala = Math.sqrt(R / RAIO_DE_FABRICA)
  const serpente = jeito.serpente ?? 0.5
  // O castelo toma o meio do primeiro pedaço: a primeira rua dá a volta nele.
  const castelo = capital ? RAIO_DO_PALACIO : jeito.castelo ?? COM_CASTELO.includes(formato) ? RAIO_DO_CASTELO * Math.min(1.7, Math.max(1, escala)) : 0
  const c = { L, A, x: L / 2, y: A / 2, R, q, h, jeito, escala, serpente, castelo, meio: deHoje || (castelo ? castelo + 4 : 14), outroMeio: deHoje ? 12 : 14, quadra: capital ? QUADRA_DA_CAPITAL : deHoje ? QUADRA_DE_HOJE : 1, menos: deHoje ? MENOS_AVENIDAS : 1, meia: mistura(3.5, 19, jeito.largRio ?? 0.4) * escala }
  const plano = { L, A, base: 'terra', avenidas: [], vilas: [], ...PLANOS[formato](c), escala, raio: R, castelo, quadra: c.quadra }
  aguasDeMais(c, formato, plano)
  return plano
}

/** O canal em anel e o lago, que valem para qualquer formato. */
function aguasDeMais(c, formato, plano) {
  const [meio] = plano.nucleos.filter((n) => n.praca)
  if (c.jeito.anel ?? (formato === 'circulos')) {
    // Em volta do palácio ainda cabe uma rua de casas antes do canal.
    const r = Math.max(46, c.quadra > 1 ? c.meio + 26 : 0, quantoCabe(plano, meio) * 0.52)
    plano.aguas.push(...canalEmAnel(c, ...meio.praca, r, meio.onda || (() => 1)))
    plano.canal = { x: meio.praca[0], y: meio.praca[1], r }
  }
  if (!c.jeito.lago) return
  const r = 17 * c.escala
  const longe = plano.nucleos.flatMap((n) => (n.praca ? [n.praca] : []))
  const [onde] = espalhar(plano.nucleos.flatMap((n) => n.traca.largos), 1, (x, y) => plano.nucleos.some((n) => n.f(x, y) > r + 26) && secoNoPlano(plano, x, y) > r + 24, longe)
  if (onde) {
    plano.aguas.push(lagoEm(c, ...onde, r))
    plano.lago = { x: onde[0], y: onde[1], r }
  }
}
const quantoCabe = (plano, n) => Math.min(n.f(...n.praca), secoNoPlano(plano, ...n.praca))

/** Quanto falta deste ponto até a água do plano, sem malha nem estado (negativo dentro dela). */
export function secoNoPlano({ base, aguas }, x, y) {
  let d = base === 'agua' ? -999 : 999
  for (const a of aguas) {
    const s = a.eixo && a.tipo !== 'lago' ? a.meia - distanciaAoEixo(a.eixo, x, y) : dentroDaVolta(a.p, x, y)
    d = a.faz === 'terra' ? Math.max(d, s) : Math.min(d, -s)
  }
  return d
}
function distanciaAoEixo(eixo, x, y) {
  let menor = Infinity
  for (let i = 1; i < eixo.length; i += 1) menor = Math.min(menor, distanciaAoTrecho(x, y, eixo[i - 1][0], eixo[i - 1][1], eixo[i][0], eixo[i][1]))
  return menor
}
