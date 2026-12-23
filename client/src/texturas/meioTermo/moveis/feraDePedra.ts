/**
 * FERA ALADA DE PEDRA (22/12/2026, família "Estátuas vistas de cima" do item 16 do goal): a guardiã de porta, em par ou em fila,
 * olhando para dentro da sala. Quatro desenhos: de asas dobradas no pedestal (o desenho base), de asas abertas, o leão deitado
 * de juba e a que perdeu uma asa.
 *
 * COMO LÊ A 25% DE ZOOM: bicho claro em cima de um pedestal escuro. A frente é a cabeça de chifres com o focinho para fora da
 * borda; as costas são as pontas das asas e o rabo enrolado. A gárgula que já se tentou de cima lia como besouro: aqui a asa tem
 * osso e pele, o pescoço afina e a pata agarra a beira.
 *
 * POR QUE É FEITA ASSIM: o corpo todo é um relevo só (`apoioDasEstatuasDeCima`): o chifre faz sombra no ombro e a asa no
 * pedestal, tudo pela mesma luz, que é a da tela em qualquer giro. A frente é o pé do desenho.
 */
import { hash } from '../../ruido'
import type { Ponto } from './formas'
import { ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { porPedraCaida, porPedrisco, racha, tonsDaRuina } from './apoioDaRuinaDePedra'
import { porTufo } from './apoioDasTorresECabana'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import {
  curvo,
  deCabelo,
  DO_OUTRO,
  doOutroLado,
  escadaDaEstatua,
  esculpir,
  FORA,
  ganhar,
  juntar,
  maiorDe,
  membro,
  musgoEm,
  naBeira,
  noMeio,
  pano,
  PI,
  porEstatua,
  porPedestal,
  porSombraDaEstatua,
  sombraDaFigura,
  volume,
  type Altura,
  type No,
  type Talhar,
  type Talhe,
} from './apoioDasEstatuasDeCima'

const [LARGA, COMPRIDA] = [136.4, 147.8]
/** A altura dela, em casas. */
const ALTURA = 1.4
const [CLARO_DO_BICHO, CLARO_DO_PEDESTAL] = [1.06, 0.94]

const naMedida =
  (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel =>
  (c, cena) => {
    cena.corDoPiso = ESCURO_DA_PEDRA
    noTamanho(c, cena, [LARGA, COMPRIDA], (nova) => desenhar(c, nova))
  }

/** Os dois lados de uma parte: a que é dada e a do outro lado do eixo. */
const par = (nos: readonly No[], rolico?: number): Altura => maiorDe([membro(nos, rolico), membro(doOutroLado(nos), rolico)])
/** O maior dos dois lados de uma parte que só foi dita à direita. */
const dosDois = (f: Altura): Altura => (x, y) => f(x < 0 ? -x : x, y)

/** Uma medida que muda com o rumo, dita em pontos (rumo, valor) e ligada por retas. */
const entre =
  (pontos: readonly Ponto[]) =>
  (f: number): number => {
    let i = 0
    while (i < pontos.length - 2 && f > pontos[i + 1][0]) i += 1
    const [[a, va], [b, vb]] = [pontos[i], pontos[i + 1]]
    const k = Math.max(0, Math.min(1, (f - a) / (b - a)))
    return va + (vb - va) * k
  }

// ---------- a cabeça de chifres ----------

const cranio = maiorDe([volume(0, 36, 15.5, 15, 35, 14, 1.5), membro([[0, 42, 12.4, 33], [0, 55, 9.8, 31], [0, 63, 8.2, 29]], 0.8)])
const mandibula = membro([[0, 48, 13, 20], [0, 63, 10, 16]], 0.5)
const chifres = par(curvo([[8, 33, 5.8, 45], [20, 31, 5.6, 50], [30, 21, 4.7, 54], [33, 6, 3.2, 53], [28, -7, 0.8, 50]], 4))
const sobrancelhas = par([[2.6, 50, 2.8, 42], [10, 43, 3.8, 45], [16, 35, 2.4, 43]], 1)
const orelhas = par([[14, 30, 4.6, 37], [22, 37, 3.6, 36], [28, 45, 0.7, 34]], 0.8)
const ventas = maiorDe([volume(-4.4, 65, 3.6, 3.4, 33, 5), volume(4.4, 65, 3.6, 3.4, 33, 5)])
const presas = par([[7.4, 58, 2.1, 27], [9, 66, 0.6, 24]], 1.1)
const olhos = volume(9.6, 48.4, 2.4, 2.1, 41, 3.4)

/** Põe a cabeça por cima do que já está em `p`. `semChifre` é o lado em que o chifre quebrou. */
function porCabeca(x: number, y: number, p: Talhe, semChifre = 0): void {
  if (y < -14) return
  ganhar(p, orelhas(x, y), 0.02)
  ganhar(p, mandibula(x, y), -0.06)
  ganhar(p, presas(x, y), 0.16)
  const ax = Math.abs(x)
  // O cano do nariz tem uma crista baixa no meio e os olhos são duas covas embaixo da sobrancelha.
  const cova = Math.exp(-((ax - 9.4) ** 2 / 9 + (y - 48.4) ** 2 / 8))
  ganhar(p, cranio(x, y) + (y > 42 ? 2 * Math.exp(-(x * x) / 6) : 0) - 8 * cova, 0.03 - 0.3 * cova)
  ganhar(p, Math.max(sobrancelhas(x, y), ventas(x, y)), 0.07)
  ganhar(p, olhos(ax, y) - 4, 0.16)
  const chifre = chifres(x, y)
  if (chifre > p.z && !(semChifre !== 0 && x * semChifre > 0 && y < 24 + 3 * ruido(x * 0.6, 4))) ganhar(p, chifre, 0.14)
}

// ---------- o corpo ----------

const dorso = membro([[0, -42, 16, 12], [0, -14, 17, 18], [0, 8, 20, 22], [0, 24, 15, 28], [0, 34, 12, 32]], 0.8)
const ancas = dosDois(volume(18, -33, 17, 22, 5, 20, 1.4, -0.18))
const patasDeTras = dosDois(volume(32, -14, 8, 12, 2, 10, 1.7, -0.15))
const peito = dosDois(volume(19, 14, 16, 18, 12, 21, 1.6))
const bracos = dosDois(membro([[23, 20, 10.5, 12], [25, 42, 8.8, 9], [25, 53, 9.6, 6]]))
const patas = dosDois(volume(25, 56, 11.5, 9.5, 3, 11, 1.8))
/** As garras passam da beira do pedestal: é o que diz que ela está pousada, e não deitada num tapete. */
const garras = dosDois(maiorDe([-7.5, -2.5, 2.5, 7.5].map((d) => membro([[25 + d, 60, 2.9, 6], [25 + d * 1.12, 66, 2.2, 6], [25 + d * 1.16, 70, 0.8, 3]], 1.1))))
const rabo = membro(curvo([[2, -52, 8, 9], [12, -62, 6.6, 7], [27, -64, 5.6, 5], [41, -57, 4.8, 5], [46, -43, 4, 5], [40, -33, 3.2, 5], [33, -34, 2.2, 5]]), 0.95)
const pontaDoRabo = volume(30, -37, 6.4, 5, 4, 8, 1, 0.5)

/** Quantos px tem cada placa da espinha. */
const PLACA = 9.4

function porCorpo(x: number, y: number, p: Talhe): void {
  ganhar(p, Math.max(rabo(x, y), pontaDoRabo(x, y), patasDeTras(x, y)), 0)
  ganhar(p, Math.max(bracos(x, y), patas(x, y)), 0)
  ganhar(p, garras(x, y), 0.12)
  const tronco = juntar(juntar(ancas(x, y), peito(x, y), 10), dorso(x, y), 13)
  if (tronco <= p.z) return
  // A espinha: placas em ponta, viradas para o rabo, cada uma de um tamanho.
  let placa = 0
  if (y < 27 && y > -56 && x > -7 && x < 7) {
    const q = (27 - y) / PLACA
    const i = Math.floor(q)
    const sobe = 1 - (q - i)
    const cabe = 1 - Math.abs(x) / (1.2 + 4.6 * sobe)
    if (cabe > 0) placa = (2.4 + 4.6 * sobe) * Math.min(1, cabe * 1.6) * (0.75 + 0.45 * hash(i, 3, 6321))
  }
  ganhar(p, tronco + placa, placa > 0 ? 0.08 : 0)
}

/** O mesmo corpo menor, para as asas caberem abertas: a cabeça continua na beira da frente. */
function emEscala(k: number, desce: number, talhar: (x: number, y: number, p: Talhe) => void): (x: number, y: number, p: Talhe) => void {
  return (x, y, p) => {
    p.z /= k
    talhar(x / k, (y - desce) / k, p)
    p.z = p.z < FORA ? FORA : p.z * k
  }
}

// ---------- as asas ----------

/** A asa dobrada ao longo do flanco, para a direita: quatro dedos juntos, do pulso à ponta, com pouca pele à mostra. */
const asaDobrada = dosDois(
  pano({
    cx: 30,
    cy: 20,
    meio: -PI / 2,
    valas: [-0.3, -0.135, -0.015, 0.11, 0.29],
    comeca: 6,
    raio: entre([[-0.3, 66], [-0.2, 80], [-0.07, 86], [0.05, 74], [0.2, 52], [0.29, 36]]),
    perfil: (s) => 13 + 25 * Math.pow(1 - s, 0.8),
    fundo: 6,
    dedos: true,
    onda: 6,
  }),
)
const ossoDaDobrada = dosDois(membro(curvo([[11, 8, 7.5, 27], [22, 15, 7, 33], [30, 20, 6.4, 37], [34, 30, 2, 37]]), 0.9))

/** A asa aberta: o braço sobe do ombro ao cotovelo e ao pulso, e do pulso saem os dedos que esticam a pele até o flanco. */
const asaAberta = pano({
  cx: 54.2,
  cy: 16,
  meio: -PI / 2,
  valas: [-1.52, -0.64, -0.36, -0.1, 0.16, 0.46],
  comeca: 5,
  raio: entre([[-1.52, 46], [-1.06, 58], [-0.8, 68], [-0.5, 86], [-0.23, 81], [0.03, 62], [0.31, 36], [0.46, 22]]),
  perfil: (s) => 9 + 22 * Math.pow(1 - s, 0.85),
  fundo: 7.5,
  dedos: true,
  onda: 15,
})
const ossoDaAberta = maiorDe([
  membro(curvo([[8, 15, 8, 24], [27, -3, 6.4, 31], [42, 4, 5.6, 33], [54, 15, 5.4, 34]]), 0.95),
  // O polegar da asa: uma garra no pulso, virada para a frente.
  membro(curvo([[54, 15, 5.2, 34], [61, 22, 3.8, 34], [63, 32, 0.8, 32]]), 1),
])

// ---------- os desenhos ----------

interface Fera {
  readonly talhar: Talhar
  readonly meiaLargura: number
  readonly sem: number
  readonly quinas: readonly Ponto[]
  readonly rachas?: readonly (readonly Ponto[])[]
}

function porFera(c: ContextoDoMovel, cena: Cena, q: Fera): void {
  const { pedra, pedestal } = c.m
  const luz = luzNaCoisa(c.giro, 0)
  const [tons, tonsDoPe] = [tonsDaRuina(pedra), tonsDaRuina(pedestal)]
  const e = esculpir(q.talhar, [-67, -72, 67, 72], luz, { passo: 0.75, alto: 52 })
  const w = q.meiaLargura
  const base = noMeio(0, 1, w, 66, 5)
  porPedestal(c, cena, {
    forma: base,
    degraus: [8],
    alto: 6,
    frisos: [4.6],
    m: pedestal,
    escada: escadaDaEstatua(pedestal, CLARO_DO_PEDESTAL),
    sem: q.sem,
    riscos: [
      racha([[-w, -20], [-w + 9, -24], [-w + 15, -18]], luz, tonsDoPe, 0.5),
      musgoEm([[-w + 6, -58, 13], [w - 5, 58, 11], [w - 3, -10, 8]], q.sem, 0.6),
      sombraDaFigura(e.tapa(7), 0.55),
    ],
  })
  const bicho = escadaDaEstatua(pedra, CLARO_DO_BICHO)
  porEstatua(c, cena, e, pedra, { escada: bicho, outra: deCabelo(bicho, 0.85), sem: q.sem + 3, riscos: (q.rachas ?? []).map((r) => racha(r, luz, tons, 0.46)) })
  porSombraDaEstatua(c, cena, base, 18, q.quinas, ALTURA * c.g, 0.24)
}

const daDobrada: Fera = {
  talhar(x, y, p) {
    porCorpo(x, y, p)
    ganhar(p, asaDobrada(x, y), -0.06)
    ganhar(p, ossoDaDobrada(x, y), 0.05)
    porCabeca(x, y, p)
  },
  meiaLargura: 56,
  sem: 7,
  quinas: [[-48, -30], [-30, -66], [30, -66], [48, -30], [42, 40], [8, 70], [-8, 70], [-42, 40]],
  rachas: [[[-15, -2], [-9, 4], [-11, 12], [-5, 17]]],
}
export const montarFeraDePedra: MontarMovel = naMedida((c, cena) => porFera(c, cena, daDobrada))

/** Quanto o corpo encolhe e desce quando as asas se abrem. */
const [MENOR, DESCE] = [0.82, 9]
const corpoMenor = emEscala(MENOR, DESCE, porCorpo)
const cabecaMenor = emEscala(MENOR, DESCE, (x, y, p) => porCabeca(x, y, p))
const daAberta: Fera = {
  talhar(x, y, p) {
    corpoMenor(x, y, p)
    const ax = x < 0 ? -x : x
    ganhar(p, asaAberta(ax, y), -0.06)
    ganhar(p, ossoDaAberta(ax, y), 0.06)
    cabecaMenor(x, y, p)
  },
  meiaLargura: 38,
  sem: 17,
  quinas: [[-66, -14], [-44, -60], [44, -60], [66, -14], [58, 24], [8, 66], [-8, 66], [-58, 24]],
}
export const montarFeraDeAsasAbertas: MontarMovel = naMedida((c, cena) => porFera(c, cena, daAberta))

// ---------- quebrada, sem uma asa ----------

const toco = membro([[8, 15, 7.6, 24], [20, 5, 7.6, 29]], 0.8)
const cabecaQuebrada = emEscala(MENOR, DESCE, (x, y, p) => porCabeca(x, y, p, 1))
const daQuebrada: Fera = {
  talhar(x, y, p) {
    corpoMenor(x, y, p)
    ganhar(p, asaAberta(-x, y), -0.06)
    ganhar(p, ossoDaAberta(-x, y), 0.06)
    const t = toco(x, y)
    if (t > p.z) {
      // A pedra partida é clara, funda e áspera.
      const quebra = x - 0.6 * (y - 8) > 15 + 3 * ruido(y * 0.5, 2)
      p.z = quebra ? 30 - 0.5 * (x - 15) + 5 * ruido(x * 0.17, y * 0.17 + 3) : t
      p.tom = quebra ? 0.22 : 0.05
    }
    cabecaQuebrada(x, y, p)
  },
  meiaLargura: 38,
  sem: 29,
  quinas: [[-66, -14], [-44, -60], [18, -46], [36, -20], [38, 40], [8, 66], [-8, 66], [-58, 24]],
  rachas: [[[-46, -8], [-40, -14], [-42, -24], [-36, -32]], [[14, 34], [19, 26], [16, 18]]],
}
/** O pedaço da asa no chão: onde ele caiu, o giro e o tamanho dele contra o da asa presa. */
const PEDACO = { x: 52, y: 22, ang: 2.62, k: 0.74 } as const
const talharPedaco: Talhar = (x, y, p) => {
  const [co, si] = [Math.cos(PEDACO.ang) / PEDACO.k, Math.sin(PEDACO.ang) / PEDACO.k]
  const [dx, dy] = [(x - PEDACO.x) * co + (y - PEDACO.y) * si, (y - PEDACO.y) * co - (x - PEDACO.x) * si]
  const z = Math.max(asaAberta(dx + 46, dy - 16), ossoDaAberta(dx + 46, dy - 16))
  const inteiro = dx > -12 + 4 * ruido(dy * 0.3, 7)
  p.z = z <= 0 ? -20 : inteiro ? Math.min(13, 2 + z * 0.36) : -20
  p.tom = 0.02
}
export const montarFeraQuebrada: MontarMovel = naMedida((c, cena) => {
  const { pedra } = c.m
  const tons = tonsDaRuina(pedra)
  porTufo(c, cena, -40, 62, 8, 14)
  porFera(c, cena, daQuebrada)
  const pedaco = esculpir(talharPedaco, [34, -14, 67, 62], luzNaCoisa(c.giro, 0), { passo: 0.75, alto: 14, sombra: 0.4 })
  cena.sombras.push({ forma: pedaco.forma, z: 7, forca: 0.34 })
  porEstatua(c, cena, pedaco, pedra, { escada: escadaDaEstatua(pedra, 1.04), sem: 37 })
  porPedraCaida(c, cena, { x: 52, y: -26, ang: 0.6, pontos: [[-7, -4], [3, -5.4], [7.4, 0], [4, 5], [-6, 4.4]], tons, mat: pedra, sem: 39, alto: 7, chanfro: 1.8 })
  porPedrisco(c, cena, [[48, -38, 9, 6], [44, 64, 7, 4]], tons, 41)
})

// ---------- o leão deitado ----------

const corpoDoLeao = membro(curvo([[0, -47, 15, 11], [0, -35, 18.5, 14], [0, -15, 15.5, 17], [0, 2, 19, 19], [0, 14, 22, 20]]), 0.8)
/** As ancas saem do lombo com um vinco só: soltas dele liam como coxa de frango, e sem ele o bicho virava ovelha. */
const ancasDoLeao = dosDois(volume(17, -34, 13.6, 19.5, 6, 18, 1.3, -0.1))
const espaduasDoLeao = dosDois(volume(12, 2, 8.6, 14, 30, 8, 1.4, 0.24))
const patasDoLeao = dosDois(maiorDe([membro([[29, -30, 8, 3], [32, -13, 7, 3], [31, -4, 7.4, 2]], 0.9), membro([[18, 26, 11, 9], [20, 48, 9.4, 6], [20, 57, 10, 4]], 0.95), volume(20, 60, 11.4, 9.4, 2, 11, 1.9)]))
const raboDoLeao = membro(curvo([[0, -54, 5.4, 8], [14, -64, 5, 5], [32, -63, 4.6, 4], [44, -52, 4.2, 4], [45, -36, 3.8, 4]]), 1)
const tufoDoRabo = membro(curvo([[45, -38, 4, 5], [45, -28, 7, 4], [41, -17, 5.4, 4], [36, -11, 1, 3]]), 1)
const caraDoLeao = maiorDe([
  volume(0, 37, 14.5, 14.5, 41, 11, 1.6),
  membro([[0, 40, 7.4, 45], [0, 51, 7, 42]], 0.8),
  dosDois(volume(4.8, 54, 6.8, 6.6, 37, 9, 1.4)),
])
const focinhoDoLeao = volume(0, 57.5, 4.4, 3, 44, 5)
const orelhasDoLeao = dosDois(volume(14.5, 27, 6, 5.6, 42, 8, 1.6))

/** A juba: três voltas de mechas, cada volta por cima da de fora, com a ponta para a beira. */
const VOLTAS_DA_JUBA = [[34, 17, 0.2, 13], [27, 15, 0.62, 22], [19, 12, 0, 31]] as const
function juba(x: number, y: number): number {
  const dy = (y - 24) * 0.98
  const r = Math.sqrt(x * x + dy * dy)
  if (r > 42) return FORA
  const a = Math.atan2(dy, x) / (2 * PI) + 0.5
  let z = FORA
  for (const [raio, mechas, fora, base] of VOLTAS_DA_JUBA) {
    const m = a * mechas + fora + 0.0075 * r
    const w = Math.abs(m - Math.floor(m) - 0.5) * 2
    const ponta = raio + 5 * (1 - w * w) - 2 + 2 * (hash(Math.floor(m), mechas, 6331) - 0.5)
    const q = r / ponta
    naBeira(r - ponta)
    const alto = base + 14 * (1 - q * q * q) + 3.6 * (1 - w * w * 1.4) * Math.min(1, q * 1.2)
    if (q < 1.25 && alto > z) z = q > 1 ? alto - 90 * (q - 1) : alto
  }
  return z
}
const doLeao: Fera = {
  talhar(x, y, p) {
    const ax = x < 0 ? -x : x
    const pata = patasDoLeao(x, y)
    // Os dedos da pata: dois riscos fundos.
    ganhar(p, pata - (y > 56 ? 3 * Math.exp(-((Math.abs(ax - 20) - 3.6) ** 2) / 0.9) : 0), 0)
    ganhar(p, raboDoLeao(x, y), 0)
    ganhar(p, tufoDoRabo(x, y) + 1.1 * Math.sin(x * 1.4 + y * 0.5), -0.04, DO_OUTRO)
    ganhar(p, juntar(juntar(corpoDoLeao(x, y), ancasDoLeao(x, y), 9), espaduasDoLeao(x, y), 7), 0)
    // A juba é mais escura que o corpo e a cara: da mesma cor, lia como lã.
    ganhar(p, juba(x, y), -0.14, DO_OUTRO)
    ganhar(p, orelhasDoLeao(x, y) - 5 * Math.exp(-((ax - 14.5) ** 2 + (y - 28) ** 2) / 8), 0.06)
    // Os olhos são duas covas curtas com a pálpebra; a boca é o risco entre as bochechas.
    const cova = Math.exp(-((ax - 8.4) ** 2 / 7 + (y - 43.5) ** 2 / 3.4))
    ganhar(p, caraDoLeao(x, y) - 5.5 * cova - (y > 50 ? 2.6 * Math.exp(-(x * x) / 0.9) : 0), 0.09 - 0.34 * cova)
    ganhar(p, focinhoDoLeao(x, y), -0.24)
  },
  meiaLargura: 53,
  sem: 53,
  quinas: [[-40, -40], [-24, -60], [24, -60], [44, -40], [38, 30], [30, 66], [-30, 66], [-38, 30]],
  rachas: [[[14, -44], [8, -36], [12, -28], [6, -18]]],
}
export const montarLeaoDePedra: MontarMovel = naMedida((c, cena) => porFera(c, cena, doLeao))
