/**
 * ESTÁTUA COLOSSAL (22/12/2026, família "Estátuas vistas de cima" do item 16 do goal): a figura enorme de pedra que é o centro
 * do mapa. Quatro desenhos: ajoelhada e de coroa, com a capa aberta sobre três degraus redondos (o desenho base); sentada no
 * trono e quebrada; o guerreiro de braços cruzados sobre o machado; e a que chora, debruçada nos braços sobre um altar.
 *
 * COMO LÊ A 25% DE ZOOM: uma massa clara num pé mais escuro, com a cabeça no meio e a sombra comprida para baixo à direita. O
 * que separa uma da outra é o contorno: a capa aberta nos degraus redondos; o trono quadrado com o braço caído no chão; a
 * barra do machado passando dos dois lados da base; o altar atravessado, com o laço dos braços em cima e os pés descalços atrás.
 *
 * POR QUE É FEITA ASSIM: planos grandes e pouca linha. A figura é um relevo só (`apoioDasEstatuasDeCima`), então a cabeça faz
 * sombra no ombro e o ombro na capa. O corpo é o mais claro, a capa um tom abaixo e o cabelo dois: é isso que separa uma parte
 * da outra em qualquer pedra e em qualquer giro. A frente dela é o pé do desenho, e a luz é a da tela.
 */
import { poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { luzNaCoisa, noTamanho } from './apoioDosLivrosEPapeis'
import { levada } from './apoioDosCaixotes'
import { porPedraCaida, porPedrisco, racha, tonsDaRuina } from './apoioDaRuinaDePedra'
import { porTufo } from './apoioDasTorresECabana'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import {
  contornoNaMalha,
  curvo,
  deCabelo,
  DO_OUTRO,
  doOutroLado,
  escadaDaEstatua,
  esculpir,
  fios,
  fiosDaMecha,
  ganhar,
  juntar,
  juntas,
  laje,
  maiorDe,
  manto,
  membro,
  musgoEm,
  naBeira,
  noMeio,
  PI,
  porEstatua,
  porPedestal,
  porSombraDaEstatua,
  roda,
  sombraDaFigura,
  sulco,
  vincos,
  volume,
  type Altura,
  type No,
  type Talhar,
  type Talhe,
} from './apoioDasEstatuasDeCima'

/** O lado em que ela é desenhada (px do protótipo): 3,6 casas. Noutra pegada o desenho cresce por igual. */
const LADO = 201.6
/** A altura da estátua, em casas: a sombra sai daqui. */
const ALTURA = 2.5
/** A figura é mais clara que a base: é isso que a solta do pé de longe. */
const [CLARO_DA_FIGURA, CLARO_DA_BASE] = [1.06, 0.84]
/** De quantos em quantos px o relevo da figura é medido. */
const MALHA = 1

type Tufo = readonly [x: number, y: number, raio: number]

function porMato(c: ContextoDoMovel, cena: Cena, tufos: readonly Tufo[], sem: number): void {
  tufos.forEach(([x, y, r], i) => porTufo(c, cena, x, y, r, sem + i * 7))
}

const naMedida =
  (desenhar: (c: ContextoDoMovel, cena: Cena) => void): MontarMovel =>
  (c, cena) => {
    cena.corDoPiso = ESCURO_DA_PEDRA
    noTamanho(c, cena, [LADO, LADO], (nova) => desenhar(c, nova))
  }

const par = (nos: readonly No[], rolico?: number): Altura => maiorDe([membro(nos, rolico), membro(doOutroLado(nos), rolico)])
/** Os dois lados de uma parte que só foi dita à direita. */
const dosDois = (f: Altura): Altura => (x, y) => f(x < 0 ? -x : x, y)

/**
 * A mão aberta, de palma para cima, a partir do pulso: `ang` é o rumo dos dedos, `k` o tamanho e `polegar` o lado dele. Os
 * dedos separados são o que mais diz "gente" numa figura vista do alto.
 */
function maoAberta(x: number, y: number, ang: number, k: number, polegar: 1 | -1, base: number): Altura {
  const [co, si] = [Math.cos(ang) * k, Math.sin(ang) * k]
  const em = (a: number, b: number): Ponto => [x + a * co - b * polegar * si, y + a * si + b * polegar * co]
  const dedo = (...nos: readonly (readonly [number, number, number])[]): Altura => membro(curvo(nos.map(([a, b, r]): No => [...em(a, b), r * k, base + 2]), 2), 1.1)
  return maiorDe([
    volume(...em(9, 0), 11 * k, 9.4 * k, base, 7 * k, 1.7, ang),
    dedo([4, 7, 3.3], [12, 13.4, 3], [19, 15.6, 2.1]),
    dedo([15, 6, 3], [25, 8.8, 2.7], [32, 9.6, 1.9]),
    dedo([17, 2, 3.1], [28, 2.6, 2.8], [36.5, 2.2, 2]),
    dedo([16.5, -2.4, 3], [27, -3.8, 2.7], [34.5, -5.4, 1.9]),
    dedo([14.5, -6.4, 2.8], [23, -9.8, 2.5], [29.5, -12.6, 1.8]),
  ])
}

// ---------- ajoelhada, com coroa ----------

/** O meio da cabeça: ela fica atrás do meio da base, porque o colo e os joelhos vão para a frente. */
const CABECA = -11

/** A capa cai dos ombros e se abre no chão dos degraus. As dobras vêm aos pares, com pano liso entre eles: em leque igual, lia como concha. */
const capaAberta = manto(
  0,
  -14,
  [[60, 2], [80, -6], [87, -20], [82, -36], [70, -51], [54, -62], [38, -71], [20, -73], [4, -80], [-14, -76], [-32, -79], [-48, -67], [-66, -58], [-79, -44], [-87, -26], [-82, -8], [-58, 5], [-30, 18], [0, 22], [30, 18]],
  (s) => 4.5 + 24 * Math.pow(1 - s, 1.6),
)
const naCapa = vincos([
  [[-22, -15, 9, 0], [-46, -14, 14, -2.6], [-68, -12, 16, -4], [-96, -9, 16, -4.6]],
  [[-24, -24, 8, 0], [-44, -35, 11, 2.6], [-60, -42, 12, 4], [-86, -56, 12, 4.6]],
  [[-42, -42, 7, 0], [-54, -50, 9, 3], [-74, -68, 10, 4]],
  [[-13, -31, 9, 0], [-25, -50, 14, 3], [-31, -66, 16, 4], [-42, -90, 16, 4.6]],
  [[10, -33, 9, 0], [17, -52, 13, 3], [16, -68, 15, 4], [14, -92, 15, 4.6]],
  [[23, -52, 7, 0], [27, -64, 10, 3], [30, -84, 11, 4]],
  [[21, -25, 9, 0], [40, -38, 14, 3], [54, -49, 16, 4], [74, -68, 16, 4.6]],
  [[26, -14, 9, 0], [50, -18, 13, 2.8], [68, -21, 15, 4], [96, -29, 15, 4.6]],
])
const saia = manto(0, 26, [[38, 10], [47, 30], [48, 50], [36, 64], [18, 69], [2, 75], [-15, 70], [-32, 68], [-47, 54], [-49, 34], [-39, 10], [-20, 0], [0, -4], [20, 0]], (s) => 4 + 18 * (1 - s * s))
const joelhos = dosDois(volume(17, 43, 14, 18, 9, 18, 1.5))
const naSaia = vincos([
  [[-14, 31, 7, 0], [-5, 39, 9, 3.4], [6, 39, 9, 3.4], [15, 30, 7, 0]],
  [[-16, 47, 7, 0], [-5, 56, 9, 3.8], [6, 56, 9, 3.8], [17, 46, 7, 0]],
  [[-21, 55, 6, 0], [-25, 65, 9, -3], [-28, 82, 9, -3.6]],
  [[-1, 62, 6, 0], [-3, 70, 8, -3], [-4, 84, 8, -3.4]],
  [[20, 55, 6, 0], [23, 65, 9, -3], [25, 80, 9, -3.6]],
  [[-32, 26, 7, 0], [-42, 40, 10, -3], [-56, 56, 10, -4]],
  [[32, 24, 7, 0], [42, 37, 10, -2.4], [56, 50, 10, -3.4]],
])
const ombros = membro(curvo([[-30, -8, 12.5, 20], [-16, -14, 14.5, 24], [0, -16, 15.5, 25], [16, -14, 14.5, 24], [30, -8, 12.5, 20]]), 0.75)
const peito = volume(0, 9, 26, 20, 18, 13, 1.7)
const noPeito = vincos([
  [[-20, -6, 6, 0], [-9, 6, 8, 3], [1, 13, 7, 0]],
  [[20, -6, 6, 0], [9, 6, 8, -3], [-1, 13, 7, 0]],
  [[-13, 13, 6, 0], [-10, 23, 8, -2.6], [-12, 34, 7, 0]],
  [[11, 14, 6, 0], [13, 24, 8, -2.6], [11, 34, 7, 0]],
])
/** Os braços abertos: a manga larga, o pulso que sai dela e a mão de palma para cima, já por cima dos degraus. */
const mangas = par(curvo([[28, -8, 12.5, 21], [41, 1, 12, 20], [51, 9, 13, 17], [57, 14, 14, 14]]), 0.8)
const nasMangas = vincos([[[30, -14, 6, 0], [44, -4, 8, 2.8], [64, 6, 9, 3.6]], [[-30, -14, 6, 0], [-44, -4, 8, -2.8], [-64, 6, 9, -3.6]]])
const pulsos = par([[56, 14, 7.4, 17], [67, 22, 6.4, 15]], 0.9)
const maos = dosDois(maoAberta(65, 21, 0.44, 0.72, -1, 14))
/** O cabelo comprido, uma massa só que desce pelas costas por cima da capa e acaba em pontas. Em três mechas separadas lia como folha de abacaxi. */
const cabelo = manto(
  0,
  -44,
  [[13, -20], [20, -34], [23, -50], [21, -64], [15, -76], [8, -69], [3, -82], [-5, -71], [-12, -79], [-20, -66], [-23, -50], [-20, -34], [-13, -20], [0, -14]],
  (s) => 19 + 11 * Math.pow(1 - s, 1.2),
)
const noCabelo = vincos([
  [[-6, -24, 5, 0], [-11, -38, 7, 3], [-7, -55, 8, 3.8], [-13, -88, 8, 4]],
  [[0, -26, 5, 0], [-2, -42, 7, 3], [4, -58, 8, 3.8], [-1, -90, 8, 4]],
  [[7, -24, 5, 0], [9, -38, 7, 3], [14, -54, 8, 3.8], [10, -88, 8, 4]],
])
/** As ondas do cabelo solto: os fios correm da cabeça para as pontas e balançam juntos. */
const ondasDoCabelo = (x: number, y: number): number => 0.3 * (y + 44) + noCabelo(x, y) + fiosDaMecha((x + 3 * Math.sin(y * 0.1)) / 22, 9, 0.9)
const mechasDaFrente = par(curvo([[11, -7, 6, 37], [17, 3, 5.4, 35], [15, 15, 4.2, 33], [18, 26, 1, 29]]), 0.8)
const cabeca = volume(0, CABECA, 14.5, 16.5, 38, 19, 1.4)
const nariz = volume(0, CABECA + 16.4, 3, 4.4, 38, 9)

/** O aro da coroa, fino, e as pontas agudas em volta. Com bolinha na ponta lia como roda de leme; com ponta larga, como flor. */
const PONTAS = 9
const [ARO_DE, ARO_ATE] = [12.6, 16.2]
const COROA: Forma = {
  b: [-25, CABECA - 25, 25, CABECA + 25],
  d(x, y) {
    const dy = y - CABECA
    const r = Math.sqrt(x * x + dy * dy)
    const a = (Math.atan2(dy, x) / PI + 1) * 0.5 * PONTAS
    const f = Math.abs(a - Math.floor(a) - 0.5) * 2
    const ate = f < LARGURA_DA_PONTA ? ARO_ATE + 7.6 * (1 - f / LARGURA_DA_PONTA) : ARO_ATE
    return Math.max((r - ate) * (f < LARGURA_DA_PONTA ? 0.42 : 1), ARO_DE - r)
  },
}
/** Quanto do passo entre duas pontas a base de uma ocupa. */
const LARGURA_DA_PONTA = 0.56
/** O aro é um cordão alto em volta da cabeça, e a ponta cai dele para fora. */
const coroaNoRelevo: Altura = (x, y) => {
  const d = COROA.d(x, y)
  if (d > 4) return -60
  const r = Math.sqrt(x * x + (y - CABECA) * (y - CABECA))
  const q = (r - 14.4) / 1.8
  return (r < ARO_ATE ? 62 + 3 * (1 - q * q) : 62 - 0.5 * (r - ARO_ATE)) - (d > -1.2 ? 1.6 * (d + 1.2) : 0)
}

const talharAjoelhada: Talhar = (x, y, p) => {
  let z = capaAberta(x, y)
  if (z > -20) z += naCapa(x, y)
  let s = saia(x, y)
  if (s > -20) s = juntar(s, joelhos(x, y), 10) + naSaia(x, y)
  // A capa fica um tom abaixo do corpo: com tudo da mesma cor, no mármore e girada ela virava uma flor.
  p.tom = s > z ? -0.02 : -0.13
  if (s > z) z = s
  const torso = juntar(ombros(x, y), peito(x, y), 8)
  if (torso > z) p.tom = 0.02
  if (torso > z - 5) z = juntar(z, torso + noPeito(x, y), 5)
  p.z = z
  ganhar(p, pulsos(x, y), 0.08)
  ganhar(p, maos(x, y), 0.08)
  const m = mangas(x, y)
  if (m > p.z - 4) ganhar(p, juntar(p.z, m + nasMangas(x, y), 3), 0.03)
  const solto = cabelo(x, y)
  if (solto > -10) ganhar(p, solto + ondasDoCabelo(x, y), -0.08, DO_OUTRO)
  ganhar(p, mechasDaFrente(x, y), -0.04, DO_OUTRO)
  const h = cabeca(x, y)
  if (h > p.z) {
    // O alto da cabeça é cabelo repartido no meio; a testa e a ponta do nariz são pele.
    const pele = y > CABECA + 11 + 0.02 * x * x
    const doRepartido = Math.min(1, Math.abs(x) * 0.5)
    ganhar(p, h + (pele ? 0 : 1.6 * doRepartido + fiosDaMecha(Math.atan2(Math.abs(x) + 2, y - CABECA + 22) * 1.9, 6, 1.2)), pele ? 0.1 : -0.08, pele ? -1 : DO_OUTRO)
  }
  ganhar(p, nariz(x, y), 0.12)
  ganhar(p, coroaNoRelevo(x, y), 0.16)
}

const DEGRAUS_REDONDOS = [12, 24]

const desenharAjoelhada = (c: ContextoDoMovel, cena: Cena): void => {
  const { pedra } = c.m
  const luz = luzNaCoisa(c.giro, 0)
  const tons = tonsDaRuina(pedra)
  const base = roda(0, 0, 98.5)
  const e = esculpir(talharAjoelhada, [-91, -84, 91, 78], luz, { passo: MALHA, alto: 58 })
  porMato(c, cena, [[-80, 60, 11], [67, 74, 9], [-91, -36, 8]], 31)
  porPedestal(c, cena, {
    forma: base,
    degraus: DEGRAUS_REDONDOS,
    alto: 7,
    m: pedra,
    escada: escadaDaEstatua(pedra, CLARO_DA_BASE),
    sem: 11,
    riscos: [
      ...juntas(raios(98.5, 86.5, [0.42, 1.1, 1.92, 2.75, 3.5, 4.4, 5.3], 0.04), luz, tons),
      ...juntas(raios(86.5, 74.5, [0.12, 0.82, 1.5, 2.3, 3.1, 5.9], -0.05), luz, tons),
      ...juntas(raios(74.5, 40, [0.5, 1.22, 1.95, 2.62], 0.03), luz, tons),
      racha([[-44, 92], [-41, 80], [-47, 70], [-43, 58]], luz, tons, 0.55),
      racha([[92, 28], [82, 25], [74, 31], [66, 27]], luz, tons, 0.5),
      musgoEm([[-62, 66, 20], [-82, 44, 14], [68, 60, 15], [88, -26, 14], [-20, 90, 13]], 3),
      sombraDaFigura(e.tapa(6), 0.5),
    ],
  })
  porEstatua(c, cena, e, pedra, {
    escada: escadaDaEstatua(pedra, CLARO_DA_FIGURA),
    outra: deCabelo(escadaDaEstatua(pedra, CLARO_DA_FIGURA)),
    sem: 23,
    riscos: [racha([[-66, -36], [-56, -32], [-50, -22], [-42, -21]], luz, tons, 0.5), racha([[34, 50], [28, 42], [31, 34]], luz, tons, 0.45)],
  })
  // A coroa é a mesma do relevo, medida mais fino: a ponta miúda não aguenta a malha da figura inteira.
  const aro = esculpir((x, y, p) => { p.z = coroaNoRelevo(x, y) - 55 }, COROA.b, luz, { passo: 0.6, alto: 8, vinco: 0.4, clareia: 0 })
  porEstatua(c, cena, aro, pedra, { escada: escadaDaEstatua(pedra, 1.12), sem: 29 })
  porSombraDaEstatua(c, cena, base, 20, volta(0, -2, 74, 70, 14), ALTURA * c.g, 0.26)
}

/** Os pontos de uma elipse, para a sombra arrastada. */
function volta(cx: number, cy: number, rx: number, ry: number, n: number): Ponto[] {
  return Array.from({ length: n }, (_, i): Ponto => [cx + Math.cos((i * 2 * PI) / n) * rx, cy + Math.sin((i * 2 * PI) / n) * ry])
}

/** As juntas de um degrau redondo: traços do raio de fora ao de dentro, cada um um nada torto. */
function raios(fora: number, dentro: number, angulos: readonly number[], torto: number): Ponto[][] {
  return angulos.map((a, i): Ponto[] => {
    const b = a + (i % 2 ? torto : -torto)
    return [[Math.cos(a) * fora, Math.sin(a) * fora], [Math.cos(b) * dentro, Math.sin(b) * dentro]]
  })
}

export const montarEstatuaColossal: MontarMovel = naMedida(desenharAjoelhada)

// ---------- sentada e quebrada ----------

/** O meio do trono: ele fica para a direita, porque o braço que caiu precisa de chão. */
const T = 15

const assento = laje(noMeio(T, -6, 48, 50, 3), 16, 3)
/** O espaldar com o canto que caiu. */
const espaldar = laje(poligono([[T - 55, -82], [T + 24, -82], [T + 31, -76], [T + 40, -79], [T + 48, -70], [T + 55, -68], [T + 55, -58], [T - 55, -58]]), 60, 3)
const bracosDoTrono = maiorDe([
  laje(noMeio(T - 47, -14, 9.5, 42, 2.5), 32, 2.5),
  laje(noMeio(T + 47, -14, 9.5, 42, 2.5), 32, 2.5),
  volume(T - 47, 27, 11, 8.5, 25, 10, 2),
  volume(T + 47, 27, 11, 8.5, 25, 10, 2),
])
const ombrosDaSentada = membro(curvo([[T - 32, -34, 13, 26], [T - 17, -39, 16, 29], [T, -40, 17, 30], [T + 17, -39, 16, 29], [T + 34, -33, 13.5, 26]]), 0.8)
const barriga = volume(T, -18, 30, 27, 22, 14, 1.7)
/** O manto cruza o peito do ombro inteiro para o quadril do outro lado. */
const mantoDaSentada = vincos([
  [[T + 24, -52, 9, 0], [T + 6, -36, 13, -3], [T - 14, -22, 14, -4], [T - 34, -4, 13, -3]],
  [[T + 34, -36, 9, 0], [T + 17, -19, 13, -3], [T - 2, -6, 14, -4], [T - 26, 8, 12, -2]],
  [[T + 35, -18, 8, 0], [T + 21, -4, 11, -3], [T + 4, 5, 11, -1]],
])
const coxas = maiorDe([
  membro(curvo([[T - 15, -12, 16, 17], [T - 19, 14, 16.5, 19], [T - 19, 40, 15, 18]]), 0.85),
  membro(curvo([[T + 15, -12, 16, 17], [T + 19, 13, 16.5, 19], [T + 20, 37, 15, 18]]), 0.85),
])
const colo = volume(T, 16, 33, 41, 14, 9, 2)
/** O pano do colo pende entre as duas coxas. */
const noColo = vincos([
  [[T - 30, 6, 9, 0], [T - 10, 19, 11, 3.6], [T + 10, 19, 11, 3.6], [T + 30, 5, 9, 0]],
  [[T - 30, 24, 9, 0], [T - 9, 36, 11, 4.2], [T + 9, 35, 11, 4.2], [T + 31, 21, 9, 0]],
  [[T - 27, 42, 7, 0], [T - 8, 52, 9, 4], [T + 9, 51, 9, 4], [T + 30, 37, 7, 0]],
])
const barra = manto(T, 46, [[T + 36, 36], [T + 38, 52], [T + 27, 62], [T + 13, 65], [T + 2, 70], [T - 9, 66], [T - 24, 65], [T - 37, 54], [T - 36, 36], [T, 28]], (s) => 4 + 13 * (1 - s * s))
const naBarra = vincos([
  [[T - 1, 54, 6, 0], [T - 2, 62, 9, -4], [T - 4, 78, 9, -4]],
  [[T - 14, 54, 6, 0], [T - 13, 61, 7, -3.4], [T - 15, 74, 7, -3.4]],
  [[T + 11, 53, 6, 0], [T + 12, 60, 8, -3.4], [T + 11, 74, 8, -3.4]],
  [[T - 28, 48, 6, 0], [T - 33, 58, 7, -3], [T - 40, 70, 7, -3]],
  [[T + 29, 46, 6, 0], [T + 33, 56, 8, -3], [T + 38, 68, 8, -3]],
])
const pes = maiorDe([membro([[T - 20, 58, 9.5, 6], [T - 21, 76, 8.4, 3]], 0.85), membro([[T + 21, 56, 9.5, 6], [T + 23, 74, 8.4, 3]], 0.85)])
/** O braço inteiro deita no braço do trono, com os dedos por cima da ponta. */
const bracoInteiro = membro(curvo([[T + 38, -31, 14, 28], [T + 47, -12, 11, 32], [T + 47, 10, 8.6, 33], [T + 47, 22, 7.4, 34]]), 0.9)
const dedosDoTrono = maiorDe([-6.6, -2.2, 2.2, 6.6].map((d) => membro([[T + 47 + d * 0.8, 24, 2.7, 37], [T + 47 + d, 33, 2.5, 33], [T + 47 + d, 38, 1.8, 26]])))
const TOCO: Ponto = [T - 44, -30]
const tocoDoBraco = membro([[T - 32, -34, 14, 27], [TOCO[0], TOCO[1], 13, 25]], 0.75)
/** A cabeça baixa: a nuca e o cabelo aparecem, o rosto olha para o colo. */
const cabecaBaixa = volume(T - 1, -17, 17.5, 20, 42, 20, 1.4)
const narizBaixo = volume(T - 3, 4, 3.8, 4.6, 42, 9)

const talharSentada: Talhar = (x, y, p) => {
  ganhar(p, Math.max(assento(x, y), bracosDoTrono(x, y)), -0.1)
  // Os dedos do pé: só na ponta.
  ganhar(p, pes(x, y) - (y > 74 ? 1.8 * Math.exp(-(((x - T - (x > T ? 23 : -21)) % 5) ** 2) / 0.8) : 0), 0.06)
  const doColo = noColo(x, y)
  ganhar(p, barra(x, y) + naBarra(x, y), 0)
  ganhar(p, colo(x, y) + doColo, 0)
  const coxa = coxas(x, y)
  if (coxa > p.z - 6) ganhar(p, juntar(p.z, coxa + doColo, 6), 0)
  const peitoral = juntar(juntar(barriga(x, y), ombrosDaSentada(x, y), 8), tocoDoBraco(x, y), 3)
  if (peitoral > p.z) {
    // No toco, a pedra partida é áspera e clara.
    const quebra = Math.hypot(x - TOCO[0] + 4, y - TOCO[1]) < 12
    ganhar(p, peitoral + (quebra ? 5 * ruido(x * 0.42, y * 0.42) : mantoDaSentada(x, y)), quebra ? 0.17 : 0)
  }
  ganhar(p, bracoInteiro(x, y), 0.04)
  ganhar(p, dedosDoTrono(x, y), 0.08)
  const h = cabecaBaixa(x, y)
  if (h > p.z) {
    const [dx, dy] = [x - T + 1, y + 24]
    // O cabelo sai do alto da nuca e desce para a testa: poucas mechas, que não chegam a ser um ouriço.
    ganhar(p, h + fiosDaMecha(Math.atan2(dx, dy + 14) * 1.5 + 0.2 * Math.sin(dy * 0.25), 6, 1.3), 0, DO_OUTRO)
  }
  ganhar(p, narizBaixo(x, y), 0.1)
  const quebrado = x > T + 23
  ganhar(p, espaldar(x, y) + (quebrado ? 6 * ruido(x * 0.2, y * 0.2) - 10 : 0), quebrado ? 0.1 : -0.07)
}

/** O braço no chão, do cotovelo partido à mão aberta. */
const bracoCaido = maiorDe([membro(curvo([[-83.6, -2, 12.5, 4], [-84.6, 18, 11.5, 4], [-79, 42, 8.4, 4]]), 0.95), maoAberta(-77, 43, 1.52, 1.34, 1, 2)])
const talharBraco: Talhar = (x, y, p) => {
  const z = bracoCaido(x, y)
  const quebra = y < -3 + 4 * ruido(x * 0.5, 3)
  // A palma é funda no meio: é o que diz que a mão está aberta para cima.
  const palma = Math.exp(-(((x + 75.6) * (x + 75.6)) / 34 + ((y - 57) * (y - 57)) / 44))
  p.z = quebra ? Math.min(z, 6 + 6 * ruido(x * 0.4, y * 0.4)) : z - 5 * palma
  p.tom = quebra ? 0.2 : 0.03
}

const desenharSentada = (c: ContextoDoMovel, cena: Cena): void => {
  const { pedra } = c.m
  const luz = luzNaCoisa(c.giro, 0)
  const tons = tonsDaRuina(pedra)
  const base = contornoNaMalha(poligono([[T - 68, -91], [T + 74, -91], [T + 82, -83], [T + 82, 84], [T + 74, 92], [T - 38, 91], [T - 46, 82], [T - 58, 79], [T - 68, 64]]))
  const e = esculpir(talharSentada, [T - 62, -88, T + 62, 88], luz, { passo: MALHA, alto: 60 })
  const caido = esculpir(talharBraco, [-100, -16, -50, 98], luz, { passo: 0.8, alto: 18, sombra: 0.42 })
  const figura = escadaDaEstatua(pedra, CLARO_DA_FIGURA)
  porMato(c, cena, [[-54, -76, 10], [88, 87, 9], [-40, 88, 8]], 77)
  porPedestal(c, cena, {
    forma: base,
    degraus: [10],
    alto: 9,
    m: pedra,
    escada: escadaDaEstatua(pedra, CLARO_DA_BASE),
    sem: 41,
    riscos: [
      ...juntas([[[T - 68, -30], [T - 52, -29]], [[T - 68, 30], [T - 40, 31]], [[T + 82, -22], [T + 60, -21]], [[T + 82, 36], [T + 50, 35]], [[T + 4, 92], [T + 3, 70]], [[T + 46, 92], [T + 47, 62]]], luz, tons),
      racha([[T + 82, 62], [T + 66, 58], [T + 58, 66], [T + 44, 62], [T + 36, 70]], luz, tons, 0.7),
      musgoEm([[T - 58, 60, 18], [T + 72, 76, 20], [T - 58, -74, 18], [T + 72, -30, 12]], 8),
      sombraDaFigura(e.tapa(5), 0.52),
      sombraDaFigura(caido.tapa(-6), 0.4),
    ],
  })
  cena.sombras.push({ forma: caido.forma, z: 9, forca: 0.34 })
  porEstatua(c, cena, caido, pedra, { escada: figura, sem: 47, riscos: [racha([[-90, 20], [-84, 24], [-80, 21], [-74, 26]], luz, tons, 0.5)] })
  porEstatua(c, cena, e, pedra, {
    escada: figura,
    outra: deCabelo(figura),
    sem: 43,
    riscos: [
      racha([[T + 44, -42], [T + 32, -37], [T + 25, -25], [T + 17, -21]], luz, tons, 0.62),
      racha([[T - 36, 30], [T - 26, 26], [T - 18, 32], [T - 7, 27]], luz, tons, 0.55),
      musgoEm([[T - 47, 6, 13], [T - 30, -72, 15], [T + 52, 20, 9]], 12, 0.6),
    ],
  })
  const caidas: readonly (readonly [number, number, number, number, number, number])[] = [[T + 72, -64, 8.5, 6.5, 0.5, 9], [T + 64, -42, 5, 4, -0.4, 6], [-60, 22, 5.4, 4.6, 0.9, 6]]
  caidas.forEach(([x, y, a, b, ang, alto], i) =>
    porPedraCaida(c, cena, { x, y, ang, pontos: [[-a, -b * 0.8], [a * 0.5, -b], [a, -b * 0.1], [a * 0.7, b], [-a * 0.8, b * 0.9]], tons, mat: pedra, sem: 61 + i, alto, chanfro: 1.9 }),
  )
  porPedrisco(c, cena, [[T + 68, -53, 10, 7], [-64, -8, 9, 6]], tons, 19)
  porSombraDaEstatua(c, cena, base, 16, [[T - 55, -80], [T + 55, -72], [T + 57, 34], [T + 34, 62], [T - 34, 62], [T - 57, 34]], ALTURA * c.g, 0.26)
}

export const montarColossoSentado: MontarMovel = naMedida(desenharSentada)

// ---------- o guerreiro, com machado ----------

/** A capa comprida, que cai reta dos ombros e arrasta atrás, com a barra passando um nada da base. */
const capaCurta = manto(
  0,
  -24,
  [[45, -12], [53, -34], [55, -56], [54, -76], [39, -80], [25, -74], [8, -83], [-9, -76], [-25, -84], [-40, -77], [-55, -80], [-57, -56], [-52, -34], [-45, -12], [-22, 0], [22, 0]],
  (s) => 4.5 + 25 * Math.pow(1 - s, 1.3),
)
const naCapaCurta = vincos([
  [[-31, -22, 9, 0], [-36, -44, 13, 3], [-38, -64, 14, 4], [-43, -94, 14, 4.8]],
  [[-15, -28, 9, 0], [-18, -50, 12, 3], [-15, -68, 13, 4], [-20, -96, 13, 4.8]],
  [[3, -30, 9, 0], [1, -52, 12, 3], [5, -70, 13, 3.8], [2, -96, 13, 4.4]],
  [[19, -28, 9, 0], [23, -50, 12, 3], [20, -68, 13, 4], [26, -94, 13, 4.8]],
  [[34, -20, 9, 0], [39, -42, 12, 3], [39, -62, 13, 4], [47, -92, 13, 4.8]],
])
const tronco = volume(0, 12, 37, 27, 20, 18, 1.9)
const saiote = volume(0, 40, 34, 21, 7, 15, 1.5)
const botas = dosDois(maiorDe([membro([[18, 46, 11.5, 6], [20, 62, 10, 4]], 0.85), volume(21, 69, 9.6, 12, 2, 11, 1.9)]))

/** O antebraço, do cotovelo ao punho, com a braçadeira no meio: os dois se cruzam em X na frente do peito. */
interface Antebraco {
  readonly forma: Altura
  readonly punho: Altura
  readonly de: Ponto
  readonly rumo: Ponto
}
function antebraco(de: Ponto, ate: Ponto, base: number): Antebraco {
  const [dx, dy] = [ate[0] - de[0], ate[1] - de[1]]
  const l = Math.hypot(dx, dy)
  const rumo: Ponto = [dx / l, dy / l]
  return {
    forma: membro([[de[0], de[1], 12, base], [de[0] + dx * 0.4, de[1] + dy * 0.4, 11, base + 3], [ate[0], ate[1], 7.4, base + 5]], 0.9),
    punho: volume(ate[0] + rumo[0] * 5, ate[1] + rumo[1] * 5, 10, 9, base + 7, 10, 1.9),
    de,
    rumo,
  }
}
const DE_CIMA = antebraco([46, 15], [-18, 46], 27)
const DE_BAIXO = antebraco([-46, 15], [18, 49], 20)
/** Onde fica a braçadeira, em px a partir do cotovelo. */
const [BRACADEIRA_DE, BRACADEIRA_ATE] = [28, 55]

function porAntebraco(x: number, y: number, p: Talhe, a: Antebraco): void {
  const z = a.forma(x, y)
  if (z > p.z - 2) {
    const s = (x - a.de[0]) * a.rumo[0] + (y - a.de[1]) * a.rumo[1]
    const naChapa = s > BRACADEIRA_DE && s < BRACADEIRA_ATE
    const cinta = naChapa && (s < BRACADEIRA_DE + 3 || s > BRACADEIRA_ATE - 3)
    ganhar(p, z + (naChapa ? (cinta ? 3.2 : 1.9) : 0), naChapa ? 0.1 : 0)
  }
  // Os quatro dedos fecham por cima do cabo.
  const punho = a.punho(x, y)
  if (punho > p.z) ganhar(p, punho + fios(x + 80, 4.6, 1.5), 0.04)
}

const elmo = volume(0, 0, 17.5, 20.5, 45, 19, 1.5)
/** O penacho do elmo: uma escova da testa à nuca, que cai nas costas. */
const penacho = membro([[0, 15, 3.4, 60], [0, 0, 4.8, 64], [0, -18, 5.4, 56], [1, -34, 5, 38], [-1, -47, 1, 28]], 1)

/** A ombreira de lâminas: cada uma por cima da de fora, com a beira viva. */
function ombreira(x: number, y: number): number {
  const u = (Math.abs(x) - 42) / 21
  const v = (y + 2) / 23
  const q = u * u + v * v
  if (q > 1.6) return -60
  const d = (Math.sqrt(q) - 1) * 22
  naBeira(d)
  if (d > 0) return 25 - 7 * d
  return 25 + 15 * (1 - q) + (q < 0.76 ? 3 : 0) + (q < 0.46 ? 3 : 0) + (q < 0.17 ? 3 : 0)
}

/** O machado, deitado de través na frente dele e preso nos dois punhos: o cabo passa da base dos dois lados. */
const MACHADO = { y: 53, ang: 0.1, alto: 27 } as const
const [CO_DO_MACHADO, SI_DO_MACHADO] = [Math.cos(MACHADO.ang), Math.sin(MACHADO.ang)]
const LAMINA = poligono([
  [-62, -6], [-59, -13], [-56, -22], [-55, -31], [-63, -34], [-74, -36], [-85, -34], [-96, -29], [-92, -20], [-88, -12], [-86, -6],
  [-86, 6], [-88, 12], [-92, 20], [-96, 29], [-85, 34], [-74, 36], [-63, 34], [-55, 31], [-56, 22], [-59, 13], [-62, 6],
])
function machado(x: number, y: number, p: Talhe): void {
  const a = x * CO_DO_MACHADO + (y - MACHADO.y) * SI_DO_MACHADO
  const b = (y - MACHADO.y) * CO_DO_MACHADO - x * SI_DO_MACHADO
  if (b > 40 || b < -40) return
  if (a < -50) {
    // A lâmina é grossa no meio e fina no gume, que é a beira de cima e a de baixo.
    const d = LAMINA.d(a, b)
    naBeira(d)
    if (d < 4) ganhar(p, MACHADO.alto - 4 + (d < 0 ? Math.min(8, -d * 1.1) : -12 * d), 0.1)
  }
  if (b > 7 || b < -7 || a < -99 || a > 99) return
  // O cabo roliço, com cintas, o olho da lâmina e o botão na ponta.
  const cinta = Math.abs(a - 58) < 2.4 || Math.abs(a - 66) < 1.6 || Math.abs(a + 44) < 2.4
  const r = a > 92 ? 5.6 - Math.max(0, a - 95) : a < -88 ? 4.6 - Math.max(0, -a - 90) * 0.5 : a < -58 ? 6 : cinta ? 4.9 : 4
  if (r < 0.4) return
  const q = (b * b) / (r * r)
  naBeira((Math.abs(b) / r - 1) * r)
  if (q < 1.9) ganhar(p, MACHADO.alto + 5 * (1 - q) + (a < -58 && a > -88 ? 5 : 0), cinta || a > 92 ? 0.12 : -0.05)
}

const talharGuerreiro: Talhar = (x, y, p) => {
  const capa = capaCurta(x, y)
  ganhar(p, capa > -20 ? capa + naCapaCurta(x, y) : capa, -0.12)
  ganhar(p, botas(x, y) - (y > 66 && y < 69 ? 1.4 : 0), 0)
  ganhar(p, saiote(x, y) + fios(x + 60, 8.4, 2.2), -0.04)
  // O peitoral tem uma quina no meio, de cima a baixo.
  ganhar(p, tronco(x, y) + 2 * Math.exp(-(x * x) / 14), 0)
  // A gola de pele: tufos finos e desiguais em volta do pescoço, por cima da capa. Gomos largos e iguais liam como flor.
  const r = Math.sqrt(x * x + 1.17 * (y + 2) * (y + 2))
  if (r < 34) {
    const a = Math.atan2(y + 2, x)
    const torta = 3 * ruido(a * 2.6 + 9, 4)
    const q = (r - 21 - torta) / (8 + 2.6 * ruido(a * 9, 7))
    ganhar(p, 40 + 7 * (1 - q * q) + 1.7 * fios(a * 7 + r * 0.05 + 1.6 * ruido(a * 4 + 5, r * 0.12) + 60, 1, 1), -0.14, DO_OUTRO)
  }
  ganhar(p, ombreira(x, y), 0.02)
  machado(x, y, p)
  porAntebraco(x, y, p, DE_BAIXO)
  porAntebraco(x, y, p, DE_CIMA)
  // A borda do elmo é uma cinta mais alta em toda a volta, e na frente ela se fecha em bico entre os olhos.
  const q = (x / 17.5) ** 2 + (y / 20.5) ** 2
  ganhar(p, elmo(x, y) + (q > 0.68 ? 2.4 : 0), -0.02)
  ganhar(p, penacho(x, y) + fios(y + 100, 3.6, 1.1), 0.13)
}

const desenharGuerreiro = (c: ContextoDoMovel, cena: Cena): void => {
  const { pedra } = c.m
  const luz = luzNaCoisa(c.giro, 0)
  const tons = tonsDaRuina(pedra)
  const base = contornoNaMalha(poligono([[-56, -80], [56, -80], [75, -61], [75, 66], [58, 83], [-58, 83], [-75, 66], [-75, -61]]))
  const e = esculpir(talharGuerreiro, [-99, -88, 99, 84], luz, { passo: MALHA, alto: 66 })
  porMato(c, cena, [[73, -72, 9], [65, 82, 9], [-66, -74, 8]], 53)
  porPedestal(c, cena, {
    forma: base,
    degraus: [10],
    alto: 9,
    m: pedra,
    escada: escadaDaEstatua(pedra, CLARO_DA_BASE),
    sem: 71,
    riscos: [
      ...juntas([[[-75, -10], [-64, -10]], [[75, -8], [64, -9]], [[-20, 83], [-19, 71]], [[34, 83], [35, 71]]], luz, tons),
      racha([[75, 34], [64, 38], [56, 32], [46, 40], [38, 37]], luz, tons, 0.62),
      musgoEm([[-62, 66, 18], [64, 68, 16], [62, -64, 17], [-70, -30, 12]], 21),
      sombraDaFigura(e.tapa(6), 0.5),
    ],
  })
  porEstatua(c, cena, e, pedra, {
    escada: escadaDaEstatua(pedra, CLARO_DA_FIGURA),
    outra: deCabelo(escadaDaEstatua(pedra, CLARO_DA_FIGURA)),
    sem: 73,
    riscos: [racha([[-60, -14], [-50, -10], [-45, 0], [-37, 3]], luz, tons, 0.55), racha([[-60, 22], [-66, 30], [-73, 29]], luz, tons, 0.5)],
  })
  porSombraDaEstatua(c, cena, base, 16, [[-58, -40], [-30, -68], [30, -68], [58, -40], [62, 24], [28, 66], [-28, 66], [-62, 24]], ALTURA * c.g, 0.26)
  // A ponta do cabo e a lâmina passam da base: a sombra delas cai no chão, longe.
  cena.sombras.push({ forma: levada(LAMINA, { x: 0, y: MACHADO.y, ang: MACHADO.ang }), z: 34, forca: 0.3, suave: 2.2 })
}

export const montarColossoGuerreiro: MontarMovel = naMedida(desenharGuerreiro)

// ---------- debruçada nos braços ----------

const ALTAR = 50
const altar = laje(noMeio(0, ALTAR, 74, 30, 3), 27, 3)
/**
 * Ajoelhada diante do altar: a saia acompanha o quadril e as pernas dobradas, e os pés descalços aparecem na ponta. Aberta em
 * roda, sem pé nenhum, a saia lia como chapéu de cozinheiro.
 */
const vestido = manto(
  0,
  -36,
  [[17, -4], [29, -14], [35, -30], [35, -46], [44, -56], [50, -67], [38, -71], [27, -66], [16, -71], [5, -66], [-7, -72], [-18, -67], [-29, -72], [-38, -66], [-35, -48], [-35, -30], [-29, -14], [-17, -4], [0, -2]],
  (s) => 5 + 19 * Math.pow(1 - s, 0.9),
)
const noVestido = vincos([
  [[1, -30, 6, 0], [-1, -44, 8, 4], [1, -58, 9, 5.4], [-1, -84, 9, 5.6]],
  [[-13, -20, 7, 0], [-20, -36, 9, 2.8], [-21, -54, 10, 4], [-24, -84, 10, 4.6]],
  [[-24, -14, 7, 0], [-32, -28, 9, -2.8], [-40, -44, 10, -4], [-48, -62, 10, -4]],
  [[14, -20, 7, 0], [21, -36, 9, 2.8], [21, -52, 10, 4], [27, -84, 10, 4.6]],
  [[25, -14, 7, 0], [32, -30, 9, 2.8], [36, -48, 10, 4], [54, -76, 10, 4.4]],
])
/** As pernas dobradas debaixo do pano, do quadril aos calcanhares. */
const pernasDobradas = dosDois(membro([[13, -32, 13, 11], [14, -62, 9.6, 6]], 0.8))
const quadril = volume(0, -20, 28, 17, 14, 18, 1.4)
/** Os pés descalços, de sola para cima, com os dedos apoiados no chão. */
const solas = dosDois(
  maiorDe([
    membro(curvo([[12.6, -64, 6.2, 5], [12.2, -73, 5.6, 4], [13.4, -82, 7, 3]]), 1),
    membro([[8.8, -86, 3, 3], [8.8, -90.4, 2.7, 2]]),
    membro([[13.2, -87, 2.4, 3], [13.4, -91, 2.1, 2]]),
    membro([[17, -85.6, 2.3, 3], [17.6, -89.4, 2, 2]]),
    membro([[20, -83.4, 2.1, 3], [21, -86.4, 1.8, 2]]),
  ]),
)
const costas = membro(curvo([[0, -14, 18.5, 18], [0, -2, 17, 21], [0, 11, 21.5, 24], [0, 20, 23, 26]]), 0.8)
const ombrosDaDebrucada = volume(0, 20, 38, 14, 25, 14, 1.8)
/** As omoplatas e o rego da espinha: é o que diz que ali há costas, e não um pano. */
const omoplatas = dosDois(volume(13, 9, 9, 13, 31, 8, 1.4, 0.32))
const espinha = (x: number, y: number): number => (y > -8 && y < 26 ? 2.6 * Math.exp(-(x * x) / 4) * Math.min(1, (y + 8) / 8, (26 - y) / 8) : 0)
/** A faixa da cintura, com a borda viva dos dois lados. */
const cinto: Altura = (x, y) => (Math.abs(y + 7 - 0.012 * x * x) < 3.4 ? 2.6 : 0)
/** Os braços cruzados em cima do altar, um antebraço por cima do outro, com a mão de cada um perto do cotovelo do outro. */
const bracoDeBaixo = membro(curvo([[33, 20, 12, 26], [51, 38, 11, 25], [38, 58, 9.4, 25], [6, 66, 8, 25], [-14, 68, 7, 25]]), 0.9)
const bracoDeCima = membro(curvo([[-33, 20, 12, 26], [-52, 37, 11, 26], [-40, 56, 9.6, 28], [-10, 62, 8.4, 31], [12, 66, 7, 32]]), 0.9)
const dedosDaDebrucada = maiorDe([-4.4, -1.5, 1.4, 4.2].map((d) => membro([[14, 66.4 + d, 2.4, 35], [23, 68 + d * 1.25, 2.1, 33], [28 - Math.abs(d), 69.4 + d * 1.3, 1.6, 30]])))
/** A cabeça deitada de lado nos braços, com o rosto para a esquerda. */
const cabecaDeitada = volume(-1, 45, 17, 16, 39, 15, 1.4)
const perfil = maiorDe([membro([[-14.6, 41, 3.4, 40], [-18.4, 46.4, 2.6, 40]], 1), volume(-15, 51.4, 3.6, 2.8, 40, 6), volume(-11.4, 56, 5, 4.4, 39, 7)])
const orelhaDaDebrucada = volume(1, 47, 3.6, 5.2, 53, 5, 1.6, 0.3)
/** O cabelo escorre da cabeça por cima de um braço e cai da beira do altar. */
const cabeloDerramado = manto(
  18,
  54,
  [[-2, 31], [12, 26], [27, 30], [37, 41], [39, 55], [38, 69], [42, 80], [38, 90], [31, 87], [25, 92], [18, 87], [12, 88], [7, 77], [2, 66], [-3, 52]],
  (s) => 37 + 9 * (1 - s * s),
)
const noCabeloDerramado = vincos([
  [[4, 36, 6, 0], [22, 40, 8, -2], [29, 54, 9, -2.8], [27, 68, 9, -2.8], [33, 98, 9, -2.8]],
  [[4, 52, 6, 0], [12, 58, 8, -2], [17, 70, 9, -2.8], [14, 82, 9, -2.8], [18, 98, 9, -2.8]],
])
/** Os fios vão da cabeça para a beira do altar e balançam juntos: retos e fundos, liam como os dedos de uma garra. */
const fiosDerramados = (x: number, y: number): number => fiosDaMecha((x - 0.3 * y + 2.6 * Math.sin(y * 0.16)) / 20, 9, 0.8)

const talharDebrucada: Talhar = (x, y, p) => {
  let z = altar(x, y)
  p.tom = -0.16
  // A moldura do altar: um sulco a 7 px da beira.
  const beira = Math.max(Math.abs(x) - 74, Math.abs(y - ALTAR) - 30)
  if (beira > -8.4 && beira < -5.6) z -= 1.8
  const sola = solas(x, y)
  if (sola > z) {
    z = sola
    p.tom = 0.1
  }
  let v = vestido(x, y)
  if (v > -20) v = juntar(juntar(v, pernasDobradas(x, y), 8), quadril(x, y), 9) + noVestido(x, y)
  if (v > z) {
    z = v
    p.tom = -0.06
  }
  const corpo = juntar(juntar(costas(x, y), ombrosDaDebrucada(x, y), 9), omoplatas(x, y), 5) - espinha(x, y)
  if (corpo > z - 5) {
    z = juntar(z, corpo, 5) + cinto(x, y)
    p.tom = 0.02
  }
  const baixo = bracoDeBaixo(x, y)
  if (baixo > z) {
    z = baixo
    p.tom = 0.03
  }
  const cima = Math.max(bracoDeCima(x, y), dedosDaDebrucada(x, y))
  if (cima > z) {
    z = cima
    p.tom = 0.07
  }
  const c = cabeloDerramado(x, y)
  if (c > z) {
    // Passado o altar, o cabelo pende: a ponta fica mais baixa que a beira.
    z = c + noCabeloDerramado(x, y) - (y > 76 ? 0.8 * (y - 76) : 0) + fiosDerramados(x, y)
    p.tom = -0.08
    p.outro = DO_OUTRO
  }
  const h = cabecaDeitada(x, y)
  if (h > z) {
    const rosto = x < -4 - 0.014 * (y - 45) * (y - 45)
    z = h + (rosto ? 0 : 1.4 + fiosDaMecha(((y - 42) * 0.9 - (x - 4) * 0.4) / 16, 6, 1))
    p.tom = rosto ? 0.12 : -0.08
    p.outro = rosto ? -1 : DO_OUTRO
  }
  const f = perfil(x, y)
  if (f > z) {
    z = juntar(z, f, 2)
    p.tom = 0.12
    p.outro = -1
  }
  const o = orelhaDaDebrucada(x, y)
  if (o > z) {
    z = o
    p.tom = 0.1
    p.outro = -1
  }
  p.z = z
}

const desenharDebrucada = (c: ContextoDoMovel, cena: Cena): void => {
  const { pedra } = c.m
  const luz = luzNaCoisa(c.giro, 0)
  const tons = tonsDaRuina(pedra)
  const base = contornoNaMalha(poligono([[-60, -98], [60, -98], [88, -70], [88, 97], [-88, 97], [-88, -70]]))
  const e = esculpir(talharDebrucada, [-78, -100, 78, 95], luz, { passo: MALHA, alto: 52 })
  porMato(c, cena, [[-86, 86, 11], [84, -74, 9], [84, 90, 8]], 91)
  porPedestal(c, cena, {
    forma: base,
    degraus: [10],
    alto: 8,
    m: pedra,
    escada: escadaDaEstatua(pedra, CLARO_DA_BASE),
    sem: 93,
    riscos: [
      ...juntas([[[-88, -34], [-77, -34]], [[-88, 26], [-74, 25]], [[88, -20], [77, -21]], [[88, 34], [74, 33]], [[-34, 97], [-33, 84]], [[30, 97], [30, 84]]], luz, tons),
      racha([[88, 4], [78, 8], [72, 2], [62, 6]], luz, tons, 0.6),
      musgoEm([[-78, 76, 16], [78, 80, 16], [72, -74, 17], [-72, -68, 14]], 33),
      sombraDaFigura(e.tapa(5), 0.5),
    ],
  })
  porEstatua(c, cena, e, pedra, {
    escada: escadaDaEstatua(pedra, CLARO_DA_FIGURA),
    outra: deCabelo(escadaDaEstatua(pedra, CLARO_DA_FIGURA)),
    sem: 97,
    riscos: [racha([[-74, 60], [-64, 58], [-58, 64], [-48, 62]], luz, tons, 0.6), racha([[-30, -60], [-24, -50], [-28, -42], [-22, -34]], luz, tons, 0.5), sulco([[-13.4, 43.6], [-10.6, 45], [-7.4, 44.2]], tons[0], 0.5, 0.7), musgoEm([[-62, 74, 12], [66, 26, 11]], 37, 0.6)],
  })
  porSombraDaEstatua(c, cena, base, 14, [[-60, 24], [-52, -40], [0, -72], [52, -40], [60, 24], [74, 78], [-74, 78]], ALTURA * 0.72 * c.g, 0.24)
}

export const montarColossoDebrucado: MontarMovel = naMedida(desenharDebrucada)
