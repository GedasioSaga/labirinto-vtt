/**
 * As VERSÕES do PORTAL MONUMENTAL (22/12/2026, item 16 do goal): com duas torres em degraus, em ruína (um lado caído) e
 * selado por uma laje. A de partida, com duas colunas, é o `montarPortalMonumental` de `../portalMonumental.ts`.
 *
 * Cada uma muda a silhueta, e não só um enfeite: as torres são quadradas e a beira do arco é em dentes; na ruína falta um
 * pedaço do aro e o que caiu está no chão; no selado não há escuro nenhum, e é a laje clara que se vê primeiro.
 */
import { hash } from '../../../ruido'
import { elipse, poligono, type Ponto } from '../formas'
import { contato, ruido, type Cena, type MaterialDaPeca } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { liso, luzNaCoisa, tingir, type Risco } from '../apoioDosLivrosEPapeis'
import type { TonsDaPedra } from '../pedraPartida'
import { porPedraCaida, porPedraTalhada, porPedrisco, racha } from '../apoioDaRuinaDePedra'
import { ESCURO_DA_BOCA, musgo, pontosDaLinha, porAro, porCalcada, sombraComprida, sulco, type Aro, type Fileira } from '../apoioDosArcosDePedra'
import {
  ALTURA_DO_PORTAL_MONUMENTAL,
  aroDeDentro,
  aroDeFora,
  aroDoMeio,
  BASE,
  COLUNAS,
  comecarPortal,
  lajesNaEscala,
  linhaDoPortal,
  porCaidas,
  porChaoDoPortal,
  porColuna,
  porPlinto,
  porSombraDoArco,
  porTorno,
  type Caida,
  type Escala,
} from '../portalMonumental'
import type { VersoesDesenhadas } from '.'

// ---------- as torres em degraus ----------

/** Os degraus de uma torre, do chão ao alto: o meio lado (px da pegada escrita), a beira que cai dele e onde ficam as juntas. */
const DEGRAUS: readonly (readonly [lado: number, beira: number, juntas: readonly number[]])[] = [
  [26, 2.6, [-0.52, 0.1, 0.62]],
  [19.8, 2.4, [-0.24, 0.44]],
  [13.8, 2.2, [0.06]],
]
/** A ponta: um telhado de quatro águas, que é o que faz o quadrado ler como torre, e não como laje. */
const PONTA = 8.2

/** A torre vista de cima: quadrados um dentro do outro, com as juntas dos blocos, e a ponta de quatro águas. */
function porTorre(c: ContextoDoMovel, cena: Cena, centro: Ponto, k: number, tons: TonsDaPedra, sem: number): void {
  const [x, y] = centro
  const alto = ALTURA_DO_PORTAL_MONUMENTAL * c.g * k
  const luz = luzNaCoisa(c.giro, 0)
  // A sombra de cada degrau cai de uma altura maior: juntas, elas dão a ponta em escada no chão.
  ;[DEGRAUS[0][0], DEGRAUS[1][0], DEGRAUS[2][0], PONTA].forEach((lado, i) => {
    const a = lado * k
    cena.sombras.push(sombraComprida(c, [[x - a, y - a], [x + a, y - a], [x + a, y + a], [x - a, y + a]], alto * [0.16, 0.42, 0.68, 1][i], 0.3, (1.4 + i * 0.5) * k))
  })
  DEGRAUS.forEach(([lado, beira, juntas], i) => {
    const [a, numero] = [lado * k, sem + i * 13]
    const dentro = (DEGRAUS[i + 1]?.[0] ?? PONTA) * k - 1
    const daJunta: Risco = sulco((px, py) => {
      const [ax, ay] = [Math.abs(px), Math.abs(py)]
      if (Math.max(ax, ay) < dentro) return 99
      const t = ax > ay ? py * Math.sign(px) : px * Math.sign(py)
      return Math.min(...juntas.map((j) => Math.abs(t - j * a))) + 0.3 * ruido(px * 0.2, py * 0.2)
    }, luz, tons, 0.44)
    porTorno(c, cena, centro, a, [{ de: a - beira * k, ate: a, barriga: 0, cai: 0.8 }, { de: 0, ate: a - beira * k, barriga: 0, tom: -0.08 + 0.09 * i }], tons, numero, 5 * k, { quadrado: true, riscos: [daJunta] })
  })
  porTorno(c, cena, centro, PONTA * k, [{ de: 0, ate: PONTA * k, barriga: 0, cai: 0.62, tom: 0.1 }], tons, sem + 50, 5.6 * k, { quadrado: true })
}

/** Uma pedra sim, outra não, sai do aro; e só dois aros, com a boca mais larga. */
const aroEmDentes = (e: Escala): Aro => ({ ...aroDeFora(e), fora: linhaDoPortal(e, 111, 93), dentro: linhaDoPortal(e, 83, 66), dentes: 6 * e.k, irregular: 1, chave: 9 * e.k, sem: 2110 })
const aroFundoDasTorres = (e: Escala): Aro => ({ ...aroDoMeio(e), fora: linhaDoPortal(e, 84, 63), dentro: linhaDoPortal(e, 69, 47), tom: 0.76, sem: 2310 })

function montarComTorres(c: ContextoDoMovel, cena: Cena): void {
  const { e, tons } = comecarPortal(c, cena)
  const [fora, fundo] = [aroEmDentes(e), aroFundoDasTorres(e)]
  porSombraDoArco(c, cena, e, fora.fora)
  porChaoDoPortal(c, cena, e, tons, fundo.dentro, 2711)
  porAro(c, cena, fundo, tons)
  porAro(c, cena, fora, tons)
  for (const lado of [-1, 1]) porTorre(c, cena, [lado * 141 * e.x, 32 * e.y], e.k, tons, 3000 + lado * 60)
}

// ---------- a ruína ----------

/** O que caiu do arco e da coluna da direita: das pedras de trás às da frente. */
const CAIDAS: readonly Caida[] = [
  [96, -46, 0.7, 12, 9, 10],
  [122, -26, -0.35, 14.5, 11, 13],
  [77, -24, 1.2, 10, 7.5, 9],
  [97, -14, 0.2, 13.5, 10.5, 13],
  [62, -4, -0.8, 11, 8, 9],
  [78, 20, 0.45, 14.5, 11, 14],
  [46, 22, 1.05, 8.5, 6.5, 8],
  [58, 46, -0.25, 12, 9, 11],
  [88, 52, 0.9, 10, 8, 9],
  [30, 54, 0.3, 6.5, 5, 6],
  [74, 72, -0.6, 7.5, 6, 7],
  [100, 74, 0.15, 5.5, 4.4, 5],
]

/** O toco da coluna: o toro inteiro e, em cima, o fuste partido. */
function porToco(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, k: number, tons: TonsDaPedra, sem: number): void {
  porPlinto(c, cena, [x, y], k, tons, sem)
  porTorno(c, cena, [x, y], 21.8 * k, [{ de: 14 * k, ate: 21.4 * k, barriga: 0.6 }], tons, sem + 1, 3 * k)
  const lados = 11
  const pontos = Array.from({ length: lados }, (_, i): Ponto => {
    const a = (i / lados) * Math.PI * 2
    const r = (12.4 + 4.4 * hash(i, sem, 4752)) * k
    return [Math.cos(a) * r, Math.sin(a) * r]
  })
  cena.sombras.push({ forma: elipse(x, y, 16 * k, 16 * k), z: 26 * k })
  const luz = luzNaCoisa(c.giro, 0.4)
  porPedraTalhada(c, cena, {
    x, y, ang: 0.4, pontos, tons, mat: c.m.pedra, sem, tom: 1, luz: 0.12, canto: 0.8,
    partidos: pontos.map((_, i) => i),
    larguraDaQuebra: 4.6 * k,
    riscos: [racha([[-9 * k, -3 * k], [-2 * k, 1 * k], [3 * k, -1 * k], [9 * k, 5 * k]], luz, tons, 0.6)],
    projeta: { dist: 5 * k, forca: 0.44, suave: 1.8 },
  })
}

/** Um tambor da coluna, caído de chapa no chão. */
function porTambor(c: ContextoDoMovel, cena: Cena, centro: Ponto, k: number, tons: TonsDaPedra, sem: number): void {
  const forma = elipse(centro[0], centro[1], 14.5 * k, 14.5 * k)
  cena.sombras.push(contato(forma), { forma, z: 15 * k })
  porTorno(c, cena, centro, 14.5 * k, [{ de: 9.6 * k, ate: 14.2 * k, barriga: 0.5, gomos: 16 }, { de: 0, ate: 9 * k, barriga: 0, tom: 0.16 }], tons, sem, 2 * k, { riscos: [racha([[-13 * k, 4 * k], [-4 * k, 1 * k], [2 * k, 3.4 * k], [8 * k, 0]], luzNaCoisa(c.giro, 0), tons, 0.5)] })
}

function montarEmRuina(c: ContextoDoMovel, cena: Cena): void {
  const { e, tons } = comecarPortal(c, cena)
  const fora: Aro = { ...aroDeFora(e), faltam: [6, 8], gasto: 1.7, sem: 2130 }
  const meio: Aro = { ...aroDoMeio(e), faltam: [7, 9], gasto: 1.4, sem: 2330 }
  const dentro: Aro = { ...aroDeDentro(e), faltam: [8, 11], sem: 2530 }
  const alto = ALTURA_DO_PORTAL_MONUMENTAL * c.g * e.k
  cena.sombras.push(sombraComprida(c, pontosDaLinha(fora.fora, 13).slice(0, 9), alto * 0.8, 0.3, 3.2 * e.k))
  porChaoDoPortal(c, cena, e, tons, dentro.dentro, 2720)
  porPedrisco(c, cena, ([[104, -40, 18, 6], [80, -30, 20, 6], [112, -2, 14, 5], [66, 34, 22, 8], [94, 66, 20, 7], [36, 42, 16, 5]] as const).map(([x, y, espalha, n]) => [x * e.x, y * e.y, espalha * e.k, n] as const), tons, 2750)
  for (const aro of [dentro, meio, fora]) porAro(c, cena, aro, tons)
  porColuna(c, cena, [-COLUNAS.x * e.x, COLUNAS.y * e.y], e.k, tons, 2931)
  porToco(c, cena, [COLUNAS.x * e.x, COLUNAS.y * e.y], e.k, tons, 2953)
  porTambor(c, cena, [124 * e.x, 68 * e.y], e.k, tons, 2967)
  porCaidas(c, cena, e, CAIDAS, tons, 3100)
}

// ---------- o selado ----------

const FERRO: MaterialDaPeca = { classe: 'metal', rgb: [0x66, 0x66, 0x67] }
const FERRUGEM = [0x80, 0x5c, 0x46] as const

/** A laje que fecha a boca: a meia-lua inteira, com o sulco que acompanha a beira e o selo redondo no meio. */
function porLajeDoSelo(c: ContextoDoMovel, cena: Cena, e: Escala, tons: TonsDaPedra): void {
  const [rx, ry] = [68 * e.x, 45 * e.y]
  const desce = 7 * e.k
  const y = BASE * e.y - ry * 0.42
  const luz = luzNaCoisa(c.giro, 0)
  const pe = ry * 0.42
  const pontos: Ponto[] = [...pontosDaLinha({ y: pe, rx, ry }, 13), [rx, pe + desce], [-rx, pe + desce]]
  const seloY = 5 * e.y
  const raio = 14.5 * e.k
  const moldura = elipse(0, pe, rx - 9 * e.k, ry - 9 * e.k)
  // O selo numa conta só: os dois círculos e os oito raios saem da distância ao meio e do ângulo.
  const noSelo = (px: number, py: number): number => {
    const dy = py - seloY
    const longe = Math.sqrt(px * px + dy * dy)
    if (longe > raio + 3) return 99
    const daVolta = Math.min(Math.abs(longe - raio) - 0.4, Math.abs(longe - raio + 3.6 * e.k))
    if (longe > raio - 5.2 * e.k || longe < 2.4 * e.k) return daVolta
    const setor = Math.atan2(dy, px) / (Math.PI / 4)
    return Math.min(daVolta, Math.abs(setor - Math.round(setor)) * (Math.PI / 4) * longe)
  }
  const riscos: Risco[] = [
    sulco((px, py) => (py > pe ? 99 : Math.abs(moldura.d(px, py))), luz, tons, 0.75),
    sulco(noSelo, luz, tons, 0.55),
    racha([[-44 * e.x, -9 * e.y], [-34 * e.x, -1 * e.y], [-25 * e.x, 1 * e.y], [-18 * e.x, 10 * e.y], [-20 * e.x, 24 * e.y]], luz, tons, 0.62),
    racha([[52 * e.x, 24 * e.y], [44 * e.x, 13 * e.y], [36 * e.x, 11 * e.y], [31 * e.x, 3 * e.y]], luz, tons, 0.5),
    musgo(-56 * e.x, 21 * e.y, 13 * e.k, 5),
    musgo(-30 * e.x, 27 * e.y, 8 * e.k, 9),
    musgo(47 * e.x, 26 * e.y, 11 * e.k, 13),
  ]
  cena.partes.push(c.peca(poligono(pontosDaLinha({ y: BASE * e.y + 2, rx: 76 * e.x, ry: 56 * e.y }, 15)), liso(ESCURO_DA_BOCA), { bisel: 0, contorno: 0, semente: 320 }))
  const lascas = [
    { x: 30 * e.x, y: -ry * 0.5, rumo: -1.1, meia: 6 * e.k, fundo: 4 * e.k },
    { x: -rx * 0.98, y: pe * 0.6, rumo: Math.PI, meia: 6 * e.k, fundo: 4 * e.k },
    { x: 14 * e.x, y: pe + desce, rumo: Math.PI / 2, meia: 7 * e.k, fundo: 3.4 * e.k },
  ]
  porPedraCaida(c, cena, { x: 0, y, ang: 0, pontos, tons, mat: c.m.pedra, sem: 3200, alto: 13 * e.k, tom: 0.98, luz: 0.12, chanfro: 3.4 * e.k, canto: 1.2, roida: 0.8, lascas, riscos })
}

/** O grampo de ferro em gravata, ao longo dele (px): as duas pontas largas entram na pedra, e a cintura passa por cima da junta. */
const GRAVATA: readonly Ponto[] = [[-13, -5], [-6.5, -4.4], [-3, -2.1], [3, -2.1], [6.5, -4.4], [13, -5], [13, 5], [6.5, 4.4], [3, 2.1], [-3, 2.1], [-6.5, 4.4], [-13, 5]]

/** Os quatro grampos que prendem a laje no aro. */
function porGrampos(c: ContextoDoMovel, cena: Cena, e: Escala): void {
  for (const [volta, sem] of [[1.14, 1], [1.86, 2], [1.36, 3], [1.64, 4]] as const) {
    const [x, y] = [Math.cos(volta * Math.PI) * 72 * e.x, (BASE + Math.sin(volta * Math.PI) * 50) * e.y]
    const rumo = Math.atan2(Math.sin(volta * Math.PI) * 72, Math.cos(volta * Math.PI) * 50)
    const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
    const forma = poligono(GRAVATA.map(([a, b]): Ponto => [x + (a * co - b * si) * e.k, y + (a * si + b * co) * e.k]))
    const gasto = (_u: number, _v: number, px: number, py: number, _p: unknown, s: Float32Array): void => {
      tingir(s, FERRUGEM, Math.max(0, ruido(px * 0.26 + sem, py * 0.26) * 1.7 - 0.06))
      s[3] += ruido(px * 0.7, py * 0.7 + sem) * 0.18
    }
    cena.partes.push(c.peca(forma, FERRO, { bisel: 1.5 * e.k, contorno: 0.24, metal: 0.24, semente: 330 + sem, textura: gasto, projeta: { dist: 2 * e.k, forca: 0.46, suave: 1 } }))
  }
}

/** O calçamento que ficou sem uso: duas fileiras, com o mato na junta. */
const LAJES_DO_SELADO: readonly Fileira[] = [
  { y0: 30, y1: 55, xs: [-90, -60, -29, 1, 31, 58, 87] },
  { y0: 55, y1: 80, xs: [-76, -43, -14, 19, 47, 72] },
]

function montarSelado(c: ContextoDoMovel, cena: Cena): void {
  const { e, tons } = comecarPortal(c, cena)
  const fora: Aro = { ...aroDeFora(e), sem: 2140, riscos: (p, i) => (i === 1 || i === 7 ? [musgo(0, p.b * 0.7, 10 * e.k, 20 + i)] : []) }
  const meio: Aro = { ...aroDoMeio(e), dentro: linhaDoPortal(e, 73, 52), sem: 2340 }
  porSombraDoArco(c, cena, e, fora.fora)
  porCalcada(c, cena, lajesNaEscala(e, LAJES_DO_SELADO), tons, 2733, ([[-31, 37, 11], [8, 56, 9], [56, 34, 12], [47, 77, 10], [-70, 58, 9]] as const).map(([x, y, raio], i) => musgo(x * e.x, y * e.y, raio * e.k, 40 + i)))
  porLajeDoSelo(c, cena, e, tons)
  porAro(c, cena, meio, tons)
  porAro(c, cena, fora, tons)
  porGrampos(c, cena, e)
  for (const lado of [-1, 1]) porColuna(c, cena, [lado * COLUNAS.x * e.x, COLUNAS.y * e.y], e.k, tons, 2981 + lado * 11, [musgo(lado * -15 * e.k, 17 * e.k, 10 * e.k, 60 + lado)])
}

export const versoesDoPortalMonumental: VersoesDesenhadas = {
  torres: montarComTorres,
  ruina: montarEmRuina,
  selado: montarSelado,
}
