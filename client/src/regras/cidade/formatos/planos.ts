/**
 * OS PLANOS DE CADA FORMATO: onde fica a água, onde ficam os pedaços da cidade e por onde passam os muros, tudo a partir de um raio só, com
 * os números do protótipo aprovado (`docs/design/cidades/fonte/formatos/planos.js`). Os quatro de contorno mais trabalhoso estão em
 * `planosDeAgua.ts`. Puro.
 */
import type { FormatoDaCidade } from '../../../types/mapa/formatoDaCidade'
import { comprimento, entre, mistura, type Ponto } from '../contas'
import { curva } from '../mar/curvas'
import { distanciaAte, manchaDoRio } from './contorno'
import { angulosEmVolta, bocaPedida, disco, linhaDe, oval, rioNaLinha, rumoDoRio, voltaDe, type Conversa, type JeitoDoPlano, type Rio } from './conversa'
import { beiraDaMargem, respira, secoNoPlano, type AguaDoPlano, type DesenhoDoFormato, type NucleoDoPlano, type PlanoDoFormato } from './plano'
import { fortaleza, peninsula, separados } from './planosDeAgua'
import { RAIO_DO_CASTELO, RAIO_DO_PALACIO, temCastelo } from './qualFormato'
import type { Sorteios } from './sorteio'
import { aoLongoDoRio, emGrade, emRoda, espalhar, ondaDaVolta, type Onda } from './tracados'

const VOLTA = Math.PI * 2
/** O raio em que as medidas de fábrica valem; na cidade maior, rio e ponte crescem menos que ela. */
const RAIO_DE_FABRICA = 170

/** Rio solto que cruza o mapa ao lado do meio, para os formatos que não nascem com o próprio. */
function rioSolto(c: Conversa, k: number, afasta: number): Rio {
  const { x, y, q, R, meia, serpente } = c
  const rumo = rumoDoRio(c) + (k > 0 ? (k % 2 === 1 ? 1 : -1) * (0.5 + q(31 + k) * 0.5) : 0)
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const longe = c.L + c.A
  const amp = serpente * R * 0.24
  const desvio = (u: number): number => afasta + amp * (Math.sin(u / (R * 0.42) + q(40 + k) * VOLTA) + 0.35 * Math.sin(u / (R * 0.19) + q(44 + k) * VOLTA))
  const eixo = curva(linhaDe(40, (t) => mistura(-longe, longe, t)).map((u): Ponto => [x + u * co - desvio(u) * si, y + u * si + desvio(u) * co]), 6)
  return rioNaLinha(c, eixo, meia, 50 + k)
}

/** Um rio menor que vem de um lado do mapa e acaba no maior. */
function afluente(c: Conversa, eixo: readonly Ponto[], foge: Ponto | null = null): Rio {
  const { q, meia } = c
  const qual = Math.floor(eixo.length * (0.5 + q(70) * 0.16))
  const alvo = eixo[qual]
  const vizinho = eixo[Math.min(eixo.length - 1, qual + 4)]
  // Na volta do rio ele vem de fora: por dentro cortaria a cidade velha.
  const rumo = foge !== null ? Math.atan2(alvo[1] - foge[1], alvo[0] - foge[0]) + q(72) * 0.7 : Math.atan2(vizinho[1] - alvo[1], vizinho[0] - alvo[0]) + (q(71) > 0 ? 1 : -1) * (1.1 + q(72) * 0.5)
  const longe = c.L + c.A
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const amp = c.serpente * c.R * 0.16
  const pontos = linhaDe(16, (t): Ponto => {
    const u = t * longe
    const v = amp * Math.sin(u / (c.R * 0.34) + q(73) * VOLTA) * entre(u / 60, 0, 1)
    return [alvo[0] + u * co - v * si, alvo[1] + u * si + v * co]
  })
  return rioNaLinha(c, curva(pontos, 6), meia * 0.62, 76)
}

/** Afasta o rio, de passo em passo, até o castelo do meio caber inteiro com a rua em volta dele. */
function longeDoCastelo(c: Conversa, fazer: (passo: number) => Rio): Rio {
  let rio = fazer(0)
  for (let passo = 6; c.castelo > 0 && passo < c.R && distanciaAte(rio.eixo)(c.x, c.y) < c.castelo + rio.meia * 1.2 + 14; passo += 6) rio = fazer(passo)
  return rio
}

/** O canal de pedra em volta de um meio. */
function canalEmAnel(c: Conversa, [x, y]: Ponto, r: number, onda: Onda): AguaDoPlano[] {
  const meia = 3.6 * Math.min(1.5, c.escala)
  const volta = (raio: number): Ponto[] => voltaDe(Math.max(28, Math.round(r / 2.2)), (a) => [x + Math.cos(a) * raio * onda(a), y + Math.sin(a) * raio * onda(a)])
  return [{ tipo: 'canal', p: volta(r + meia), beira: 'cais', reta: true, meia }, { tipo: 'miolo', faz: 'terra', p: volta(r - meia), beira: 'cais', reta: true }]
}

function lagoEm(c: Conversa, [x, y]: Ponto, r: number): AguaDoPlano {
  const onda = ondaDaVolta((k) => c.q(k + 80), 1.7)
  return { tipo: 'lago', p: voltaDe(26, (a) => [x + Math.cos(a) * r * 1.25 * onda(a), y + Math.sin(a) * r * 0.85 * onda(a)]), beira: beiraDaMargem(c.jeito.margem) }
}

/** A cidade nas duas margens, com ruas que correm com o rio e pontes que as emendam. */
function rio(c: Conversa): DesenhoDoFormato {
  const { x, y, q, R, jeito, meia, serpente } = c
  const rumo = rumoDoRio(c)
  const [meiaU, meiaV] = [R * 1.14, R * 0.94]
  const n = entre(jeito.rios ?? 1, 1, 3)
  const amp = serpente * R * 0.24
  const [fa, fb] = [q(22) * VOLTA, q(23) * VOLTA]
  const eixo = (u: number): number => amp * (Math.sin(u / (R * 0.4) + fa) + 0.32 * Math.sin(u / (R * 0.17) + fb))
  const pontes = jeito.pontes ?? Math.max(3, Math.round(meiaU / 62))
  const longe = c.L + c.A
  const traca = aoLongoDoRio({ quadra: c.quadra, x, y, rumo, eixo, meiaU, meiaV, q, pontes, sai: (k) => k % 2 === 0 || pontes < 3, longe })
  const lugares = n === 1 ? [q(24) * R * 0.3] : n === 2 ? [-R * 0.36, R * 0.38] : [-R * 0.6, q(24) * R * 0.1, R * 0.6]
  const aguas = lugares.map((v, k) => rioNaLinha(c, curva(linhaDe(46, (t) => traca.em(mistura(-longe, longe, t), v)), 6), n > 1 && k > 0 ? meia * 0.75 : meia, 50 + k))
  if (jeito.afluente) aguas.push(afluente(c, aguas[0].eixo))
  const f = oval([x, y], meiaU, meiaV, rumo, ondaDaVolta(q))
  // A praça grande fica na margem de cá, na cabeça de uma ponte.
  const lado = q(25) > 0 ? 1 : -1
  const praca: Ponto = [q(26) * R * 0.3, lugares[0] + lado * (meia + Math.max(R * 0.3, c.castelo + 26))]
  const ate = aguas.map((a) => ({ doEixo: distanciaAte(a.eixo), meia: a.meia }))
  /** Entre o rio e o muro, o lugar mais perto do pedido em que o castelo cabe inteiro, com uma rua em volta. */
  const ondeOCasteloCabe = ([u, v]: Ponto): Ponto => {
    const lugar = (a: number, b: number): { a: number; b: number; livre: number; longe: number } => {
      const [px, py] = traca.em(a, b)
      return { a, b, livre: Math.min(f(px, py), ...ate.map((r) => r.doEixo(px, py) - r.meia * 1.15)) - c.castelo - 12, longe: comprimento(a - u, b - v) }
    }
    const pedido = lugar(u, v)
    if (pedido.livre >= 0) return [u, v]
    const outros = [pedido]
    for (let a = -R * 0.8; a <= R * 0.8; a += R * 0.1) for (let b = -R * 0.8; b <= R * 0.8; b += R * 0.08) outros.push(lugar(a, b))
    const cabem = outros.filter((o) => o.livre >= 0).sort((a, b) => a.longe - b.longe)
    const melhor = cabem[0] ?? outros.sort((a, b) => b.livre - a.livre)[0]
    return [melhor.a, melhor.b]
  }
  const [u, v] = c.castelo > 0 ? ondeOCasteloCabe(praca) : praca
  return { aguas, nucleos: [{ f, traca, praca: traca.em(u, v) }], muros: [{ f }] }
}

/** O núcleo velho, redondo e murado, na volta do rio; os bairros de fora continuam as voltas dele. */
function voltaDoRio(c: Conversa): DesenhoDoFormato {
  const { x, y, q, h, R, jeito, meia, serpente } = c
  const boca = bocaPedida(c) ?? h(20) * VOLTA
  const velha = R * 0.4
  const [cx, cy] = [x + Math.cos(boca) * R * 0.14, y + Math.sin(boca) * R * 0.14]
  const onda = ondaDaVolta(q, 0.8)
  const doRio = velha + 7 + meia
  const abre = 0.42 + (1 - serpente) * 0.7
  const longe = (c.L + c.A) / doRio
  // De uma ponta à outra da volta; nas pontas o raio cresce, e o rio vai embora sem fazer quina.
  const eixo = curva(linhaDe(64, (t): Ponto => {
    const a = mistura(-0.5, VOLTA + 0.5 - abre * 2, t)
    const fora = Math.max(0, 1 - (a + 0.5) / 0.85, 1 - (VOLTA + 0.5 - abre * 2 - a) / 0.85)
    const r = doRio * (1 + longe * fora ** 3.2) * mistura(onda(boca + abre + a), 1, fora)
    const rumo = boca + abre + a + (t < 0.5 ? 1 : -1) * fora * 0.35 + fora ** 1.5 * 0.2 * serpente * Math.sin(fora * 15 + t * 9 + q(23) * VOLTA)
    return [cx + Math.cos(rumo) * r, cy + Math.sin(rumo) * r]
  }), 6)
  const aguas = [rioNaLinha(c, eixo, meia, 50)]
  if (jeito.afluente) aguas.push(afluente(c, eixo, [cx, cy]))
  const pontes = jeito.pontes ?? Math.max(5, Math.round(R / 34))
  const angulos = angulosEmVolta(pontes, q, 100, [boca])
  const dentro = disco(cx, cy, velha, onda)
  const daCidade = disco(x, y, R, ondaDaVolta((k) => q(k + 7)))
  return {
    aguas,
    nucleos: [
      { f: dentro, traca: emRoda({ quadra: c.quadra, x: cx, y: cy, de: c.meio, ate: velha - 11, q, onda, angulos, passo: 30 }), praca: [cx, cy], velho: true },
      {
        f: (px, py) => Math.min(daCidade(px, py), -dentro(px, py) - 10), praca: null, semMuro: true,
        traca: emRoda({ quadra: c.quadra, x: cx, y: cy, de: doRio + meia + 34, desde: velha * 0.8, ate: R * 1.12, q: (k) => q(k + 500), onda: (a) => mistura(onda(a), 1, 0.5), angulos, sai: (k) => k % 2 === 0, alcance: c.L + c.A }),
      },
    ],
    muros: [{ f: dentro }, ...(jeito.muralhas > 1 ? [{ f: daCidade }] : [])],
    avenidas: angulos.map((a) => ({ p: [[cx + Math.cos(a) * (velha - 14) * onda(a), cy + Math.sin(a) * (velha - 14) * onda(a)], [cx + Math.cos(a) * (doRio + meia + 40), cy + Math.sin(a) * (doRio + meia + 40)]] })),
  }
}

interface Circulo { readonly x: number; readonly y: number; readonly r: number; readonly de: number | null }
/** Quanto um círculo morde o maior, em parte do raio dele. */
const MORDIDA = 0.3

/** Onde fica cada círculo, em volta do maior e no meio do mapa. `de` = em qual ele encosta. */
function lugaresDosCirculos(c: Conversa, tamanhos: readonly number[], rios: number): Circulo[] {
  const { h, R, jeito, meia } = c
  const agua = rios > 0 ? (meia + 7) * 2 : 0
  const postos: Circulo[] = [{ x: 0, y: 0, r: tamanhos[0], de: null }]
  // Como bolhas: na outra margem ficam vizinhos que se mordem; na mesma, um que morde o maior pelo lado livre.
  const segundo = rios > 1 || (rios > 0 && jeito.afluente) ? agua * 0.8 : 0
  const vao = (de: number, k: number): number => {
    if (de === 0) return rios === 0 || k === 3 ? -MORDIDA * tamanhos[k] : agua
    if (rios > 0 && (k === 3 || de === 3)) return agua
    return de === 1 && k === 2 && segundo > 0 ? segundo : -MORDIDA * tamanhos[k]
  }
  const giro = h(111) * VOLTA
  for (let k = 1; k < tamanhos.length; k += 1) {
    const d = tamanhos[0] + tamanhos[k] + vao(0, k)
    const no = (a: number): Circulo => ({ x: Math.cos(a) * d, y: Math.sin(a) * d, r: tamanhos[k], de: 0 })
    if (k === 1) postos.push(no(giro))
    else if (rios > 0 && k === 3) postos.push(no(Math.atan2(-postos[1].y - postos[2].y, -postos[1].x - postos[2].x) + (h(123) - 0.5) * 0.7))
    else {
      // Rente ao maior e a mais um: os dois lados de cada vizinho, e fica o que não entra em ninguém.
      const lados = postos.slice(1).flatMap((o, i) => {
        const [de, ate] = [comprimento(o.x, o.y), o.r + tamanhos[k] + vao(i + 1, k)]
        const abre = Math.acos(entre((d * d + de * de - ate * ate) / (2 * d * de), -1, 1))
        return [abre, -abre].map((v) => no(Math.atan2(o.y, o.x) + v))
      })
      const aperto = (p: Circulo): number => postos.slice(1).reduce((soma, o, i) => soma + Math.max(0, o.r + p.r + vao(i + 1, k) - comprimento(p.x - o.x, p.y - o.y) - 0.5), 0)
      const notas = lados.map((p, i) => aperto(p) * 40 + h(120 + k * 80 + i) * R * 0.1)
      postos.push(lados[notas.indexOf(Math.min(...notas))])
    }
  }
  const [x0, y0, x1, y1] = [Math.min(0, ...postos.map((o) => o.x - o.r)), Math.min(0, ...postos.map((o) => o.y - o.r)), Math.max(0, ...postos.map((o) => o.x + o.r)), Math.max(0, ...postos.map((o) => o.y + o.r))]
  const [dx, dy] = [c.x - (x0 + x1) / 2, c.y - (y0 + y1) / 2]
  return postos.map((o) => ({ ...o, x: o.x + dx, y: o.y + dy }))
}

/** Dois a cinco círculos, cada um com o tamanho, os anéis e a muralha dele, encostados uns nos outros. */
function circulos(c: Conversa): DesenhoDoFormato {
  const { q, R, jeito } = c
  const n = entre(jeito.circulos, 2, 5)
  const tamanhos = [0.62, 0.45, 0.37, 0.31, 0.27].slice(0, n).map((f, k) => R * f * (k > 0 ? 1 + q(110 + k) * 0.22 : 1))
  const rios = entre(jeito.rios ?? 1, 0, 2)
  const postos = lugaresDosCirculos(c, tamanhos, rios)
  const ondas = postos.map((_, k) => ondaDaVolta((v) => q(v + 11 * k), 0.45))
  const discos = postos.map((o, k) => disco(o.x, o.y, o.r, ondas[k]))
  const nucleos = postos.map((o, k): NucleoDoPlano => {
    const vizinhos = postos.flatMap((v, i) => (i !== k && (v.de === k || o.de === i) ? [Math.atan2(v.y - o.y, v.x - o.x)] : []))
    const angulos = angulosEmVolta(Math.max(4, Math.round(o.r / 15)), q, 130 + k * 20, vizinhos)
    const deFora = Math.atan2(o.y - c.y, o.x - c.x)
    return {
      f: (x, y) => discos.slice(0, k).reduce((m, d) => Math.min(m, -d(x, y) - 4), discos[k](x, y)), praca: [o.x, o.y], onda: ondas[k],
      traca: emRoda({ quadra: c.quadra, x: o.x, y: o.y, de: k > 0 ? c.outroMeio : c.meio, ate: o.r - 11, q: (v) => q(v + 40 * k), onda: ondas[k], angulos, passo: k > 0 ? 29 : 33, sai: (i) => i >= vizinhos.length && Math.cos(angulos[i] - deFora) > 0.3 && i % 2 === vizinhos.length % 2, alcance: c.L + c.A }),
    }
  })
  const avenidas = postos.slice(1).map((o): { p: Ponto[] } => ({ p: [[postos[0].x, postos[0].y], [o.x, o.y]] }))
  return { aguas: rios > 0 ? riosEntreCirculos(c, postos, rios) : [], nucleos, muros: nucleos.map(({ f }) => ({ f })), avenidas }
}

/** O rio contorna o círculo grande pelo lado dos vizinhos; o segundo vem de fora e se junta a ele. */
function riosEntreCirculos(c: Conversa, [um, ...outros]: readonly Circulo[], rios: number): AguaDoPlano[] {
  const { q, meia, jeito } = c
  const longe = c.L + c.A
  /** Entre dois círculos, o meio do vão; longe deles, o rio segue o rumo dele. */
  const lados = outros.filter((o) => comprimento(o.x - um.x, o.y - um.y) > um.r + o.r + meia).map((o) => Math.atan2(o.y - um.y, o.x - um.x)).sort((a, b) => a - b)
  if (lados.length === 0) lados.push(q(140) * VOLTA)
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
  const eixo = curva(linhaDe(48, (t): Ponto => {
    const a = mistura(-solta, comprido + solta, t)
    const fora = Math.max(0, -a / solta, (a - comprido) / solta)
    const perto = r * (1 + 0.1 * fora) + longe * fora ** 3
    const rumo = comeco + a - (a < 0 ? -1 : 1) * fora * fora * 0.25
    return [um.x + Math.cos(rumo) * perto, um.y + Math.sin(rumo) * perto]
  }), 6)
  const aguas = [rioNaLinha(c, eixo, meia, 50)]
  if (rios > 1 || jeito.afluente) {
    // O segundo passa no vão entre dois vizinhos; se só há um, vem pelo lado livre dele.
    const para = (o: Circulo): Ponto => [(o.x - um.x) / comprimento(o.x - um.x, o.y - um.y), (o.y - um.y) / comprimento(o.x - um.x, o.y - um.y)]
    const [a, b] = [para(outros[0]), outros.length > 1 ? para(outros[1]) : null]
    const rumo = b !== null ? Math.atan2(a[1] + b[1], a[0] + b[0]) : comeco + comprido + 1.1
    const alvo: Ponto = [um.x + Math.cos(rumo) * r, um.y + Math.sin(rumo) * r]
    const pe = eixo.reduce((m, p) => (comprimento(p[0] - alvo[0], p[1] - alvo[1]) < comprimento(m[0] - alvo[0], m[1] - alvo[1]) ? p : m))
    const linha = curva([pe, ...[0.12, 0.3, 0.6, 1].map((t, i): Ponto => {
      const vira = rumo + (i > 0 ? q(142 + i) * 0.12 : 0)
      return [um.x + Math.cos(vira) * (r + t * longe), um.y + Math.sin(vira) * (r + t * longe)]
    })], 6)
    aguas.push(rioNaLinha(c, linha, meia * 0.7, 56))
  }
  return aguas
}

/** O chão entre um degrau e o outro: dá para duas ruas, com casa dos dois lados. */
const TERRACO = 44
/** Muralhas em degraus: cada volta mais alta que a de fora, o castelo no alto e o abismo em volta. */
function degraus(c: Conversa): DesenhoDoFormato {
  const { x, y, q, h, R, jeito, escala } = c
  const alto = Math.max(R * 0.26, c.meio + 27)
  // Terraço estreito não tem onde pôr casa dos dois lados da rua: na cidade pequena há menos deles.
  const n = Math.min(entre(jeito.degraus, 2, 6), Math.floor((R - alto) / TERRACO) + 1)
  const frente = jeito.entra === null ? [0, Math.PI / 2, Math.PI, -Math.PI / 2][Math.floor(h(150) * 4)] + q(151) * 0.5 : { lado: 0, cima: Math.PI / 2, diagonal: Math.PI / 4 }[jeito.entra]
  const onda = ondaDaVolta(q, 0.7)
  const raios = Array.from({ length: n }, (_, k) => mistura(R, alto, k / (n > 1 ? n - 1 : 1)) + (k > 0 && k < n - 1 ? q(152 + k) * 5 : 0))
  const discos = raios.map((r) => disco(x, y, r, onda))
  const angulos = angulosEmVolta(Math.max(6, Math.round(R / 24)), q, 160, [frente], frente)
  const nucleos = raios.map((r, k): NucleoDoPlano => {
    const dentro = k + 1 < n ? raios[k + 1] : 0
    return {
      f: (px, py) => Math.min(discos[k](px, py), k + 1 < n ? -discos[k + 1](px, py) - 5 : Infinity), praca: k === n - 1 ? [x, y] : null,
      traca: emRoda({ quadra: c.quadra, x, y, de: dentro > 0 ? dentro + 15 : c.meio, desde: dentro * 0.9, ate: r - 11, q: (v) => q(v + 30 * k), onda, angulos, passo: 31, sai: (i) => k === 0 && (i === 0 || i % 3 === 0), alcance: c.L + c.A }),
    }
  }).reverse()
  const aguas: AguaDoPlano[] = []
  if (jeito.abismo) {
    const meia = 26 * escala
    // O penhasco morde a volta de fora: a muralha dela segue a beira.
    const r = R - 20 * escala + meia
    const abre = 1.5
    const eixo = curva(linhaDe(40, (t): Ponto => {
      const a = mistura(-abre - 0.6, abre + 0.6, t)
      const fora = Math.max(0, (Math.abs(a) - abre) / 0.6)
      return [x + Math.cos(frente + a) * (r + (c.L + c.A) * fora ** 2.4), y + Math.sin(frente + a) * (r + (c.L + c.A) * fora ** 2.4)]
    }), 6)
    aguas.push({ tipo: 'abismo', eixo, meia, p: manchaDoRio(eixo, respira(meia, q, 50)), beira: 'falesia' })
  }
  const deLa = R + 32 * escala + 8
  const naBeira = (k: number): boolean => Math.abs(Math.atan2(Math.sin(angulos[k] - frente), Math.cos(angulos[k] - frente))) < 0.5
  return {
    aguas, nucleos, muros: discos.map((f, k) => ({ f, degrau: k + 1 })),
    // Do castelo ao abismo, e a ponte comprida até a vila do outro lado.
    avenidas: [{ p: [[x + Math.cos(frente) * 16, y + Math.sin(frente) * 16], [x + Math.cos(frente) * (deLa + 40), y + Math.sin(frente) * (deLa + 40)]], ponte: 'torres', largura: 6 }],
    vilas: jeito.abismo ? [{ x: x + Math.cos(frente) * (deLa + 22), y: y + Math.sin(frente) * (deLa + 22), r: 38 * escala, rumo: frente }] : [],
    rumoDoCastelo: frente,
    // Os muros que cortam cada terraço em bairros, do pé de um degrau até o outro.
    divisas: jeito.divisas ? raios.slice(0, -1).flatMap((r, k) => angulos.flatMap((a, i) => {
      if ((i + k) % 3 !== 0 || naBeira(i)) return []
      const rumo = a + VOLTA / angulos.length / 2 + q(172 + k * 9 + i) * 0.12
      return [[raios[k + 1] - 1, r + 1].map((d): Ponto => [x + Math.cos(rumo) * d * onda(rumo), y + Math.sin(rumo) * d * onda(rumo)])]
    })) : [],
  }
}

/** A cidade em volta de um centro só, para quando ele põe água dentro dela. */
function centro(c: Conversa): DesenhoDoFormato {
  const { x, y, q, R, jeito } = c
  const onda = ondaDaVolta(q)
  const f = oval([x, y], R * 1.02, R, 0, onda, 3)
  const rios = entre(jeito.rios ?? 0, 0, 3)
  const aguas = Array.from({ length: rios }, (_, k) => longeDoCastelo(c, (passo) => rioSolto(c, k, [R * 0.42 + passo, -R * 0.45 - passo, R * 0.66 + passo][k] * (q(30) > 0 ? 1 : -1))))
  if (jeito.afluente && aguas.length > 0) aguas.push(longeDoCastelo(c, (passo) => afluente(c, aguas[0].eixo, passo > 0 ? [x, y] : null)))
  const angulos = angulosEmVolta((jeito.ruasGrandes ?? 4) * 2, q, 100)
  const traca = jeito.tracado === 'grade' || jeito.tracado === 'torta'
    ? emGrade({ quadra: c.quadra, x, y, alcance: R * 1.15, q, giro: q(101) * 0.6, torto: jeito.tracado === 'torta' ? 1 : 0, sai: (_qual, k) => k % 4 === 0, longe: c.L + c.A })
    : emRoda({ quadra: c.quadra, x, y, de: c.meio + 1, ate: R - 10, q, onda, angulos, sai: (k) => k % 2 === 0, alcance: c.L + c.A })
  return { aguas, nucleos: [{ f, traca, praca: [x, y] }], muros: [{ f }] }
}

const PLANOS: Readonly<Record<FormatoDaCidade, (c: Conversa) => DesenhoDoFormato>> = { centro, rio, volta: voltaDoRio, circulos, degraus, fortaleza, peninsula, separados }
/** Quanto do lado do mapa cada formato pede em volta do raio dele. */
const MAPAS: Readonly<Record<FormatoDaCidade, Ponto>> = { centro: [2.3, 2.2], rio: [2.62, 2.28], volta: [2.5, 2.35], circulos: [2.5, 2.3], degraus: [2.75, 2.6], fortaleza: [2.7, 2.5], peninsula: [2.75, 2.35], separados: [2.75, 2.5] }
/** O que a cidade mesma ocupa, na mesma medida e com folga: a moldura justa só entra quando o pedido não cabe na outra. */
const JUSTAS: Readonly<Record<FormatoDaCidade, Ponto>> = { centro: [2.1, 2.1], rio: [2.3, 2.1], volta: [2.2, 2.2], circulos: [2.3, 2.1], degraus: [2.3, 2.3], fortaleza: [2.4, 2.3], peninsula: [2.4, 2.2], separados: [2.4, 2.3] }
/** O campo em volta da moldura, em casas de cada lado, sem o que o mestre pede a mais. */
const CAMPO = 14
/** A quadra da capital é maior: um monumento tem de caber entre duas ruas. */
const QUADRA_DA_CAPITAL = 1.34

/** Os lados do mapa de uma cidade deste formato com o raio `R`. */
export const ladosDoFormato = (qual: FormatoDaCidade, R: number, folga: number): Ponto => {
  const [l, a] = MAPAS[qual].map((f) => Math.round((R * f) / 5) * 5 + (CAMPO + folga) * 2)
  return [l, a]
}
/** Os menores lados em que a cidade com o raio `R` cabe inteira: ela e a moldura, sem o campo largo em volta. */
export const molduraJusta = (qual: FormatoDaCidade, R: number): Ponto => [Math.ceil(R * JUSTAS[qual][0]) + CAMPO * 2, Math.ceil(R * JUSTAS[qual][1]) + CAMPO * 2]
/** O maior raio que cabe nestes lados, com a moldura justa. */
export const raioQueCabe = (qual: FormatoDaCidade, [largura, altura]: Ponto): number => Math.min((largura - CAMPO * 2) / JUSTAS[qual][0], (altura - CAMPO * 2) / JUSTAS[qual][1])

/** O plano do formato pedido com o raio `R`. */
export function planoDoFormato(R: number, { q, h }: Sorteios, jeito: JeitoDoPlano, capital: boolean, lados: Ponto = ladosDoFormato(jeito.qual, R, jeito.folga)): PlanoDoFormato {
  const [L, A] = lados
  const escala = Math.sqrt(R / RAIO_DE_FABRICA)
  // O castelo toma o meio do primeiro pedaço: a primeira rua dá a volta nele.
  const castelo = capital ? RAIO_DO_PALACIO : temCastelo(jeito) ? RAIO_DO_CASTELO * entre(escala, 1, 1.7) : 0
  const c: Conversa = { L, A, x: L / 2, y: A / 2, R, q, h, jeito, escala, serpente: jeito.serpente, castelo, meio: castelo > 0 ? castelo + 4 : 14, outroMeio: 14, quadra: capital ? QUADRA_DA_CAPITAL : 1, meia: mistura(3.5, 19, jeito.largRio) * escala }
  const plano: PlanoDoFormato = { L, A, ...PLANOS[jeito.qual](c), escala, raio: R, castelo, quadra: c.quadra }
  aguasDeMais(c, plano)
  return plano
}

/** O canal em anel e o lago, que valem para qualquer formato. */
function aguasDeMais(c: Conversa, plano: PlanoDoFormato): void {
  const meio = plano.nucleos.find((n) => n.praca !== null)
  if ((c.jeito.anel ?? c.jeito.qual === 'circulos') && meio !== undefined && meio.praca !== null) {
    const [x, y] = meio.praca
    // Em volta do palácio ainda cabe uma rua de casas antes do canal.
    const r = Math.max(46, c.quadra > 1 ? c.meio + 26 : 0, Math.min(meio.f(x, y), secoNoPlano(plano, x, y)) * 0.52)
    plano.aguas.push(...canalEmAnel(c, [x, y], r, meio.onda ?? (() => 1)))
  }
  if (!c.jeito.lago) return
  const r = 17 * c.escala
  const longe = plano.nucleos.flatMap((n) => (n.praca === null ? [] : [n.praca]))
  const [onde] = espalhar(plano.nucleos.flatMap((n) => n.traca.largos), 1, (x, y) => plano.nucleos.some((n) => n.f(x, y) > r + 26) && secoNoPlano(plano, x, y) > r + 24, longe)
  if (onde !== undefined) plano.aguas.push(lagoEm(c, onde, r))
}
