/**
 * COLOSSO DE PEDRA CAÍDO (22/12/2026, família "Pedaços de colosso e carranca" do item 16 do goal): a estátua gigante que tombou
 * e se partiu, vista de cima, em quatro pedaços que se encaixam no chão. O rosto de seis casas olha para o céu, o peito ainda
 * tem os dois ombros, o braço partiu em corte reto e o meio rosto só aparece da ponta do nariz para cima.
 *
 * Todos saem do mesmo barro (`apoioDoColosso.ts`): o rosto é puxado gesto a gesto (a sobrancelha, a órbita, a asa do nariz) e a
 * luz é a do relevo de verdade, por isso o nariz faz sombra na bochecha em qualquer giro. O friso de losangos do diadema volta no
 * colar e no bracelete: é ele que diz que os pedaços são da mesma estátua.
 *
 * A beira de baixo some na areia. Ela mora na mesma malha da pedra, e a linha dela contorna o queixo sozinha.
 */
import { G, type ContextoDoMovel } from './contexto'
import type { Caixa, Ponto } from './formas'
import type { Cena } from './motor'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DA_PEDRA } from './apoioDasReferencias'
import { escadaDoColosso, esculpir, porEscultura, porSombraDoColosso, risco, trinca, type Fenda } from './apoioDoColosso'
import { afundar, aParte, cordao, curvo, doOutroLado, duna, faixaEntalhada, massa, membro, mover, pedaco, puxar, quebrar, type Corte, type Gesto, type Lugar, type Monte, type No } from './barroDoColosso'

const TAMANHO: Ponto = [7 * G, 6 * G]
const MEIA: Ponto = [TAMANHO[0] / 2, TAMANHO[1] / 2]
/** De quantos em quantos px o barro é medido. */
const PASSO = 1.4
/** O peito e o braço são lisos e grandes: a malha deles aguenta ser mais larga que a do rosto. */
const PASSO_DO_CORPO = 1.7

// ---------- o rosto ----------

/** A cabeça deitada, do alto ao queixo: onde no eixo, a meia largura e a altura (px). */
const CABECA: readonly Corte[] = [
  [-164, 56, 24],
  [-136, 88, 38],
  [-94, 104, 47],
  [-40, 109, 52],
  [14, 107, 52],
  [60, 98, 50],
  [98, 80, 47],
  [128, 57, 45],
  [148, 36, 41],
]

const osDois = (nos: readonly No[], firme = 1, tom = 0): Gesto[] => [cordao(curvo(nos), firme, tom), cordao(curvo(doOutroLado(nos)), firme, tom)]
const doisPuxoes = (x: number, y: number, rx: number, ry: number, alto: number, giro = 0, firme = 1, tom = 0): Gesto[] => [
  puxar(x, y, rx, ry, alto, giro, firme, tom),
  puxar(-x, y, rx, ry, alto, -giro, firme, tom),
]

/** As feições, de frente e no eixo do zero: do osso para a pele. */
const FEICOES: readonly Gesto[] = [
  // O osso: a maçã do rosto, a bochecha cavada e o monte da boca.
  ...doisPuxoes(63, 40, 38, 28, 7, -0.25),
  ...doisPuxoes(64, 92, 28, 30, -6),
  puxar(0, 102, 56, 33, 8),
  // A órbita e o globo liso do olho.
  ...doisPuxoes(46, 9, 38, 26, -17, 0.06, 1.6),
  ...doisPuxoes(46, 14, 26, 13, 12, 0.05, 1.9),
  // A pálpebra de cima e a de baixo.
  ...osDois([[21, 20, 3, 3], [33, 7, 4.2, 5.5], [47, 2.5, 4.8, 6.5], [60, 6.5, 4.2, 5.5], [72, 17, 3, 2]], 1.4),
  ...osDois([[21, 21, 2.6, 2], [34, 26.5, 3.4, 4], [50, 28, 3.6, 4], [63, 24, 3.2, 3], [72, 17, 2.6, 1]], 1.3),
  ...osDois([[26, 33, 6, 2], [46, 40, 7, 3.5], [68, 33, 6, 2]]),
  // A sobrancelha pesada, que se fecha no meio.
  ...osDois([[7, -13, 11, 8], [25, -23, 13, 13], [50, -27, 14, 16], [75, -18, 12, 12], [92, 1, 9, 4]], 1.25),
  puxar(0, -13, 17, 15, 5),
  // O nariz largo: o dorso, a ponta, as asas e as narinas.
  cordao(curvo([[0, -20, 12, 6], [0, 6, 12, 14], [0, 35, 15, 22], [0, 56, 20, 27], [0, 67, 16, 13]]), 1.35),
  puxar(0, 57, 20, 15, 7, 0, 1.6),
  ...doisPuxoes(21.5, 63, 13, 11, 14, 0.3, 1.6),
  ...doisPuxoes(11, 74, 8, 5, -18, 0.35, 1.3, -0.25),
  // O sulco que desce da asa do nariz ao canto da boca, e o de baixo do nariz.
  ...osDois([[27, 67, 5, -3], [40, 84, 6.5, -5], [47, 104, 6.5, -4], [45, 120, 5, -1.5]]),
  cordao([[0, 80, 5, -3.5], [0, 93, 5, -3]]),
  // A boca séria: o lábio de cima em arco, o de baixo cheio, os cantos para baixo.
  cordao(curvo([[-38, 110, 5, 2], [-19, 98, 7.5, 7.5], [0, 100, 6.8, 6.5], [19, 98, 7.5, 7.5], [38, 110, 5, 2]]), 1.6),
  cordao(curvo([[-28, 116, 6, 3], [-11, 121, 9, 8.5], [11, 121, 9, 8.5], [28, 116, 6, 3]]), 1.5),
  ...doisPuxoes(40, 112, 8, 8, -6),
  // O queixo largo e o sulco em cima dele.
  puxar(0, 140, 34, 17, 11, 0, 1.7),
  cordao(curvo([[-26, 129, 7, -4], [0, 129.5, 7, -6.5], [26, 129, 7, -4]])),
]

/** O fio escuro da boca e o que a pálpebra esconde, nas mesmas medidas das feições. */
const RISCOS_DO_ROSTO: readonly (readonly [pontos: readonly Ponto[], meia: number, forca: number])[] = [
  [[[-39, 112], [-28, 107.5], [-14, 105.5], [0, 108], [14, 105.5], [28, 107.5], [39, 112]], 1.7, 0.9],
  [[[23, 19], [34, 11.5], [47, 8], [59, 11], [70, 18]], 1.2, 0.66],
  [[[-23, 19], [-34, 11.5], [-47, 8], [-59, 11], [-70, 18]], 1.2, 0.66],
]

/** Onde o diadema passa na testa: um arco que desce para as têmporas. */
const DIADEMA = { v: -86, meia: 17, curva: 0.0013 } as const
const eixoDoDiadema = (x: number, y: number): number => y - DIADEMA.v - DIADEMA.curva * x * x

/** O cabelo penteado do diadema para o alto da cabeça: gomos que se fecham na coroa. */
const CABELO: Gesto = {
  b: [-112, -170, 112, -84],
  faz(x, y, p) {
    const sai = -eixoDoDiadema(x, y) - DIADEMA.meia
    if (sai <= 0 || p.z < -20) return
    const gomo = (x * (1 + (0.55 * sai) / 70)) / 15.5
    const q = gomo - Math.floor(gomo) - 0.5
    p.z += (1 - 4 * q * q) * 4.2 * Math.min(1, sai / 5) - 2.4
  },
}

/** A orelha de um lado: a volta de fora, a dobra de dentro, a concha e o lóbulo comprido. */
const orelha = (x: number): Gesto[] => [
  membro([[x - 8, 0, 14, 24], [x - 6, 34, 13, 22]], 0.2, 4),
  membro(curvo([[x - 12, -20, 7, 30], [x + 2, -22, 7.5, 32], [x + 11, -4, 8, 32], [x + 9, 22, 7.5, 30], [x + 2, 42, 7.5, 29], [x - 5, 60, 9.5, 27]]), 0.9, 3),
  cordao(curvo([[x - 7, -4, 4, 3], [x + 1, 0, 4.4, 5.5], [x, 18, 4, 4.5], [x - 5, 30, 4, 2]])),
  puxar(x - 6, 14, 6, 13, -8, 0, 1.3, -0.14),
]

/** A cabeça inteira, com as feições viradas `olha` px para um lado; a orelha que aparece é a do outro. */
const cabeca = (olha: number): Gesto[] => [
  massa(CABECA, 3),
  ...(olha < 0 ? orelha(108) : []),
  CABELO,
  ...mover(FEICOES, olha, 0),
  faixaEntalhada([-116, -112, 116, -50], (x) => x + 200, eixoDoDiadema, DIADEMA.meia, 6.5, 24),
]

function riscosDoRosto(olha: number): Fenda[] {
  return RISCOS_DO_ROSTO.map(([pontos, meia, forca]) => risco(pontos.map(([x, y]): Ponto => [x + olha, y]), meia, forca))
}

const CONTORNO_DA_CABECA: readonly Ponto[] = [
  [-54, -154], [-88, -118], [-98, -30], [-95, 40], [-74, 98], [-34, 144], [34, 144], [74, 98], [104, 44], [108, -16], [60, -110], [10, -148],
]

/** O ROSTO: seis casas de pedra viradas para o alto, com a testa quebrada em ângulo e a face esquerda engolida pela areia. */
export function montarColossoCaido(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: -12, y: -8, ang: -0.45, k: 0.95 }
    const caixa: Caixa = [-134, -172, 154, 182]
    const olha = -7
    const pedra = c.m.pedra
    const montes: Monte[] = [
      [-104, 36, 58, 58, 20],
      [-74, 82, 80, 62, 33],
      [-26, 114, 92, 56, 34],
      [40, 126, 96, 48, 26],
      [94, 98, 74, 62, 28],
      [110, 44, 54, 66, 20],
    ]
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: [CONTORNO_DA_CABECA],
      soltos: [[142, -106], [101, -124], [136, -42], [54, 180], [-44, 180]],
      passo: PASSO,
      sem: 11,
      alto: 78,
      escada: escadaDoColosso(pedra),
      areia: duna(l, MEIA, caixa, montes, 4),
      planos: 2,
      face: 31,
      limo: -0.12,
      gestos: [
        ...cabeca(olha),
        afundar(caixa, 13),
        // O toco do pescoço, do outro lado do queixo: o vão escuro entre os dois.
        aParte([-52, 128, 56, 182], [
          membro([[0, 140, 44, 8], [6, 196, 42, 8]], 0.46),
          quebrar({ x: 4, y: 160, rumo: 1.45, queda: 0.9, alto: 26, face: 17, aspera: 12, sem: 29 }, [-52, 128, 56, 182]),
          // Os dois cantos lascados: de ponta reta, o toco lia como uma tábua.
          quebrar({ x: -26, y: 158, rumo: 2.55, queda: 1.2, alto: 24, face: 14, aspera: 11, sem: 31 }, [-52, 128, 0, 182]),
          quebrar({ x: 36, y: 154, rumo: 0.5, queda: 1.3, alto: 24, face: 14, aspera: 11, sem: 33 }, [6, 128, 56, 182]),
        ]),
        cordao([[-44, 143, 7, -34], [-22, 154, 7.5, -40], [6, 157, 7.5, -40], [34, 151, 7, -38], [50, 141, 7, -30]], 2, -0.2),
        // A testa quebrada em ângulo: dois cortes que se encontram fora do meio.
        quebrar({ x: 24, y: -112, rumo: -0.78, queda: 0.95, alto: 34, face: 21, aspera: 12, sem: 7 }, [-60, -176, 128, -10]),
        quebrar({ x: -8, y: -134, rumo: -1.72, queda: 1.5, alto: 30, face: 19, aspera: 10, sem: 19 }, [-128, -176, 90, -90]),
        // O que caiu dela.
        pedaco([[112, -96], [130, -106], [142, -88], [131, -70], [115, -76]], 17, [0.2, -0.16], 0.04),
        pedaco([[82, -116], [94, -123], [101, -111], [91, -102]], 10, [-0.2, 0.2], 0.04),
        pedaco([[122, -54], [133, -58], [136, -46], [126, -42]], 8, [0.2, 0.1], 0.02),
      ],
      fendas: [
        ...riscosDoRosto(olha),
        trinca([[30, -118], [18, -84], [34, -52], [22, -30], [44, 4], [58, 44], [84, 62]], 3, 1.15, 4),
        trinca([[34, -52], [66, -44], [84, -22]], 5, 0.8, 3),
        trinca([[-108, -18], [-84, -34], [-62, -30], [-50, -46]], 9, 0.85, 3),
        trinca([[-26, 150], [-32, 128], [-52, 112], [-58, 88]], 12, 0.8, 3),
      ],
    })
    porSombraDoColosso(c, q, e, 42)
    porEscultura(c, q, e, pedra, 11)
  })
}

/** O MEIO ROSTO: a duna engole a boca, e sobram a testa, os olhos e a ponta do nariz. Falta a têmpora de um lado. */
export function montarMeioRosto(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: -16, y: 15, ang: 0.34, k: 1.12 }
    const caixa: Caixa = [-158, -168, 158, 156]
    const olha = 6
    const pedra = c.m.pedra
    const montes: Monte[] = [
      [-122, 74, 66, 56, 17],
      [-58, 112, 132, 62, 34],
      [66, 104, 88, 56, 25],
      [98, 58, 40, 40, 10],
    ]
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: [[[-40, -140], [-64, -100], [-80, -46], [-82, 0], [-76, 50], [74, 60], [82, 10], [82, -40], [74, -94], [56, -136], [0, -148]]],
      soltos: [[-150, -60], [-126, -104]],
      passo: PASSO,
      sem: 23,
      alto: 62,
      escada: escadaDoColosso(pedra),
      areia: duna(l, MEIA, caixa, montes, 9),
      planos: 2,
      face: 31,
      limo: -0.1,
      gestos: [
        ...cabeca(olha),
        afundar(caixa, 30),
        afundar([-134, 76, 142, 156], 0, 1.3),
        // A têmpora que soltou, e o pedaço dela ao lado.
        quebrar({ x: -84, y: -52, rumo: -2.72, queda: 0.95, alto: 18, face: 20, aspera: 13, sem: 41 }, [-134, -172, -20, 60]),
        pedaco([[-128, -80], [-116, -98], [-100, -96], [-98, -80], [-112, -68]], 15, [0.2, 0.2], 0.04),
      ],
      fendas: [
        ...riscosDoRosto(olha),
        trinca([[-70, -66], [-44, -58], [-34, -30], [-10, -22], [-2, 10], [-16, 40]], 14, 1.2, 4),
        trinca([[-34, -30], [-52, -8], [-48, 22], [-66, 44]], 17, 0.9, 3),
        trinca([[96, -96], [78, -70], [84, -44], [70, -30]], 21, 0.85, 3),
      ],
    })
    porSombraDoColosso(c, q, e, 34)
    porEscultura(c, q, e, pedra, 23)
  })
}

// ---------- o peito e os ombros ----------

const TRONCO: readonly Corte[] = [
  [-104, 58, 30],
  [-90, 116, 44],
  [-66, 148, 50],
  [-28, 146, 54],
  [22, 128, 55],
  [72, 108, 50],
  [112, 98, 45],
  [136, 90, 40],
]

/** A gargantilha: o friso do diadema em volta do pescoço. */
const GARGANTILHA = { v: -150, raio: 68, meia: 11 } as const

const PEITO: readonly Gesto[] = [
  massa(TRONCO, 4),
  // O pescoço grosso e o músculo que desce dele para os dois ombros.
  ...[1, -1].map((s) => membro([[s * 22, -120, 22, 20], [s * 72, -98, 26, 24], [s * 122, -76, 30, 22]], 0.6, 14)),
  membro([[0, -92, 45, 24], [0, -136, 43, 22]], 0.72, 12),
  ...osDois([[9, -90, 7, 6], [27, -118, 8, 7], [34, -136, 8, 5]]),
  // O ombro redondo dos dois lados, e o toco do braço que ficou do lado de cá.
  membro([[-126, -62, 41, 24], [-140, -40, 40, 22]], 0.8, 22),
  membro([[-146, -34, 38, 17], [-157, 0, 38, 15], [-161, 34, 35, 12], [-162, 70, 34, 12]], 0.84, 10),
  membro([[126, -62, 41, 24], [150, -44, 39, 16]], 0.82, 20),
  // As clavículas, a cova entre elas e a do pescoço.
  ...osDois([[16, -80, 8, 7], [52, -88, 9, 11], [92, -94, 11, 11], [128, -88, 13, 6]], 1.2),
  ...doisPuxoes(74, -70, 46, 14, -6, 0.06),
  puxar(0, -80, 14, 12, -10, 0, 1.3, -0.1),
  // O peitoral em duas placas, com a beira de baixo firme e o osso no meio.
  ...doisPuxoes(62, -20, 70, 50, 12, -0.1, 1.9),
  ...osDois([[4, 24, 8, -5], [44, 38, 11, -11], [92, 25, 12, -12], [124, -8, 11, -7]], 1.1),
  cordao([[0, -62, 8, -3], [0, -8, 8, -8], [0, 34, 9, -7]]),
  // O arco das costelas e a barriga em gomos.
  ...osDois([[8, 52, 8, -3], [32, 58, 9, -7], [62, 88, 10, -6], [82, 124, 9, -3]]),
  cordao([[0, 44, 7, -6], [0, 134, 7, -6]]),
  ...doisPuxoes(25, 74, 23, 16, 6, 0, 1.5),
  ...doisPuxoes(26, 110, 23, 17, 6, 0, 1.5),
  // Onde o ombro encontra o peito.
  ...osDois([[92, -70, 8, -2], [108, -42, 10, -8], [117, -6, 10, -8]]),
  faixaEntalhada(
    [-72, -112, 72, -62],
    (x, y) => Math.atan2(x, y - GARGANTILHA.v) * GARGANTILHA.raio + 400,
    (x, y) => Math.hypot(x, y - GARGANTILHA.v) - GARGANTILHA.raio,
    GARGANTILHA.meia,
    6,
    17,
  ),
]

/** O PEITO E OS OMBROS: o tronco de costas no chão, com o pescoço quebrado e os braços cortados em reto. */
export function montarPeitoDoColosso(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: 3, y: -4, ang: 0.14, k: 0.93 }
    const caixa: Caixa = [-206, -172, 206, 182]
    const pedra = c.m.pedra
    const montes: Monte[] = [
      [-112, 104, 58, 58, 28],
      [-70, 136, 78, 42, 34],
      [4, 144, 96, 36, 32],
      [80, 138, 76, 42, 34],
      [124, 104, 54, 60, 28],
    ]
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: [
        [[-40, -138], [40, -138], [46, -90], [-46, -90]],
        [[-104, -100], [104, -100], [168, -80], [160, -30], [122, 50], [98, 134], [-98, 134], [-122, 50], [-150, -84]],
        [[-150, -88], [-188, -50], [-192, 60], [-128, 60], [-120, -60]],
      ],
      soltos: [[186, -36], [170, 20]],
      passo: PASSO_DO_CORPO,
      sem: 37,
      alto: 72,
      escada: escadaDoColosso(pedra),
      areia: duna(l, MEIA, caixa, montes, 15),
      planos: 2.2,
      face: 34,
      limo: -0.12,
      gestos: [
        ...PEITO,
        // O pescoço partido, os dois cortes retos dos braços, com o furo da cavilha, e a barriga que se quebrou.
        quebrar({ x: 4, y: -118, rumo: -1.42, queda: 1.1, alto: 44, face: 17, aspera: 10, sem: 43 }, [-56, -176, 58, -88]),
        quebrar({ x: -160, y: 44, rumo: 1.52, queda: 1.5, alto: 40, face: 60, aspera: 2, sem: 47, tom: 0.02 }, [-206, 10, -112, 120]),
        quebrar({ x: 152, y: -50, rumo: 0.12, queda: 1.5, alto: 46, face: 60, aspera: 2, sem: 53, tom: 0.02 }, [112, -110, 204, 40]),
        puxar(-160, 58, 9, 6, -16, 0, 4, -0.6),
        puxar(166, -50, 6, 10, -16, 0, 4, -0.6),
        quebrar({ x: 16, y: 118, rumo: 1.4, queda: 1.35, alto: 44, face: 20, aspera: 12, sem: 59 }, [-120, 80, 130, 182]),
        pedaco([[166, -10], [180, -18], [188, -2], [178, 12], [164, 8]], 13, [-0.2, 0.2], 0.04),
        pedaco([[150, 30], [161, 27], [165, 38], [154, 42]], 8, [0.2, 0.1], 0.02),
      ],
      fendas: [
        trinca([[150, -70], [120, -52], [96, -58], [70, -30], [44, -26], [30, 4]], 25, 1.2, 4),
        trinca([[70, -30], [74, 6], [62, 30]], 27, 0.85, 3),
        trinca([[-190, -30], [-160, -36], [-140, -20], [-118, -28]], 31, 0.95, 3),
        trinca([[-90, 128], [-70, 96], [-78, 66], [-54, 48]], 33, 1.05, 4),
      ],
    })
    porSombraDoColosso(c, q, e, 40)
    porEscultura(c, q, e, pedra, 37)
  })
}

// ---------- o braço partido ----------

/** O rumo do antebraço (rad), do cotovelo para o pulso. */
const RUMO_DO_ANTEBRACO = 2.263
/** Os quatro dedos da mão caída, do indicador ao mindinho: onde nascem, a ponta e o raio. */
const DEDOS_CAIDOS = [
  [-84, 100, -160, 88, 11],
  [-90, 116, -172, 112, 11.4],
  [-88, 132, -164, 136, 10.8],
  [-78, 146, -140, 154, 9.4],
] as const

/** O BRAÇO PARTIDO: dobrado no chão, com o bracelete no alto, o antebraço cortado em reto e a mão aberta no chão. */
export function montarBracoDoColosso(c: ContextoDoMovel, cena: Cena): void {
  noTamanho(c, cena, TAMANHO, (q) => {
    q.corDoPiso = ESCURO_DA_PEDRA
    const l: Lugar = { x: 0, y: 0, ang: 0 }
    const caixa: Caixa = [-200, -166, 200, 172]
    const pedra = c.m.pedra
    const montes: Monte[] = [
      [116, 24, 52, 70, 22],
      [70, 88, 74, 56, 30],
      [6, 138, 84, 42, 26],
    ]
    const e = esculpir(c, {
      ...l,
      caixa,
      pegada: MEIA,
      contorno: [
        [[-192, -152], [-140, -150], [-30, -128], [96, -106], [126, -60], [84, -30], [-30, -42], [-188, -62]],
        [[84, -76], [140, -84], [152, -34], [114, 24], [78, 58], [20, 10], [48, -38]],
        [[25, 18], [54, 30], [80, 66], [10, 142], [-34, 102]],
        [[-28, 92], [-4, 142], [-70, 160], [-144, 164], [-184, 140], [-184, 104], [-170, 78], [-104, 52], [-54, 66]],
      ],
      passo: PASSO_DO_CORPO,
      sem: 61,
      alto: 62,
      escada: escadaDoColosso(pedra),
      areia: duna(l, MEIA, caixa, montes, 21),
      planos: 2,
      face: 32,
      limo: -0.12,
      gestos: [
        // O braço, do ombro cortado ao cotovelo: o músculo de trás, o da frente mais cheio e o vão entre eles.
        aParte([-204, -168, 176, 20], [
          membro([[-212, -108, 44, 13], [-150, -102, 49, 15], [-90, -94, 48, 15], [-30, -85, 42, 14], [30, -76, 37, 13], [92, -66, 37, 13], [116, -50, 37, 13]], 0.84),
          puxar(-86, -118, 104, 24, 8, 0.14, 1.5),
          puxar(-74, -70, 82, 25, 11, 0.14, 1.5),
          cordao(curvo([[-168, -98, 8, -4], [-110, -96, 10, -10], [-40, -86, 10, -9], [26, -72, 8, -3]])),
          // O osso do cotovelo.
          puxar(118, -60, 27, 22, 7, 0.5, 1.5),
          puxar(92, -44, 17, 13, -6, 0.7),
          quebrar({ x: -152, y: -102, rumo: Math.PI + 0.14, queda: 1.55, alto: 52, face: 70, aspera: 2, sem: 67, tom: 0.04 }, [-204, -168, -120, -30]),
          puxar(-172, -105, 7, 11, -18, 0.14, 4, -0.6),
        ]),
        faixaEntalhada([-80, -160, -8, -26], (x, y) => y - 0.14 * x + 400, (x, y) => x + 42 + 0.14 * (y + 88), 16, 6.5, 21),
        // O antebraço até o corte, com o músculo cheio perto do cotovelo.
        aParte([0, -104, 176, 90], [
          membro([[114, -48, 37, 13], [81, -8, 43, 14], [50, 30, 37, 12], [16, 70, 33, 11]], 0.84),
          puxar(96, 2, 20, 46, 8, 0.69, 1.5),
          cordao([[88, -40, 8, -3], [62, -4, 9, -8], [36, 34, 8, -5]]),
          quebrar({ x: 58, y: 20, rumo: RUMO_DO_ANTEBRACO, queda: 1.6, alto: 46, face: 70, aspera: 2, sem: 71, tom: 0.04 }, [0, -30, 130, 90]),
          puxar(46, 35, 6, 10, -16, RUMO_DO_ANTEBRACO, 4, -0.55),
        ]),
        // O resto dele, que escorregou, e a mão de palma para cima.
        aParte([-200, 30, 100, 172], [
          membro([[62, 32, 35, 11], [44, 54, 34, 11], [16, 86, 28, 11], [-10, 116, 25, 11]], 0.84),
          cordao([[40, 46, 8, -4], [18, 74, 8, -7], [0, 100, 7, -4]]),
          quebrar({ x: 40, y: 58, rumo: RUMO_DO_ANTEBRACO - Math.PI, queda: 1.6, alto: 40, face: 70, aspera: 2, sem: 73, tom: 0.04 }, [0, 0, 100, 120]),
          membro([[-14, 117, 26, 12], [-46, 122, 32, 11], [-68, 123, 33, 10]], 0.5, 6),
          ...DEDOS_CAIDOS.flatMap(([x, y, a, b, r]) => [
            membro([[x, y, r, 12], [x + (a - x) * 0.45, y + (b - y) * 0.45, r * 0.98, 14], [a, b, r * 0.76, 9]], 0.8, 3),
            cordao([[x + (a - x) * 0.48, y + (b - y) * 0.48 - r * 0.8, 3.4, -4], [x + (a - x) * 0.48, y + (b - y) * 0.48 + r * 0.8, 3.4, -4]]),
            puxar(x + 2, y, 11, 9, 5),
          ]),
          membro([[-34, 100, 14, 12], [-60, 78, 13, 14], [-84, 66, 11, 11], [-104, 63, 8.6, 7]], 0.8, 5),
          puxar(-58, 124, 18, 15, -7),
          cordao([[-34, 110, 4, -3], [-52, 118, 4, -4], [-62, 138, 4, -3]]),
        ]),
        pedaco([[78, 72], [92, 66], [99, 79], [88, 88], [76, 84]], 24, [0.2, -0.2], 0.04),
        pedaco([[6, 40], [16, 34], [21, 45], [11, 51]], 8, [0.1, 0.2], 0.03),
      ],
      fendas: [
        trinca([[-124, -146], [-108, -118], [-116, -92], [-92, -66]], 41, 1.1, 4),
        trinca([[42, -110], [50, -84], [78, -74], [88, -46]], 43, 1.1, 4),
        trinca([[30, 74], [14, 82], [6, 100]], 47, 0.85, 3),
      ],
    })
    porSombraDoColosso(c, q, e, 30)
    porEscultura(c, q, e, pedra, 61)
  })
}
