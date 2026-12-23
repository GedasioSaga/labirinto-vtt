/**
 * CARRANCA DE PEDRA QUE SAI DA PAREDE (22/12/2026, família "Pedaços de colosso e carranca" do item 16 do goal): a cabeça de fera
 * no muro da masmorra, vista de cima. A PAREDE é a beira de cima da pegada (giro 0), como na tocha e na fonte de parede: a nuca
 * encosta nela, os chifres vão para trás e a boca aberta aponta para dentro da sala, com a fila de dentes na queixada.
 *
 * Cinco bichos, e não cinco pinturas do mesmo: a de chifres de carneiro, seca; o leão que é bica de água, com o respingo a 0,3
 * casa da boca; o dragão que cospe lava; a de orelhas pontudas e olhos acesos; e a máscara lisa, de boca de dardo.
 *
 * A cabeça é esculpida no barro do colosso (`barroDoColosso.ts`), com o miúdo encolhido para o tamanho dela. O que sai da boca
 * é peça à parte, por cima: a água é clara e deixa ver o chão, a lava emite e cobre.
 */
import { hash, rgb, type Rgb } from '../../ruido'
import { G, type ContextoDoMovel } from './contexto'
import { elipse, poligono, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca } from './motor'
import { liso, noTamanho, tingir } from './apoioDosLivrosEPapeis'
import { disco, ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { AMBAR, fuso, halo, LARANJA, porLuz, tomDaLuz } from './apoioDosPortaisDeLuz'
import { escadaDoColosso, esculpir, porEscultura, porSombraDoColosso, risco, trinca, type Fenda } from './apoioDoColosso'
import { aParte, cordao, curvo, doOutroLado, levar, massa, membro, pedaco, puxar, type Corte, type Gesto, type Lugar, type No } from './barroDoColosso'

const TAMANHO: Ponto = [1.2 * G, 1.1 * G]
const MEIA: Ponto = [TAMANHO[0] / 2, TAMANHO[1] / 2]
/** A linha do muro (px). */
const MURO = -MEIA[1]
/** A cabeça é modelada maior e encolhida contra o muro: sobra chão na frente para o que sai da boca. */
const ENCOLHE = 0.9
const NO_MURO: Lugar = { x: 0, y: MURO * (1 - ENCOLHE), ang: 0, k: ENCOLHE }
const PASSO = 0.42
/** A altura em que a cabeça sai do muro (casas): é dela a sombra no chão. */
const ALTO = 0.62
/** O dente e a presa: a mesma pedra, um tom acima. */
const DENTE = 0.34
/** O oco da boca. */
const OCO = -0.62

const osDois = (nos: readonly No[], firme = 1, tom = 0): Gesto[] => [cordao(curvo(nos), firme, tom), cordao(curvo(doOutroLado(nos)), firme, tom)]
const doisPuxoes = (x: number, y: number, rx: number, ry: number, alto: number, giro = 0, firme = 1, tom = 0): Gesto[] => [
  puxar(x, y, rx, ry, alto, giro, firme, tom),
  puxar(-x, y, rx, ry, alto, -giro, firme, tom),
]
const doisMembros = (nos: readonly No[], rolico: number, macio = 0, tom = 0): Gesto[] => [membro(curvo(nos), rolico, macio, tom), membro(curvo(doOutroLado(nos)), rolico, macio, tom)]

/** A gola: a pedra lavrada em que a cabeça nasce, rente ao muro. */
const gola = (meia: number, frente: number): Gesto[] => [
  pedaco([[-meia, MURO - 6], [meia, MURO - 6], [meia, frente - 3], [meia - 4, frente], [4 - meia, frente], [-meia, frente - 3]], 21),
  cordao([[3 - meia, frente - 3.2, 1.3, -2], [meia - 3, frente - 3.2, 1.3, -2]], 1, -0.12),
]

/** A queixada aberta: a pá que passa da frente do focinho, o oco dela e a fila de dentes na beira. */
function queixada(fim: number, meia: number, dentes: readonly Ponto[], lingua = true): Gesto {
  const cortes: Corte[] = [[-8, meia * 0.9, 12], [fim * 0.35, meia, 14], [fim * 0.7, meia * 0.9, 15], [fim * 0.92, meia * 0.62, 16], [fim, meia * 0.4, 15]]
  return aParte([-meia - 5, -14, meia + 5, fim + 5], [
    massa(cortes, 4),
    puxar(0, fim * 0.46, meia * 0.78, fim * 0.5, -15, 0, 4, OCO),
    ...(lingua ? [puxar(0, fim * 0.62, meia * 0.36, fim * 0.27, 6, 0, 1.6, 0.5), cordao([[0, fim * 0.42, 0.9, -1.5], [0, fim * 0.84, 0.9, -1.5]], 1, -0.1)] : []),
    ...dentes.flatMap(([x, y]) => [x, -x].map((lado) => membro([[lado, y, 1.35, 16], [lado * 0.8, y - 1.9, 0.5, 20]], 0.8, 0, DENTE))),
  ])
}

/** As presas e os dentes de cima, que descem da beira do focinho. */
const presas = (x: number, y: number, comprida: number): Gesto[] => doisMembros([[x, y, 1.9, 22], [x * 1.1, y + comprida * 0.6, 1.4, 20], [x * 1.04, y + comprida, 0.45, 17]], 0.85, 0, DENTE)
const dentinhos = (xs: readonly number[], y: number): Gesto[] => xs.map((x) => membro([[x, y, 1.15, 20], [x, y + 2.6, 0.4, 18]], 0.8, 0, DENTE))

interface Cabeca {
  readonly gestos: readonly Gesto[]
  readonly contorno: readonly (readonly Ponto[])[]
  readonly fendas?: readonly Fenda[]
  readonly sem: number
  readonly limo?: number
}

/** Esculpe a cabeça no muro e põe a sombra dela no chão. */
function porCabeca(c: ContextoDoMovel, cena: Cena, { gestos, contorno, fendas, sem, limo = -0.46 }: Cabeca, lugar: Lugar = NO_MURO): void {
  const pedra: MaterialDaPeca = c.m.pedra
  const e = esculpir(c, {
    ...lugar,
    caixa: [-40, MURO - 5, 40, 32],
    pegada: MEIA,
    contorno,
    passo: PASSO,
    sem,
    alto: 46,
    escada: escadaDoColosso(pedra),
    planos: 0.5,
    face: 7,
    limo,
    vinco: 0.8,
    miudo: 0.3,
    fendas,
    gestos,
  })
  porSombraDoColosso(c, cena, e, ALTO * c.g, 0.24)
  porEscultura(c, cena, e, pedra, sem)
}

const CONTORNO_DE_CHIFRES: readonly (readonly Ponto[])[] = [
  [[-24, MURO], [24, MURO], [16, -14], [10, 14], [4, 24], [-4, 24], [-10, 14], [-16, -14]],
  [[-33, -20], [-14, -28], [-10, -12], [-26, 0]],
  [[33, -20], [14, -28], [10, -12], [26, 0]],
]

// ---------- a seca: os chifres de carneiro ----------

const CHIFRE: readonly No[] = [[8, -19, 5, 25], [17, -24.5, 4.9, 29], [26.5, -21, 4.2, 31], [30, -12, 3.2, 31], [26, -4.5, 2.2, 29], [21.5, -5.5, 1.1, 27]]

/** Os anéis do chifre: um sulco atravessado a cada tanto. */
function aneis(nos: readonly No[], quantos: number): Gesto[] {
  const caminho = curvo(nos, 6)
  return Array.from({ length: quantos }, (_, i) => {
    const q = Math.round(((i + 1.2) / (quantos + 1.4)) * (caminho.length - 2)) + 1
    const [a, b, d] = [caminho[q - 1], caminho[q], caminho[q + 1]]
    const [dx, dy] = [d[0] - a[0], d[1] - a[1]]
    const longe = Math.hypot(dx, dy) || 1
    const [nx, ny] = [(-dy / longe) * b[2], (dx / longe) * b[2]]
    return cordao([[b[0] - nx, b[1] - ny, 1.1, -2.6], [b[0] + nx, b[1] + ny, 1.1, -2.6]])
  })
}

const DE_CARNEIRO: readonly Gesto[] = [
  queixada(24.6, 10.4, [[9, 10.6], [8.4, 15], [6.4, 19.2], [2.6, 22.2]]),
  ...gola(21, -23.5),
  massa([[-30, 12.5, 28], [-18, 16.8, 36], [-9, 16.8, 38], [-2, 13.6, 35], [5, 10.8, 32], [10.8, 9.2, 28]], 3),
  // As orelhas, embaixo dos chifres.
  ...doisMembros([[12, -12, 3.2, 22], [18, -11, 3, 21], [23.5, -8.5, 1, 18]], 0.7, 2),
  ...doisMembros(CHIFRE, 0.86, 1.5),
  ...aneis(CHIFRE, 7),
  ...aneis(doOutroLado(CHIFRE), 7),
  // A sobrancelha em V, o olho no fundo e o dorso do focinho, com as rugas da raiva.
  ...doisPuxoes(8.8, -3.4, 6, 3.9, -8, -0.36, 2, -0.58),
  ...doisPuxoes(8.6, -2.9, 3.2, 1.9, 5, -0.36, 1.8, 0.5),
  ...osDois([[2.6, -5.8, 3.6, 6], [8.6, -9.8, 4, 9], [15.4, -12.4, 3.2, 5]], 1.5, 0.05),
  cordao(curvo([[0, -18, 3, 2], [0, -8, 3.8, 4.5], [0, 3, 4, 4.5], [0, 8, 3.8, 2.5]]), 1.2),
  ...osDois([[3, 1.4, 1.3, -2.2], [9, 4.4, 1.3, -2.2]]),
  ...doisPuxoes(5.2, 7.8, 3.9, 3.2, 4, 0.3, 1.4),
  ...doisPuxoes(4.7, 9, 2.1, 1.6, -7, 0.4, 1.5, -0.6),
  ...dentinhos([-3.6, -1.2, 1.2, 3.6], 11.4),
  ...presas(7.4, 10, 7),
]

/** A SECA: a boca aberta sem nada, com a crosta do que escorreu ali um dia. */
export function montarCarrancaDePedra(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    porMancha(c, q, 0, 24.5, 13, 5, 7)
    porCabeca(c, q, {
      gestos: DE_CARNEIRO,
      contorno: CONTORNO_DE_CHIFRES,
      sem: 113,
      fendas: [trinca([[-13, -22], [-8, -16], [-11, -9]], 91, 0.4, 1), trinca([[6, -24], [8, -18], [5, -13]], 93, 0.35, 1)],
    })
  })
}

/** A mancha no chão: a crosta clara de calcário no meio e o limo em volta. */
function porMancha(c: ContextoDoMovel, cena: Cena, x0: number, y0: number, rx: number, ry: number, sem: number): void {
  const [limo, crosta] = [rgb('#6c7a4a'), rgb('#cfc9b4')]
  cena.partes.push(
    c.peca(elipse(x0, y0, rx + 2, ry + 1.6), liso(limo), {
      bisel: 0,
      contorno: 0,
      alfa: 0.5,
      semente: sem,
      textura: (_u, _v, x, y, _p, s) => {
        const q = Math.hypot((x - x0) / rx, (y - y0) / ry) + 0.9 * ruido(x * 0.22 + sem, y * 0.3) + 0.5 * ruido(x * 0.8, y * 0.8 + sem)
        const cheia = (1 - q) * 5
        tingir(s, crosta, q < 0.52 ? 0.8 : q < 0.6 ? (0.6 - q) * 10 : 0)
        s[5] = cheia < 0 ? 0 : cheia > 1 ? 1 : cheia
      },
    }),
  )
}

// ---------- a bica: o leão ----------

/** Uma volta de mechas da juba, em leque em volta da cara: `de` e `ate` são as distâncias do pé e da ponta (px). */
function juba(quantas: number, de: number, ate: number, grossa: number, alto: number, tom: number): Gesto[] {
  return Array.from({ length: quantas }, (_, i) => {
    // De um canto da boca ao outro, por cima: embaixo fica livre para a queixada.
    const a = Math.PI * (0.8 + (1.4 * i) / (quantas - 1))
    const torce = i * 2 < quantas - 1 ? -0.24 : i * 2 > quantas - 1 ? 0.24 : 0
    const longe = ate * (0.95 + 0.1 * hash(i, quantas, 5211))
    const em = (rumo: number, r: number, raio: number, z: number): No => [Math.cos(rumo) * r * 1.06, Math.sin(rumo) * r * 0.86 - 7, raio, z]
    return membro([em(a, de, grossa, alto), em(a + torce * 0.45, (de + longe) / 2, grossa * 1.04, alto), em(a + torce, longe, grossa * 0.36, alto - 5)], 0.8, 0, tom + (i % 2 === 0 ? 0.03 : -0.03))
  })
}

/** O leão é uma cara larga e clara no meio de uma juba um tom mais escura; as mechas saem de um fundo só, e o vão entre elas é raso. */
const LEAO: readonly Gesto[] = [
  queixada(19.6, 11, [[9.4, 9.8], [8.2, 14], [4.2, 17.6]], false),
  ...gola(22, -26),
  massa([[-30, 22, 15], [-19, 29, 17], [-7, 30.5, 17], [5, 26, 16], [13, 17, 13]], 4),
  ...juba(15, 14, 30.5, 4.4, 18, -0.18),
  ...juba(11, 12, 25, 4.8, 24, -0.12),
  massa([[-21, 15, 35], [-14, 21, 40], [-5, 23, 41], [3, 20.5, 39], [9, 17, 36], [15, 12, 31]], 4),
  puxar(0, -4, 22, 22, 0, 0, 3, 0.05),
  // As orelhas curtas, deitadas para trás, com a concha de um lado só: um furo no meio delas virava um segundo par de olhos.
  ...doisMembros([[12.6, -14.6, 4.6, 36], [17, -19.6, 3.9, 35], [19.8, -22.8, 2, 32]], 0.7, 1),
  ...osDois([[15.6, -15, 1.5, -3], [19.4, -19.8, 1.2, -3]], 1, -0.14),
  // O olho puxado, com o globo dentro, a sobrancelha pesada e o dorso largo do nariz.
  ...doisPuxoes(9, -2.6, 5.8, 3.7, -6.5, -0.2, 1.8, -0.44),
  ...doisPuxoes(8.8, -2.2, 3.3, 2, 4.5, -0.2, 1.8, 0.42),
  ...osDois([[3, -5.9, 3.8, 6], [9, -9.2, 4.2, 8], [16, -9.6, 3.2, 4.5]], 1.5, 0.03),
  cordao(curvo([[0, -19, 3.4, 2], [0, -8, 4.6, 5], [0, 1, 5.6, 7], [0, 6, 6, 6]]), 1.3),
  ...osDois([[12, 2.6, 1.7, -2.6], [14.6, 9, 1.7, -2.4]]),
  // A venta escura e larga, e as duas bochechas do focinho.
  ...doisPuxoes(6.9, 11, 7.3, 5.8, 6.5, 0.2, 1.8, 0.04),
  puxar(0, 7.4, 6.6, 3.9, 5, 0, 2.6, -0.52),
  cordao([[0, 10.6, 1.5, -5], [0, 16, 1.5, -5]], 1, -0.34),
  ...presas(7.6, 14.6, 4.4),
]

const [AGUA, AGUA_CLARA]: readonly [Rgb, Rgb] = [rgb('#7fb2c0'), rgb('#eaf2f0')]
const AGUA_FUNDA: Rgb = rgb('#5b93a6')

/** Um disco irregular: a beira anda `torto` px para dentro e para fora. */
function borrao(x0: number, y0: number, rx: number, ry: number, torto: number, sem: number): Forma {
  return {
    b: [x0 - rx - torto, y0 - ry - torto, x0 + rx + torto, y0 + ry + torto],
    d: (x, y) => (Math.hypot((x - x0) / rx, (y - y0) / ry) - 1) * Math.min(rx, ry) + 2 * torto * ruido(x * 0.16 + sem, y * 0.2),
  }
}

/** O jorro: sai da boca em `y0`, abre um pouco e cai em `y1`, onde levanta a nuvem clara de respingo. */
function porAgua(c: ContextoDoMovel, cena: Cena, y0: number, y1: number, sem: number): void {
  // A poça rasa, com os anéis que o jorro abre.
  porLuz(c, cena, borrao(0, y1 + 0.6, 21, 5.6, 1.6, sem), AGUA, sem, (_u, _v, x, y, _p, s) => {
    const q = Math.hypot(x / 21, (y - y1 - 0.6) / 5.6)
    const anel = Math.sin(q * 15 - 1.2)
    tingir(s, anel > 0.55 ? AGUA_CLARA : AGUA_FUNDA, anel > 0.55 ? 0.55 : 0.3)
    s[5] = 0.62
  })
  // O jorro, em fios.
  const jorro: Forma = {
    b: [-6, y0 - 1, 6, y1 + 2],
    d: (x, y) => {
      const t = (y - y0) / (y1 - y0)
      return Math.max(Math.abs(x) - (3 + 1.5 * t + 0.5 * ruido(y * 0.5, sem)), y0 - 1 - y, y - y1 - 1.5)
    },
  }
  porLuz(c, cena, jorro, AGUA, sem + 1, (_u, _v, x, y, _p, s) => {
    const fio = Math.sin(x * 2.5 + 2.4 * ruido(x * 0.5, y * 0.16 + sem))
    tingir(s, fio > 0.25 ? AGUA_CLARA : AGUA_FUNDA, fio > 0.25 ? 0.72 : 0.22)
    s[5] = 0.86
  })
  // A nuvem do respingo: gomos claros, abertos no meio, e as gotas em volta.
  porLuz(c, cena, borrao(0, y1 + 0.4, 9.6, 3.9, 2.4, sem + 3), AGUA_CLARA, sem + 2, (_u, _v, x, y, _p, s) => {
    const gomo = ruido(x * 0.42 + sem, y * 0.5) + 0.5 * ruido(x * 1.1, y * 1.1 + sem)
    tingir(s, AGUA, gomo < -0.08 ? 0.42 : 0)
    s[5] = gomo < -0.22 ? 0.45 : 0.9
  })
  for (let i = 0; i < 13; i += 1) {
    const h = (k: number): number => hash(i, k, 5220 + sem)
    const a = Math.PI * 2 * ((i + h(1) * 0.7) / 13)
    const longe = 1.12 + 0.55 * h(2)
    const [x, y] = [Math.cos(a) * 11.5 * longe, y1 + 0.4 + Math.sin(a) * 4.4 * longe]
    if (y > MEIA[1] - 1 || Math.abs(x) > MEIA[0] - 1) continue
    porLuz(c, cena, disco(x, y, 0.55 + 0.5 * h(3)), AGUA_CLARA, sem + 5 + i, (_u, _v, _x, _y, _p, s) => {
      s[5] = 0.85
    })
  }
}

/** A BICA: o leão de juba aberta, com o jorro de água e a nuvem de respingo a 0,3 casa da boca. */
export function montarCarrancaDeAgua(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    porCabeca(c, q, {
      gestos: LEAO,
      contorno: [[[-24, -30], [24, -30], [32, -12], [27, 6], [10, 20], [-10, 20], [-27, 6], [-32, -12]]],
      sem: 127,
      limo: -0.34,
    })
    const [, boca] = levar(NO_MURO, [0, 13])
    porAgua(c, q, boca, boca + 0.29 * G, 5)
  })
}

// ---------- a de lava: o dragão ----------

const DRAGAO: readonly Gesto[] = [
  queixada(26, 8.8, [[7.8, 9], [7.4, 13], [6.6, 17], [4.6, 21], [1.7, 23.6]], false),
  ...gola(19, -24.5),
  // Os chifres retos, para trás e para os lados, e os espinhos do rosto.
  ...doisMembros([[7, -21, 3.8, 28], [16, -25, 3.2, 31], [25, -26.5, 2.2, 32], [33, -25.5, 0.7, 32]], 0.9, 1),
  ...doisMembros([[11, -13, 3.2, 25], [19, -16, 2.4, 26], [27, -16.5, 0.6, 25]], 0.9, 1),
  ...doisMembros([[11, -4, 2.8, 22], [16.5, -4.5, 1.9, 21], [22, -3, 0.5, 18]], 0.9, 1),
  massa([[-30, 10.5, 27], [-17, 14.6, 35], [-8, 15.4, 37], [0, 12, 34], [8, 9.8, 30], [15, 8.6, 26]], 3),
  // A crista de placas no meio.
  ...[-22, -15, -8].map((y, i) => pedaco([[0, y - 4.6], [3.2 - i * 0.3, y + 0.8], [0, y + 3.8], [i * 0.3 - 3.2, y + 0.8]], 43 - i, [0, 0.2], 0.06)),
  ...doisPuxoes(8, -3.4, 5.6, 3.4, -8, -0.45, 2, -0.58),
  ...doisPuxoes(7.8, -2.9, 2.9, 1.7, 5, -0.45, 1.8, 0.5),
  ...osDois([[2.8, -4.4, 3, 5], [8, -8.6, 3.5, 8], [14.4, -11.6, 2.8, 5]], 1.5, 0.04),
  // As escamas do focinho, em fila, e as ventas altas.
  ...[2.5, 7].flatMap((y) => osDois([[0.4, y, 1.2, -2], [3.6, y + 1.6, 1.2, -2], [8, y - 0.4, 1.2, -1.8]])),
  ...doisPuxoes(4.3, 12, 2.9, 2.6, 4.6, 0.2, 1.4),
  ...doisPuxoes(3.9, 13, 1.4, 1.1, -6, 0.4, 1.3, -0.5),
  ...presas(5.6, 14, 5),
  ...doisMembros([[7, 5.4, 1.3, 20], [8.6, 8.2, 0.4, 18]], 0.8, 0, DENTE),
  ...doisMembros([[6.6, 9.6, 1.3, 20], [8, 12.4, 0.4, 18]], 0.8, 0, DENTE),
]

/** A CUSPINDO LAVA: o dragão de boca acesa, com o fio grosso de lava e a poça de crosta escura. */
export function montarCarrancaDeLava(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const poca = 25.4
    halo(c, q, [0, poca - 4], 32, 17, 0.42, LARANJA.viva, 3)
    // A poça: por dentro o laranja vivo, na beira a crosta que esfriou, em placas.
    const lago = borrao(0, poca, 18.5, 5, 1.7, 9)
    porLuz(c, q, lago, LARANJA.viva, 11, (_u, _v, x, y, _p, s) => {
      const dentro = -lago.d(x, y)
      const placa = ruido(x * 0.36 + 4, y * 0.46) + 0.4 * ruido(x * 0.95, y * 1.1 + 8)
      const quente = 0.2 + dentro * 0.2 + placa * 0.9
      tomDaLuz(s, quente > 0.62 ? AMBAR : LARANJA, 0.28 + 0.52 * quente)
      s[4] = 0.92
      s[5] = 1
      if (dentro < 1.5 && placa < 0.26) {
        tingir(s, [0x5a, 0x42, 0x3a], 0.86)
        s[4] = 0.25
      }
    })
    porCabeca(c, q, {
      gestos: DRAGAO,
      contorno: [
        [[-20, MURO], [20, MURO], [14, -12], [9, 14], [4, 26], [-4, 26], [-9, 14], [-14, -12]],
        [[-33, -27], [-10, -28], [-10, -12], [-26, -15]],
        [[33, -27], [10, -28], [10, -12], [26, -15]],
      ],
      sem: 131,
      limo: -0.6,
    })
    // O clarão no oco da boca e o fio grosso que cai dela.
    const [, boca] = levar(NO_MURO, [0, 17.5])
    halo(c, q, [0, boca + 1.5], 9, 6.5, 0.8, LARANJA.clara, 13)
    const fio: Forma = {
      b: [-6, boca - 3, 6, poca + 2],
      d: (x, y) => Math.max(Math.abs(x) - (2.5 + 1.1 * Math.max(0, (y - boca) / (poca - boca)) ** 2 + 0.7 * ruido(y * 0.4, 3)), boca - 2 - y, y - poca - 1),
    }
    porLuz(c, q, fio, LARANJA.viva, 17, (_u, _v, x, y, _p, s) => {
      const t = 0.92 - Math.abs(x) * 0.2 + 0.5 * ruido(x * 0.7, y * 0.24 + 6)
      tomDaLuz(s, t > 0.7 ? AMBAR : LARANJA, 0.3 + 0.55 * t)
      s[4] = 0.95
      s[5] = 1
    })
  })
}

// ---------- a de olhos acesos: as orelhas pontudas ----------

const MORCEGO: readonly Gesto[] = [
  ...gola(17, -25),
  // As orelhas compridas, abertas para os lados e cavadas por dentro.
  ...[1, -1].flatMap((s) => [
    aParte(s > 0 ? [2, -36, 38, 0] : [-38, -36, -2, 0], [
      membro(curvo([[s * 8, -15, 6.4, 24], [s * 17, -20.5, 6, 27], [s * 26, -25.5, 3.6, 28], [s * 33, -29, 0.7, 28]]), 0.55),
      puxar(s * 18.5, -20.4, 9.5, 3.1, -9, s * -0.5, 1.6, -0.34),
    ]),
  ]),
  massa([[-26, 12.5, 27], [-15, 16, 33], [-5, 15.4, 32], [3, 12.6, 29], [9, 10.4, 26], [14, 7.8, 23], [18, 4.6, 20]], 3),
  // A testa em gomos e a sobrancelha que desce para o nariz.
  cordao(curvo([[0, -22, 1.8, -2], [0, -9, 1.8, -2.4]])),
  ...osDois([[4.6, -22, 1.4, -1.2], [5.4, -12, 1.4, -1.6]]),
  ...doisPuxoes(8, -1.6, 5.4, 3.4, -8, -0.32, 1.6, -0.46),
  ...osDois([[1.8, -2.4, 3, 5], [7.4, -7.2, 3.5, 8], [14, -9, 2.8, 4.5]], 1.4),
  // O nariz chato de duas ventas e a boca fechada, com as presas que sobem.
  puxar(0, 4.6, 5.2, 3.6, 5, 0, 1.6),
  ...doisPuxoes(2.2, 6.2, 1.4, 1.5, -6, 0.3, 1.3, -0.5),
  ...osDois([[0.2, 10.2, 1.2, -3], [5, 9.6, 1.2, -3.2], [9.6, 6.4, 1.2, -2.6]], 1, -0.34),
  ...doisMembros([[6.8, 12.4, 1.9, 22], [8.4, 8.4, 1.5, 25], [8.8, 4.8, 0.5, 26]], 0.85, 0, DENTE),
  ...dentinhos([-3.4, 3.4], 9.6),
  puxar(0, 15, 4, 3, 2.4, 0, 1.4),
]

/** A de OLHOS ACESOS: a boca fechada com as presas para cima, e a brasa nas duas órbitas. */
export function montarCarrancaDeOlhosAcesos(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const lugar: Lugar = { x: 0, y: MURO * (1 - 1.06), ang: 0, k: 1.06 }
    // A luz que os olhos deitam no chão.
    halo(c, q, [0, 19], 31, 12, 0.34, LARANJA.viva, 5)
    porCabeca(c, q, {
      gestos: MORCEGO,
      contorno: [
        [[-17, MURO], [17, MURO], [16, -4], [9, 12], [0, 19], [-9, 12], [-16, -4]],
        [[-33, -30], [-10, -28], [-8, -10], [-20, -15]],
        [[33, -30], [10, -28], [8, -10], [20, -15]],
      ],
      sem: 137,
      fendas: [trinca([[-6, -25], [-9, -18], [-5, -12]], 99, 0.4, 1)],
    }, lugar)
    for (const lado of [1, -1]) {
      const [x, y] = levar(lugar, [lado * 7.8, -1.1])
      halo(c, q, [x, y], 9.5, 7.5, 0.6, LARANJA.viva, 21 + lado)
      const [de, ate] = [levar(lugar, [lado * 4.2, 0.4]), levar(lugar, [lado * 12, -2.6])]
      porLuz(c, q, fuso(de, ate, 2.1, lado * -0.5), LARANJA.viva, 25 + lado, (_u, _v, a, b, _p, s) => {
        tomDaLuz(s, LARANJA, 0.98 - 0.2 * Math.hypot(a - x, (b - y) * 1.5))
        s[4] = 1
        s[5] = 1
      })
    }
  })
}

// ---------- a máscara de dardo ----------

const MASCARA: readonly Gesto[] = [
  ...gola(17, -25),
  massa([[-28, 14.5, 25], [-16, 19, 31], [-3, 20.4, 33], [8, 18, 31], [16, 13, 27], [21, 7.4, 22]], 3),
  // O aro liso em volta da cara e, dentro dele, os planos largos das faces.
  ...osDois([[0, -22, 1.4, -2], [11, -20, 1.4, -2], [17, -10, 1.4, -2.2], [17.4, 0, 1.4, -2.2], [13.5, 11, 1.4, -2.2], [6, 18, 1.4, -2], [0, 19, 1.4, -2]], 1, -0.1),
  ...doisPuxoes(8, 3, 6, 7, 1.8, 0.2),
  // Os olhos em fenda, compridos, e o nariz reto que nasce da testa.
  ...osDois([[3.6, -4.6, 1.5, -4], [8, -6.4, 1.9, -5.4], [13.4, -8.8, 1.2, -3.4]], 1.4, -0.42),
  ...osDois([[3, -7.4, 1.6, 1.8], [8, -9.6, 1.8, 2.2], [14, -12, 1.4, 1.4]]),
  cordao(curvo([[0, -14, 2, 1.6], [0, -6, 2.4, 3.6], [0, 1.6, 3, 5]]), 1.4),
  // A boca redonda: o beiço e o furo do dardo.
  puxar(0, 10, 6.6, 6, 4, 0, 2),
  puxar(0, 10, 4, 3.7, -14, 0, 4, -0.72),
]

const ACO: MaterialDaPeca = { classe: 'metal', rgb: [0x92, 0x99, 0x9b] }
const HASTE: MaterialDaPeca = { classe: 'liso', rgb: [0x8a, 0x68, 0x44] }
const PENA: MaterialDaPeca = { classe: 'liso', rgb: [0xa8, 0x5a, 0x46] }

/** Um dardo, da pena à ponta de aço, no rumo `ang`. */
function porDardo(c: ContextoDoMovel, cena: Cena, l: Lugar, sem: number): void {
  const em = (pontos: readonly Ponto[]): Forma => poligono(pontos.map((p) => levar(l, p)))
  const haste = em([[-6.5, -0.65], [5, -0.55], [5, 0.55], [-6.5, 0.65]])
  cena.sombras.push({ forma: haste, z: 1, forca: 0.3, suave: 0.8 })
  cena.partes.push(c.peca(haste, HASTE, { bisel: 0.5, contorno: 0.2, semente: sem, projeta: { dist: 1.2, forca: 0.26 } }))
  cena.partes.push(c.peca(em([[-9, -2.4], [-4.4, -0.5], [-4.4, 0.5], [-9, 2.4], [-7.4, 0]]), PENA, { bisel: 0.3, contorno: 0.2, semente: sem + 1 }))
  cena.partes.push(c.peca(em([[4.4, -1.6], [10, 0], [4.4, 1.6]]), ACO, { bisel: 0.7, contorno: 0.2, metal: 0.25, semente: sem + 2 }))
}

/** A MÁSCARA LISA: o rosto sem bicho, de olhos em fenda, com o dardo armado no furo da boca e outro no chão. */
export function montarMascaraDeDardo(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const lugar: Lugar = { x: -3, y: MURO * (1 - 1.04), ang: 0, k: 1.04 }
    porDardo(c, q, { x: 21, y: 22, ang: 0.5 }, 31)
    porCabeca(c, q, {
      gestos: MASCARA,
      contorno: [[[-17, MURO], [17, MURO], [21, -4], [17, 11], [8, 21], [-8, 21], [-17, 11], [-21, -4]]],
      sem: 139,
      fendas: [
        risco([[-13.6, -8.8], [-8, -6.2], [-3.4, -4.4]], 0.75, 0.8),
        risco([[13.6, -8.8], [8, -6.2], [3.4, -4.4]], 0.75, 0.8),
        trinca([[-16, 4], [-11, 2], [-9, 7]], 101, 0.36, 1),
      ],
    }, lugar)
    const [x, y] = levar(lugar, [0, 9.4])
    q.partes.push(c.peca(poligono([[x - 1.7, y - 2.4], [x + 1.7, y - 2.4], [x, y + 3.6]]), ACO, { bisel: 0.8, contorno: 0.2, metal: 0.4, semente: 41 }))
  })
}
