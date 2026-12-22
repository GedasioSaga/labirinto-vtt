/**
 * VEIAS E BOLHAS DE CARNE (22/12/2026, família "Gosma, carne e ninho" do item 16 do goal): a carne viva que toma a sala,
 * vista de cima. Passa por cima do piso, do canto e da beira da poça.
 *
 * Como lê a 25% de zoom: uma veia grossa vermelho-vinho, clara no lombo e escura nas duas beiras, que se abre em galhos
 * cada vez mais finos e escuros até virar fio, e incha em bolsas onde se divide. Quem diz "carne", e não "raiz", é a pele
 * molhada: o tubo é de gomos, tem brilho curto em cima de cada um e nenhum risco ao comprido.
 *
 * A primeira versão era um tubo gordo que acabava numa ponta só de cada lado: lia como pimenta, e no risco do Traço, como
 * uma fila de peixes. A segunda abria uma forquilha curta em cada ponta, e lia como garra. Aqui o tronco segue e vira ele
 * mesmo um galho comprido, outro larga para o lado oposto, e todos afinam depressa no começo e devagar no fim.
 *
 * NO TRAÇO riscam a veia, a fina e a verde. O tronco de cada módulo começa e acaba na mesma altura e na mesma grossura
 * (`EMENDA`), e os galhos de um correm por cima do tronco do outro: reto ou torto, o risco vira uma trança. Com as pontas
 * cortadas retas, a emenda virava degrau de escada quando o rumo ficava entre dois dos oito desenhos.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { norma } from '../../texturas/meioTermo/moveis/apoioDaGosmaECarne'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { emGrade, paraFora } from './_chaoSujo'
import { galhada, longeDoTrecho, trechosDoRamo, type Galhada, type Ramo, type Trecho } from './_copasAbertasGalhos'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { PX } from './_ondas'
import { cobrir, firme } from './_superficieDaAgua'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const CASAS = 2.4
/** O passo do Traço, em frações do tamanho, e a que distância do meio (px) um módulo encontra o outro. */
const ESPACO = 0.5
const EMENDA = (ESPACO * CASAS * PX) / 2
/** Até onde (px do meio) um galho pode ir: dali para fora o desenho sairia do quadro em algum giro. */
const CABE = 62.5

interface Pele {
  /** Da beira ao alto: cinco tons. */
  readonly escada: readonly Rgb[]
  readonly brilho: Rgb
}

const CARNE: Pele = { escada: ['#722938', '#8a3240', '#a43e4a', '#bd585b', '#d27e78'].map(rgb), brilho: rgb('#f2c9bd') }
const DOENTE: Pele = { escada: ['#4e5e32', '#677a45', '#8aa26c', '#a6b66a', '#c2cd8e'].map(rgb), brilho: rgb('#e8edca') }

// ---------- os desenhos ----------

/** Um nó do caminho: o lugar e o raio, em px, com a veia correndo para a direita. */
type No = readonly [x: number, y: number, raio: number]
/** Um galho que cresce: o rumo em que larga (radianos), o comprimento, o raio no pé e quanto ele ainda vira até a ponta. */
type Broto = readonly [rumo: number, comprimento: number, grosso: number, torce: number]
/** Um galho de lado: em que altura do tronco (o `x`) ele larga e como cresce. */
type Filha = readonly [x: number, broto: Broto]

interface Feitio {
  /** O tronco: de uma emenda à outra é ele, e dali para fora afina até virar galho. */
  readonly tronco: readonly No[]
  /** O outro lado, quando o tronco se abre num olho, e os galhos que largam dele. */
  readonly irmao?: readonly No[]
  readonly doIrmao?: readonly Filha[]
  readonly filhas: readonly Filha[]
  /** A veia fina que cruza por cima. */
  readonly cinta: readonly No[]
}

const E = EMENDA
const R = 6.6
const PI = Math.PI

const FEITIOS: readonly Feitio[] = [
  // Em S mole.
  {
    tronco: [[-55, -30, 0.6], [-57, -19, 2.3], [-47, -7, 4.6], [-E, 0, R], [-17, 9, 8.6], [4, 4, 9.6], [19, -6, 8.4], [E, 0, R], [47, 9, 4.6], [56, 20, 2.4], [54, 32, 0.6]],
    filhas: [[-27, [PI - 0.45, 40, 4.8, -0.9]], [27, [-0.45, 40, 4.8, -0.8]], [-12, [1, 50, 5, -0.9]], [6, [-1.9, 48, 5, 0.9]], [16, [1.4, 34, 3.8, 0.8]]],
    cinta: [[-60, 14, 0.6], [-44, 19, 2.2], [-22, 0, 3.1], [-4, -10, 3.2], [16, 6, 3.2], [36, 16, 2.4], [56, 25, 0.6]],
  },
  // Em arco para cima.
  {
    tronco: [[-52, 34, 0.6], [-55, 22, 2.3], [-46, 8, 4.6], [-E, 0, R], [-18, -11, 8.4], [1, -15, 9.8], [18, -9, 8.6], [E, 0, R], [46, 8, 4.6], [57, 17, 2.4], [56, 28, 0.6]],
    filhas: [[-27, [PI + 0.5, 38, 4.6, 0.9]], [26, [-0.5, 40, 4.8, -0.9]], [-6, [-1.2, 46, 5, 0.8]], [8, [1.9, 48, 5, -0.8]], [-16, [1.5, 36, 3.8, 0.8]]],
    cinta: [[-58, -20, 0.6], [-42, -16, 2.3], [-24, -4, 3.1], [-6, 2, 3], [10, -12, 3.2], [28, -22, 2.4], [50, -34, 0.6]],
  },
  // Em Z.
  {
    tronco: [[-57, -25, 0.6], [-56, -14, 2.4], [-46, -3, 4.6], [-E, 0, R], [-20, 13, 8.8], [-3, 8, 9.4], [11, -13, 9], [23, -11, 7.8], [E, 0, R], [46, 3, 4.6], [57, -5, 2.6], [59, -18, 0.6]],
    filhas: [[-26, [PI - 0.6, 36, 4.6, -0.8]], [28, [0.7, 40, 4.8, 0.8]], [-10, [1.7, 44, 4.8, -0.9]], [14, [-1.7, 42, 4.6, 0.9]], [2, [0.9, 46, 4.6, -0.8]]],
    cinta: [[-54, 30, 0.6], [-40, 25, 2.2], [-22, 9, 3.1], [-12, -8, 3], [6, -4, 3.2], [24, 10, 2.6], [42, 14, 1.8], [57, 25, 0.6]],
  },
  // O olho: abre em dois e fecha de novo.
  {
    tronco: [[-55, -28, 0.6], [-56, -16, 2.4], [-46, -5, 4.6], [-E, 0, R], [-18, -10, 6.4], [0, -15, 6.2], [18, -10, 6.6], [E, 0, R], [46, -6, 4.6], [56, -17, 2.4], [54, -31, 0.6]],
    irmao: [[-E, 0, R], [-19, 9, 7.2], [0, 14, 7.8], [19, 9, 7], [E, 0, R]],
    doIrmao: [[-6, [2, 44, 4.8, -0.8]], [12, [0.9, 40, 4.2, 0.8]]],
    filhas: [[-30, [PI - 0.5, 38, 4.8, -0.8]], [30, [0.5, 38, 4.8, 0.9]], [-4, [-1.1, 46, 4.4, -0.8]]],
    cinta: [[-57, 24, 0.6], [-42, 20, 2.3], [-20, 16, 3], [-4, 2, 3.2], [10, -10, 3.2], [26, -18, 2.6], [46, -38, 0.6]],
  },
  // Em arco fundo para baixo.
  {
    tronco: [[-58, -22, 0.6], [-57, -10, 2.4], [-46, -4, 4.6], [-E, 0, R], [-19, 14, 8.6], [1, 20, 9.8], [19, 13, 8.8], [E, 0, R], [46, -9, 4.6], [54, -21, 2.4], [51, -34, 0.6]],
    filhas: [[-29, [PI - 0.3, 38, 4.8, -1]], [29, [0.45, 40, 4.8, 0.8]], [-12, [1.9, 38, 4.4, -0.9]], [2, [-1.3, 50, 5, -0.9]], [14, [1.2, 38, 4.4, 0.8]]],
    cinta: [[-53, -32, 0.6], [-40, -16, 2.2], [-26, 4, 3], [-12, 22, 3.1], [6, 14, 3.1], [20, -4, 2.8], [30, -22, 2], [42, -44, 0.6]],
  },
  // Quase reto e gordo.
  {
    tronco: [[-53, 32, 0.6], [-56, 20, 2.4], [-47, 7, 4.6], [-E, 0, R], [-17, -5, 9.2], [0, 2, 11], [17, 5, 9], [E, 0, R], [47, -8, 4.6], [56, -19, 2.4], [54, -31, 0.6]],
    filhas: [[-28, [PI + 0.45, 40, 4.8, 0.9]], [28, [0.5, 40, 4.8, 0.9]], [-12, [-1.2, 48, 5, 0.8]], [0, [1.7, 46, 5, -0.8]], [12, [-1.6, 38, 4, -0.8]]],
    cinta: [[-60, 12, 0.6], [-44, 16, 2.2], [-26, -6, 3.1], [-10, -16, 3], [8, -2, 3.2], [20, 16, 2.8], [38, 24, 1.9], [52, 34, 0.6]],
  },
  // Em S apertado.
  {
    tronco: [[-57, -26, 0.6], [-57, -15, 2.4], [-46, -3, 4.6], [-E, 0, R], [-22, -11, 8.2], [-7, -4, 9.4], [6, 11, 9.6], [21, 10, 8.4], [E, 0, R], [46, -8, 4.6], [56, -14, 2.6], [58, -23, 0.6]],
    filhas: [[-29, [PI - 0.5, 40, 4.8, -0.9]], [29, [0.6, 38, 4.6, 0.8]], [-12, [-1.5, 46, 4.8, 0.9]], [10, [1.6, 44, 4.8, -0.8]], [4, [-0.8, 48, 4.6, -0.7]]],
    cinta: [[-50, 36, 0.6], [-38, 24, 2.2], [-24, 6, 2.9], [-12, -12, 3.1], [6, -4, 3], [20, 14, 3], [34, 24, 2.2], [52, 32, 0.6]],
  },
  // Sobe de lado e volta.
  {
    tronco: [[-54, 30, 0.6], [-57, 18, 2.4], [-47, 5, 4.6], [-E, 0, R], [-15, 3, 9], [2, -9, 9.6], [17, -15, 8.6], [E, 0, R], [46, 9, 4.6], [55, 20, 2.4], [52, 33, 0.6]],
    filhas: [[-28, [PI + 0.5, 40, 4.8, 0.8]], [28, [-0.5, 40, 4.8, -0.8]], [-10, [1.3, 50, 5, -0.8]], [8, [1.8, 40, 4.4, 0.8]], [-4, [-1.7, 42, 4.6, 0.9]]],
    cinta: [[-57, -22, 0.6], [-40, -20, 2.3], [-20, -8, 3.1], [-6, 8, 3.1], [12, 0, 3.1], [26, -20, 2.6], [42, -40, 0.6]],
  },
]

/** Uma bexiga do cacho, em casas: o meio, os dois raios e o giro. */
type Bexiga = readonly [x: number, y: number, rx: number, ry: number, ang: number]

/** Os oito cachos, da que fica embaixo à que fica em cima. */
const CACHOS: readonly (readonly Bexiga[])[] = [
  [[-0.7, 0.28, 0.2, 0.15, 0.4], [0.74, -0.12, 0.18, 0.14, -0.5], [0.3, 0.6, 0.24, 0.17, 0.2], [-0.2, -0.6, 0.16, 0.13, 0], [0.42, -0.42, 0.28, 0.2, 0.6], [-0.42, -0.22, 0.36, 0.27, 0.7], [0.46, 0.16, 0.32, 0.25, -0.3], [-0.04, 0.14, 0.46, 0.35, 0.35], [-0.42, 0.52, 0.14, 0.11, 0]],
  [[0.8, 0.12, 0.15, 0.12, 0.3], [0.18, -0.56, 0.2, 0.15, 0.2], [-0.74, 0.44, 0.17, 0.13, 0], [0.12, 0.56, 0.24, 0.17, -0.4], [0.52, -0.22, 0.31, 0.22, 0.5], [0.46, 0.28, 0.25, 0.19, 0.2], [-0.32, 0, 0.54, 0.4, -0.35], [0.14, 0.1, 0.18, 0.14, 0]],
  [[-0.72, -0.4, 0.2, 0.15, 0.6], [0.76, 0.4, 0.18, 0.14, 0.4], [-0.42, -0.16, 0.36, 0.26, 0.5], [0.44, 0.26, 0.38, 0.28, 0.4], [0.14, -0.34, 0.25, 0.18, -0.3], [-0.16, 0.44, 0.25, 0.18, 0.3], [0.02, 0.04, 0.39, 0.3, 0.8], [0.44, -0.3, 0.13, 0.1, 0]],
  [[-0.06, 0.68, 0.17, 0.13, 0], [0.04, -0.6, 0.2, 0.15, 0.3], [-0.82, 0.02, 0.14, 0.11, 0], [0.82, -0.1, 0.16, 0.12, 0], [-0.38, 0.06, 0.44, 0.33, 0.9], [0.38, -0.04, 0.45, 0.34, -0.6], [0.02, 0.4, 0.23, 0.17, 0.1], [-0.02, -0.28, 0.17, 0.13, 0]],
  [[-0.6, -0.38, 0.24, 0.17, 0.5], [0.62, -0.38, 0.2, 0.15, -0.4], [-0.64, 0.28, 0.26, 0.19, -0.5], [0.58, 0.4, 0.25, 0.18, 0.4], [0.06, -0.5, 0.31, 0.22, 0.1], [-0.06, 0.52, 0.31, 0.22, -0.2], [0.38, 0, 0.32, 0.26, 0.3], [-0.22, 0.02, 0.4, 0.31, 0.4]],
  [[-0.76, 0.3, 0.16, 0.12, 0], [0.76, 0.26, 0.2, 0.15, 0.3], [0.64, -0.36, 0.24, 0.17, -0.5], [-0.54, -0.46, 0.21, 0.15, 0.5], [0.32, 0.56, 0.23, 0.17, 0.2], [0, -0.02, 0.6, 0.44, 0.25], [-0.44, 0.42, 0.22, 0.17, -0.3]],
  [[0, -0.72, 0.16, 0.12, 0], [0.54, -0.38, 0.21, 0.16, 0.3], [-0.6, -0.22, 0.23, 0.17, 0.4], [0.78, 0.2, 0.17, 0.13, 0], [-0.32, 0.36, 0.42, 0.3, -0.25], [0.38, 0.24, 0.38, 0.29, 0.5], [0.04, -0.3, 0.37, 0.28, 0.2], [0.02, 0.12, 0.16, 0.12, 0], [-0.76, 0.4, 0.14, 0.11, 0]],
  [[-0.8, -0.16, 0.17, 0.13, 0.2], [-0.08, -0.64, 0.19, 0.14, 0], [0.68, 0.42, 0.22, 0.16, 0.5], [0, 0.6, 0.25, 0.18, 0.1], [-0.5, 0.24, 0.34, 0.25, -0.5], [0.48, -0.2, 0.44, 0.32, 0.45], [-0.14, -0.16, 0.36, 0.28, 0.2], [0.16, 0.28, 0.25, 0.19, -0.2]],
]

// ---------- o caminho ----------

/** Px entre dois pontos do caminho, e o raio em que um galho acaba. */
const PASSO = 5
const PONTA = 0.55

interface Tubo extends Ramo {
  readonly rumos: readonly number[]
}

function comRumos(pontos: readonly Ponto[], raios: readonly number[]): Tubo {
  const fim = pontos.length - 1
  const rumos = pontos.map((_, i) => {
    const a = pontos[Math.max(0, i - 1)]
    const b = pontos[Math.min(fim, i + 1)]
    return Math.atan2(b[1] - a[1], b[0] - a[0])
  })
  return { pontos, raios, rumos }
}

/** A curva que passa por todos os nós; o raio vai junto. */
function curva(nos: readonly No[]): Tubo {
  const fim = nos.length - 1
  const pontos: Ponto[] = []
  const raios: number[] = []
  for (let i = 0; i < fim; i += 1) {
    const [a, b, c, d] = [nos[Math.max(0, i - 1)], nos[i], nos[i + 1], nos[Math.min(fim, i + 2)]]
    const passos = Math.max(2, Math.round(norma(c[0] - b[0], c[1] - b[1]) / PASSO))
    for (let k = 0; k < passos; k += 1) {
      const t = k / passos
      const em = (q: 0 | 1 | 2): number => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)
      pontos.push([em(0), em(1)])
      raios.push(Math.max(PONTA, em(2)))
    }
  }
  pontos.push([nos[fim][0], nos[fim][1]])
  raios.push(nos[fim][2])
  return comRumos(pontos, raios)
}

/** Px de um gomo do tronco, e quanto o tubo aperta entre dois. */
const GOMO = 15
const APERTO = 0.085

/** O tronco em gomos: o tubo engorda e aperta, e no aperto a pele dobra. Onde larga um galho ele incha. Perto das emendas não muda de grossura. */
function emGomos(t: Tubo, galhos: readonly number[]): Tubo {
  let andado = 0
  const raios = t.raios.map((r, i) => {
    const [x, y] = t.pontos[i]
    if (i > 0) andado += norma(x - t.pontos[i - 1][0], y - t.pontos[i - 1][1])
    const solto = passoSuave(EMENDA - 2, EMENDA - 14, Math.abs(x))
    const incha = Math.max(0, ...galhos.map((g) => Math.exp(-(((x - g) / 7) ** 2))))
    return r * (1 - APERTO * solto * Math.cos((VOLTA * andado) / GOMO) + 0.16 * solto * incha)
  })
  return { ...t, raios }
}

/** Quanto (radianos) o galho serpenteia; o segundo da forquilha vai quase reto. */
const SERPENTEIA = 0.55
const QUASE_RETO = 0.2

/** Um galho cresce: larga num rumo, serpenteia, vira e afina até a ponta. O que sairia do quadro encurta. */
function crescer(de: Ponto, [rumo0, comprimento, grosso, torce]: Broto, semente: number, serpenteia = SERPENTEIA): Tubo {
  const passos = Math.max(3, Math.round(comprimento / PASSO))
  const fase = hash(semente, 3, 881)
  const tentar = (corta: number): Tubo => {
    const pontos: Ponto[] = [de]
    const raios = [grosso]
    let [x, y] = de
    for (let i = 1; i <= passos; i += 1) {
      const t = i / passos
      const rumo = rumo0 + torce * t ** 1.3 + serpenteia * passoSuave(0, 0.3, t) * Math.sin(VOLTA * (1.25 * t + fase))
      x += (Math.cos(rumo) * comprimento * corta) / passos
      y += (Math.sin(rumo) * comprimento * corta) / passos
      pontos.push([x, y])
      raios.push(PONTA + (grosso - PONTA) * (1 - t) ** 1.15 * (1 + 0.24 * ruido(i * 0.6, semente * 3.7)))
    }
    return corta < 0.35 || pontos.every(([px, py]) => norma(px, py) < CABE) ? comRumos(pontos, raios) : tentar(corta * 0.88)
  }
  return tentar(1)
}

/** O galho e a forquilha dele. O segundo não vira de volta nem serpenteia: cruzando o primeiro, os dois fechavam um furo de agulha. */
function comForquilha(de: Ponto, broto: Broto, semente: number): Tubo[] {
  const galho = crescer(de, broto, semente)
  const sorte = (k: number): number => hash(semente, k, 882)
  const lado = sorte(1) < 0.5 ? -1 : 1
  const k = Math.round((0.34 + 0.24 * sorte(2)) * (galho.pontos.length - 1))
  return [galho, crescer(galho.pontos[k], [galho.rumos[k] + lado * (0.92 + 0.3 * sorte(4)), broto[1] * (0.46 + 0.2 * sorte(3)), galho.raios[k] * 0.82, lado * 0.12], semente + 311, QUASE_RETO)]
}

interface Jeito {
  readonly pele: Pele
  /** Vezes o raio e vezes o comprimento dos galhos do desenho. */
  readonly grossura: number
  readonly galhos: number
  /** Vezes o quanto o tronco sai da reta. */
  readonly ondula: number
  /** Qual dos oito caminhos o desenho 0 usa, e se ele vem virado no espelho. */
  readonly comeca: number
  readonly espelho: boolean
  /** Em quantas divisas do tronco a pele incha numa bolsinha: uma, ou uma em cada ponta do miolo. */
  readonly bolsinhas?: 1 | 2
  /** Os dois raios da bolsa grande, em px. Com ela o tronco só se divide nas pontas, e a veia fina passa por cima. */
  readonly bolsa?: Ponto
  readonly verrugas?: number
}

interface Tubos {
  /** O tronco vem primeiro. */
  readonly debaixo: readonly Tubo[]
  readonly deCima?: Tubo
  /** Em que pontos do tronco ele se divide, da esquerda para a direita. */
  readonly divisas: readonly number[]
}

/** O tronco se abre em dois: só na grossa, e nunca onde há bolsa. */
const temOlho = (j: Jeito, semente: number): boolean => j.grossura > 0.8 && j.bolsa === undefined && FEITIOS[(semente + j.comeca) % FEITIOS.length].irmao !== undefined

function tubosDe(semente: number, j: Jeito): Tubos {
  const qual = (semente + j.comeca) % FEITIOS.length
  const f = FEITIOS[qual]
  const v = j.espelho ? -1 : 1
  const noJeito = ([x, y, raio]: No): No => [x, y * v * j.ondula, raio * j.grossura]
  const noBroto = ([rumo, comprimento, grosso, torce]: Broto): Broto => [rumo * v, comprimento * j.galhos, grosso * j.grossura ** 0.8, torce * v]
  const daVez = (qual + (j.espelho ? 40 : 0)) * 100
  const irmao = temOlho(j, semente) ? f.irmao : undefined
  const erguer = (nos: readonly No[], filhas: readonly Filha[]): Tubo => emGomos(curva(nos.map(noJeito)), filhas.map(([x]) => x))
  const emQue = (mae: Tubo, x: number): number => mae.pontos.reduce((melhor, p, n) => (Math.abs(p[0] - x) < Math.abs(mae.pontos[melhor][0] - x) ? n : melhor), 0)
  const largar = (mae: Tubo, filhas: readonly Filha[], salto: number): Tubo[] => filhas.flatMap(([x, b], i) => comForquilha(mae.pontos[emQue(mae, x)], noBroto(b), daVez + salto + i))
  const filhas = j.bolsa === undefined ? f.filhas : f.filhas.filter(([x]) => Math.abs(x) > 20)
  const tronco = erguer(f.tronco, filhas)
  const tubos = [tronco]
  if (irmao !== undefined) {
    const outro = erguer(irmao, f.doIrmao ?? [])
    tubos.push(outro, ...largar(outro, f.doIrmao ?? [], 20))
  }
  tubos.push(...largar(tronco, filhas, 0))
  const divisas = filhas.map(([x]) => x).filter((x) => Math.abs(x) < 20).sort((a, b) => a - b).map((x) => emQue(tronco, x))
  return { debaixo: tubos, divisas, deCima: j.bolsa === undefined ? undefined : curva(f.cinta.map(([x, y, raio]): No => [x, y * v, raio])) }
}

function noGiro(t: Tubo, giro: number): Tubo {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  return { raios: t.raios, rumos: t.rumos.map((r) => r + giro), pontos: t.pontos.map(([x, y]): Ponto => [x * co - y * si, x * si + y * co]) }
}

// ---------- a pele ----------

/** O tom do lombo, quanto a pele escurece até a beira e quanto o lado da luz sobe e o outro desce. */
const NO_LOMBO = 0.92
const NA_BEIRA = 0.6
const DE_LADO = 0.44
/** Quanto o galho escurece até a ponta fina: o olho vai para o tronco. */
const NO_FIO = 0.3
/** Px de diferença entre dois galhos vizinhos até a pele de um deixar de se misturar com a do outro. */
const DIVISA = 5

function tomDaPele({ escada }: Pele, luz: number): Rgb {
  let cor = misturar(escada[0], escada[1], passoSuave(0.1, 0.34, luz))
  cor = misturar(cor, escada[2], passoSuave(0.42, 0.58, luz))
  cor = misturar(cor, escada[3], passoSuave(0.74, 0.88, luz))
  return misturar(cor, escada[4], passoSuave(0.94, 1.04, luz))
}

const pintar = (s: Float32Array, cor: Rgb): void => {
  s[0] = cor[0]
  s[1] = cor[1]
  s[2] = cor[2]
}

/** O ponto visto do trecho: o raio ali, onde ele cai na largura (-1 a 1) e quantos px de veia já passaram. */
interface NoTrecho {
  readonly raio: number
  readonly lado: number
  readonly aoLongo: number
  /** Para que lado da largura fica a luz, de -1 a 1. */
  readonly naLuz: number
}

function noTrecho(t: Trecho, x: number, y: number): NoTrecho {
  const comprimento = Math.sqrt(t.l2)
  const ex = t.dx / comprimento
  const ey = t.dy / comprimento
  const px = x - t.ax
  const py = y - t.ay
  const u = Math.min(comprimento, Math.max(0, px * ex + py * ey))
  const raio = t.ra + (t.afina * u) / comprimento
  return { raio, lado: (-px * ey + py * ex) / raio, aoLongo: t.de + u, naLuz: -ey * LUZ_X + ex * LUZ_Y }
}

/** O brilho curto da pele molhada: um risco deitado ao comprido, do lado da luz. */
function brilhoDoGomo(s: Float32Array, a: NoTrecho, pele: Pele, doMeio: number, longo: number, forca: number, escala: number): void {
  const de = Math.max(0, Math.abs(doMeio) - longo)
  const ate = (a.lado - 0.42 * a.naLuz) * a.raio
  cobrir(s, pele.brilho, forca * firme(norma(de, ate) - Math.max(0.5, a.raio * 0.12), escala))
}

/** A dobra entre dois gomos: um arco escuro que abraça o tubo, com o lábio claro antes dele. */
function dobraDoGomo(s: Float32Array, a: NoTrecho, pele: Pele, daDobra: number, sorte: number, forca: number, escala: number): void {
  const arco = daDobra + a.raio * 0.26 * a.lado * a.lado
  const some = passoSuave(1.05, 0.25, Math.abs(a.lado - 0.7 * (sorte - 0.5)))
  cobrir(s, pele.escada[0], 0.7 * forca * some * firme(Math.abs(arco) - 0.85 * some, escala))
  cobrir(s, pele.escada[4], 0.34 * forca * some * firme(Math.abs(arco + 1.7) - 0.6 * some, escala))
}

/** `tronco` = tem gomos; os galhos só levam brilho. */
function marcasDaPele(s: Float32Array, a: NoTrecho, pele: Pele, numero: number, tronco: boolean, inteira: number, escala: number): void {
  if (a.raio < 1.8) return
  const gomo = tronco ? GOMO : Math.max(8, a.raio * 3)
  const vez = Math.floor(a.aoLongo / gomo)
  const sorte = (k: number): number => hash(vez, numero, 300 + k)
  const noGomo = a.aoLongo - vez * gomo
  if (tronco) {
    // A dobra mora no aperto, entre um gomo e o seguinte: cada ponto pergunta pela mais perto.
    const [daDobra, qual] = noGomo < gomo / 2 ? [noGomo, vez] : [noGomo - gomo, vez + 1]
    if (qual > 0) dobraDoGomo(s, a, pele, daDobra, hash(qual, numero, 341), inteira, escala)
  }
  if (sorte(4) < (tronco ? 0.86 : 0.6)) brilhoDoGomo(s, a, pele, noGomo - gomo * (0.46 + 0.1 * sorte(6)), a.raio * (0.2 + 0.24 * sorte(5)), 0.84 * inteira, escala)
}

/** Os fios finos por baixo da pele esticada: a crista do ruído, que corre e se cruza. */
function fiosDaPele(s: Float32Array, x: number, y: number, onde: number, pele: Pele, forca: number, escala: number): void {
  const n = ruido(x * 0.06 + onde, y * 0.06 + onde * 0.7) + 0.35 * ruido(x * 0.15 + onde * 2, y * 0.15)
  cobrir(s, pele.escada[1], forca * firme(Math.abs(n) * 12 - 0.4, escala))
}

/** `troncos` = quantos dos primeiros tubos têm gomos. */
function texturaDaVeia({ forma, perto }: Galhada, pele: Pele, semente: number, troncos: number): Textura {
  return (_u, _v, x, y, _p, s, escala) => {
    let meu: Trecho | undefined
    let vizinho: Trecho | undefined
    let menor = Infinity
    let doVizinho = Infinity
    for (const t of perto(x, y)) {
      const longe = longeDoTrecho(t, x, y)
      if (longe < menor) {
        if (meu !== undefined && meu.galho !== t.galho) {
          vizinho = meu
          doVizinho = menor
        }
        menor = longe
        meu = t
      } else if (longe < doVizinho && meu !== undefined && meu.galho !== t.galho) {
        doVizinho = longe
        vizinho = t
      }
    }
    if (meu === undefined) return
    const a = noTrecho(meu, x, y)
    let raio = a.raio
    let inteira = 1
    if (vizinho !== undefined && doVizinho - menor < DIVISA) {
      inteira = passoSuave(0, DIVISA, doVizinho - menor)
      raio = (a.raio * (1 + inteira) + noTrecho(vizinho, x, y).raio * (1 - inteira)) / 2
    }
    // A altura da pele sai da distância até a beira, e não do galho: na forquilha os dois viram um volume só.
    const daBeira = -forma.d(x, y)
    const q = Math.min(1, Math.max(0, 1 - daBeira / raio))
    const [fx, fy] = paraFora(forma, x, y)
    const olha = fx * LUZ_X + fy * LUZ_Y
    const luz = NO_LOMBO - NO_FIO * passoSuave(7, 1.6, raio) - NA_BEIRA * q * q + q * olha * DE_LADO + 0.22 * ruido(a.aoLongo * 0.07 + meu.galho * 5.3, a.lado * 1.3 + semente * 2.1)
    pintar(s, tomDaPele(pele, luz))
    const tronco = meu.galho < troncos
    if (tronco) fiosDaPele(s, x, y, semente * 4.7, pele, 0.55 * (1 - q * 0.6), escala)
    marcasDaPele(s, a, pele, meu.galho * 40 + semente, tronco, inteira, escala)
    // A beira escura: larga do lado de lá da luz, um fio do lado de cá.
    const larga = Math.min(raio * 0.36, 1 + 1.2 * passoSuave(0.4, -0.5, olha))
    cobrir(s, pele.escada[0], (0.7 + 0.24 * passoSuave(0.3, -0.5, olha)) * firme(daBeira - larga, escala))
  }
}

// ---------- a bexiga ----------

interface Bola {
  readonly x: number
  readonly y: number
  readonly rx: number
  readonly ry: number
  readonly ang: number
  readonly numero: number
}

/** O ponto na bexiga: de 0 no meio a 1 na beira, que não é uma elipse certa, porque a pele cede. */
function naBola(b: Bola): (x: number, y: number) => { q: number; px: number; py: number } {
  const [co, si] = [Math.cos(b.ang), Math.sin(b.ang)]
  const [a1, a2] = [VOLTA * hash(b.numero, 1, 71), VOLTA * hash(b.numero, 2, 71)]
  const [c2, s2, c3, s3] = [0.055 * Math.cos(a1), 0.055 * Math.sin(a1), 0.035 * Math.cos(a2), 0.035 * Math.sin(a2)]
  return (x, y) => {
    const [dx, dy] = [x - b.x, y - b.y]
    const px = (dx * co + dy * si) / b.rx
    const py = (dy * co - dx * si) / b.ry
    const h = norma(px, py) + 1e-6
    const [c, s] = [px / h, py / h]
    const [cc, ss] = [c * c - s * s, 2 * s * c]
    return { q: h / (1 + c2 * cc + s2 * ss + c3 * (cc * c - ss * s) + s3 * (ss * c + cc * s)), px, py }
  }
}

function formaDaBola(b: Bola): Forma {
  const onde = naBola(b)
  const [co, si] = [Math.cos(b.ang), Math.sin(b.ang)]
  const [ex, ey] = [1.1 * norma(b.rx * co, b.ry * si), 1.1 * norma(b.rx * si, b.ry * co)]
  const menor = Math.min(b.rx, b.ry)
  return { b: [b.x - ex, b.y - ey, b.x + ex, b.y + ey], d: (x, y) => (onde(x, y).q - 1) * menor }
}

/** A bexiga cheia: o anel escuro, a luz que atravessa a pele e volta clara embaixo, os fios de sangue e o ponto de luz. */
function texturaDaBexiga(b: Bola, pele: Pele): Textura {
  const onde = naBola(b)
  const [co, si] = [Math.cos(b.ang), Math.sin(b.ang)]
  const menor = Math.min(b.rx, b.ry)
  const fios = menor > 12 ? 7 : menor > 7 ? 4 : 0
  // Umas mais cheias e pálidas, outras mais fundas: todas iguais liam como um cacho de cerejas.
  const cheia = 0.34 * (hash(b.numero, 3, 71) - 0.42)
  return (_u, _v, x, y, _p, s, escala) => {
    const { q: inteiro, px, py } = onde(x, y)
    const q = Math.min(1, inteiro)
    // Para onde a pele olha ali: para fora da elipse, no referencial da tela.
    const [ex, ey] = [px / b.rx, py / b.ry]
    const m = norma(ex, ey) + 1e-6
    const olha = ((ex * co - ey * si) * LUZ_X + (ex * si + ey * co) * LUZ_Y) / m
    const volta = passoSuave(0.3, 0.86, -olha * q) * passoSuave(1, 0.8, q)
    const luz = 0.62 + cheia + 0.2 * q * olha - 0.16 * q * q + 0.46 * volta + 0.14 * ruido(x * 0.06 + b.numero, y * 0.06)
    pintar(s, tomDaPele(pele, luz))
    const daBeira = (1 - q) * menor
    // Os fios de sangue sobem da beira para o alto, e afinam.
    for (let i = 0; i < fios; i += 1) {
      const rumo = VOLTA * ((i + 0.7 * hash(b.numero, i, 61)) / fios) + 0.7 * Math.sin(q * 4.4 + i * 2.1)
      const ate = 0.3 + 0.3 * hash(b.numero, i, 62)
      if (q < ate) continue
      let a = Math.atan2(py, px) - rumo
      a -= Math.round(a / VOLTA) * VOLTA
      const abre = 0.34 * passoSuave(ate + 0.3, 1, q)
      cobrir(s, pele.escada[0], 0.6 * firme(Math.abs(Math.abs(a) - abre) * q * menor - 0.8 * passoSuave(ate, 1, q), escala))
    }
    const larga = Math.min(menor * 0.17, 1.1 + 0.9 * passoSuave(0.4, -0.5, olha))
    // O risco claro embaixo: a luz que entrou em cima e sai do outro lado.
    const naCurva = passoSuave(0.6, 0.94, -olha)
    cobrir(s, pele.escada[4], 0.9 * naCurva * firme(Math.abs(daBeira - larga - menor * 0.13) - menor * 0.075 * naCurva, escala))
    cobrir(s, pele.escada[0], (0.74 + 0.16 * passoSuave(0.3, -0.5, olha)) * firme(daBeira - larga, escala))
    // O ponto de luz: um ovo deitado na curva da pele, e o pingo dele.
    const [bx, by] = [x - b.x - LUZ_X * menor * 0.54, y - b.y - LUZ_Y * menor * 0.54]
    const aoLongo = -bx * LUZ_Y + by * LUZ_X
    const paraLuz = bx * LUZ_X + by * LUZ_Y + (aoLongo * aoLongo) / (menor * 1.1)
    cobrir(s, pele.brilho, 0.9 * firme((norma(aoLongo / 0.23, paraLuz / 0.095) / menor - 1) * menor * 0.1, escala))
    cobrir(s, pele.brilho, 0.75 * firme(norma(aoLongo - menor * 0.38, paraLuz + menor * 0.02) - Math.max(0.5, menor * 0.05), escala))
  }
}

function porBexiga(c: ContextoDoCarimbo, cena: Cena, b: Bola, pele: Pele, sombra: number): Forma {
  const forma = formaDaBola(b)
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: pele.escada[2] }, { textura: texturaDaBexiga(b, pele), bisel: 0, contorno: 0, semente: b.numero, projeta: { dist: sombra, forca: 0.4, suave: 1.2 } }))
  return forma
}

/** A soma das bexigas medida uma vez, para a sombra do chão não perguntar a cada uma. */
function somadas(formas: readonly Forma[]): Forma {
  const lado = (k: 0 | 1 | 2 | 3, f: (...v: number[]) => number): number => f(...formas.map((q) => q.b[k]))
  const caixa: Forma['b'] = [lado(0, Math.min) - 3, lado(1, Math.min) - 3, lado(2, Math.max) + 3, lado(3, Math.max) + 3]
  return { b: caixa, d: emGrade(caixa, 2, (x, y) => Math.min(...formas.map((f) => f.d(x, y)))).d }
}

// ---------- os carimbos ----------

function porVeias(c: ContextoDoCarimbo, cena: Cena, tubos: readonly Tubo[], pele: Pele, troncos: number): void {
  const g = galhada(tubos.flatMap(trechosDoRamo), 4, 6)
  cena.sombras.push({ forma: g.forma, z: 2.4, suave: 1.4, forca: 0.34 }, { forma: g.forma, z: 6, suave: 2.6, forca: 0.24 })
  cena.partes.push(c.peca(g.forma, { classe: 'liso', rgb: pele.escada[2] }, { textura: texturaDaVeia(g, pele, c.semente, troncos), bisel: 0, contorno: 0, semente: 3 + c.semente }))
}

/** A veia fina por cima: faz sombra no tronco que ela cruza. */
function porCinta(c: ContextoDoCarimbo, cena: Cena, tubo: Tubo, pele: Pele): void {
  const g = galhada(trechosDoRamo(tubo, 60), 7, 6)
  cena.sombras.push({ forma: g.forma, z: 3.4, suave: 1.3, forca: 0.3 })
  cena.partes.push(c.peca(g.forma, { classe: 'liso', rgb: pele.escada[2] }, { textura: texturaDaVeia(g, pele, c.semente + 9, 0), bisel: 0, contorno: 0, semente: 23, projeta: { dist: 2.6, forca: 0.46, suave: 1.1 } }))
}

function montarVeia(c: ContextoDoCarimbo, cena: Cena, j: Jeito): void {
  cena.corDoPiso = j.pele.escada[0]
  const { debaixo, deCima, divisas } = tubosDe(c.semente, j)
  const tubos = debaixo.map((t) => noGiro(t, c.giro))
  porVeias(c, cena, tubos, j.pele, temOlho(j, c.semente) ? 2 : 1)
  const sorte = sorteioDaPeca(c.semente, 14100)
  const tronco = tubos[0]
  /** Um ponto ao lado do tronco: `u` px para a frente e `v` px para o lado do ponto `k` dele. */
  const aoLado = (k: number, u: number, v: number): Ponto => {
    const [[x, y], ang] = [tronco.pontos[k], tronco.rumos[k]]
    return [x + Math.cos(ang) * u - Math.sin(ang) * v, y + Math.sin(ang) * u + Math.cos(ang) * v]
  }
  if (j.bolsa !== undefined) {
    const [rx, ry] = [j.bolsa[0] * (0.92 + 0.16 * sorte(0, 7)), j.bolsa[1] * (0.92 + 0.16 * sorte(0, 8))]
    const k = Math.round((0.44 + 0.12 * sorte(0, 6)) * (tronco.pontos.length - 1))
    const ang = tronco.rumos[k]
    const lado = sorte(0, 9) < 0.5 ? -1 : 1
    // Fora do meio do tronco e com as pequenas de um lado só: no meio certo, com galho dos dois lados, lia como carrapato.
    const sacos: readonly (readonly [u: number, v: number, rx: number, ry: number, gira: number])[] = [[rx * 0.98, lado * ry * 0.66, 9.6, 7.8, 0.5], [-rx * 0.5, lado * ry * 1.02, 7.4, 6, -0.4], [-rx * 1.12, lado * ry * 0.5, 5, 4.2, 0.3], [0, lado * 3, rx, ry, 0]]
    const formas = sacos.map(([u, v, a, b, gira], i) => {
      const [x, y] = aoLado(k, u, v)
      return porBexiga(c, cena, { x, y, rx: a, ry: b, ang: ang + gira, numero: 70 + i * 10 + c.semente }, j.pele, 1 + b * 0.12)
    })
    cena.sombras.push({ forma: formas[formas.length - 1], z: 9, suave: 2.6, forca: 0.28 })
  }
  // Duas do mesmo tamanho, encostadas, liam como cereja no galho: uma em cada ponta do miolo, e a segunda menor.
  const inchadas = j.bolsinhas === undefined ? [] : j.bolsinhas === 1 ? divisas.slice(0, 1) : [divisas[0], divisas[divisas.length - 1]]
  inchadas.forEach((k, i) => {
    const raio = tronco.raios[k] * (0.62 + 0.24 * sorte(i, 11)) * (i === 0 ? 1 : 0.66)
    const [x, y] = aoLado(k, 5 * (sorte(i, 12) - 0.5), tronco.raios[k] * (0.9 * sorte(i, 13) - 0.45))
    porBexiga(c, cena, { x, y, rx: raio * 1.2, ry: raio, ang: tronco.rumos[k] + 0.5 * (sorte(i, 14) - 0.5), numero: 110 + i * 9 + c.semente }, j.pele, 1.2)
  })
  if (deCima !== undefined) porCinta(c, cena, noGiro(deCima, c.giro), j.pele)
  const clara: Pele = { escada: [j.pele.escada[0], j.pele.escada[2], j.pele.escada[3], j.pele.escada[4], j.pele.brilho], brilho: j.pele.brilho }
  for (let i = 0; i < (j.verrugas ?? 0); i += 1) {
    const k = Math.round((0.16 + (0.68 * (i + 0.7 * sorte(i, 1))) / (j.verrugas ?? 1)) * (tronco.pontos.length - 1))
    const raio = Math.min(4.4, tronco.raios[k] * (0.24 + 0.24 * sorte(i, 2)))
    const [x, y] = aoLado(k, 0, tronco.raios[k] * (1.5 * sorte(i, 3) - 0.75))
    porBexiga(c, cena, { x, y, rx: raio * 1.14, ry: raio, ang: tronco.rumos[k], numero: 40 + i }, clara, 0.9)
  }
}

/** Quantos galhos o cacho lança em volta, para se prender no chão. */
const PES_DO_CACHO = 7
/** Quanto o desenho do cacho aperta para o meio: as bexigas se encostam, em vez de boiar soltas. */
const APERTO_DO_CACHO = 0.86

/** O cacho: os galhos que o prendem no chão e as bexigas por cima, encaixadas umas nas outras. */
function montarCacho(c: ContextoDoCarimbo, cena: Cena, pele: Pele): void {
  cena.corDoPiso = pele.escada[0]
  const [co, si] = [Math.cos(c.giro), Math.sin(c.giro)]
  const sorte = sorteioDaPeca(c.semente, 14300)
  const pes = Array.from({ length: PES_DO_CACHO }, (_, i): Tubo[] => {
    const rumo = c.giro + (VOLTA * (i + 0.6 * sorte(i, 1))) / PES_DO_CACHO
    const lado = sorte(i, 3) < 0.5 ? -1 : 1
    return comForquilha([Math.cos(rumo) * 16, Math.sin(rumo) * 16], [rumo - lado * 0.5, 46 + 8 * sorte(i, 2), 6.4, lado * 1.3], c.semente * 100 + i + 7000)
  }).flat()
  porVeias(c, cena, pes, pele, 0)
  const formas = CACHOS[c.semente % CACHOS.length].map(([x, y, rx, ry, ang], i) =>
    porBexiga(c, cena, { x: (x * co - y * si) * PX * APERTO_DO_CACHO, y: (x * si + y * co) * PX * APERTO_DO_CACHO, rx: rx * PX, ry: ry * PX, ang: ang + c.giro, numero: c.semente * 12 + i + 1 }, pele, 1 + Math.min(rx, ry) * PX * 0.12),
  )
  const juntas = somadas(formas)
  cena.sombras.push({ forma: juntas, z: 4, suave: 1.4, forca: 0.34 }, { forma: juntas, z: 11, suave: 3, forca: 0.26 })
}

export type Veia = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>

/** `corrida` = a de riscar de ponta a ponta; as outras têm marca forte e se pousam uma a uma na mesma linha. */
function veia(id: string, nome: string, j: Jeito, corrida: boolean): Veia {
  return { ...carimboPintado({ id, nome, casas: CASAS, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montarVeia(c, cena, j) }), traco: { espaco: ESPACO, emenda: true, rumo: true, preferido: corrida } }
}

const VEIA: Jeito = { pele: CARNE, grossura: 1, galhos: 1, ondula: 1, comeca: 0, espelho: false, bolsinhas: 2 }

export const carimbo = veia('veias-organicas', 'Veia de carne', VEIA, true)
export const fina = veia('veias-organicas-fina', 'Veia de carne fina', { ...VEIA, grossura: 0.56, galhos: 0.96, ondula: 1.2, comeca: 3, espelho: true, bolsinhas: 1 }, true)
export const bolsa = veia('veias-organicas-bolsa', 'Veia de carne com bolsa', { ...VEIA, grossura: 1.14, comeca: 5, ondula: 0.7, bolsinhas: undefined, bolsa: [20, 15.5] }, false)
export const bolhas = carimboPintado({ id: 'veias-organicas-bolhas', nome: 'Cacho de bolhas de carne', casas: CASAS, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montarCacho(c, cena, CARNE) })
export const verde = veia('veias-organicas-verde', 'Raiz doente', { ...VEIA, pele: DOENTE, grossura: 0.94, comeca: 1, espelho: true, bolsinhas: undefined, verrugas: 7 }, true)

export const paleta: readonly Rgb[] = [...CARNE.escada, CARNE.brilho, ...DOENTE.escada, DOENTE.brilho]
