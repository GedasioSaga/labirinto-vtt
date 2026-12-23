/**
 * SOMBRA DE NUVEM (22/12/2026): a sombra de uma coisa que está fora do quadro e passa por cima de tudo, pedra, planta e
 * trilha, sem seguir o contorno delas. A Sombra lisa é de pincel, quase preta, e fica por baixo das peças; a sombra do sol
 * do programa só nasce de peça que está no mapa. Esta é a do céu: enche o campo aberto, que sem ela fica chapado. As
 * irmãs: a comprida, a dupla, a de rasgo de sol, a rala, a da copa que está fora do mapa, a do morro e a do prédio.
 *
 * Como lê a 25% de zoom: uma mancha larga, fria, de barrigas redondas e beira macia. A de copa, a mesma mancha miúda e com
 * pintas de sol; a de morro e a de prédio, um degrau escuro que entra pela beira do mapa.
 *
 * A cor é uma só e o miolo é liso: é o contorno que diz "nuvem". Um lado dela é firme e o outro se desfaz, porque a nuvem
 * é grossa de um lado e rala do outro. Na neve o quase preto lia como fuligem: a rala é azul e tem metade da força, como a
 * sombra de verdade ali, que é o azul do céu. Tentado e largado: miolo com nuvens de ruído (lia como fuligem no chão), rampa pela
 * distância até a beira (cada barriga virava uma bolha) e duas bolas encostadas na dupla (boneco de neve).
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { dentroDe, elipseGirada, poligono, type Caixa, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { salto, vai, type Disco } from './_chaoSujo'
import { VOLTA } from './_folha'
import { disco, penumbra, porVeu, PX, quadroNoGiro, type Espalho, type Mancha } from './_luzESombra'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** O azul-noite da sombra, e o da beira dela, onde ainda chega o azul do céu. */
const SOMBRA = rgb('#1f2a3c')
const BEIRA = rgb('#2b3d5c')
/** Os da sombra rala: o azul que a neve tem na sombra. */
const SOMBRA_NA_NEVE = rgb('#34537f')
const BEIRA_NA_NEVE = rgb('#4a6fa3')

/** A tinta de uma sombra: a força no miolo e a cor de cada força. */
interface Tinta {
  readonly forca: number
  readonly cor: (forca: number) => Rgb
}

const DEGRAUS_DE_TOM = 32
function tinta(forca: number, miolo: Rgb, beira: Rgb): Tinta {
  const tons = Array.from({ length: DEGRAUS_DE_TOM + 1 }, (_, i) => misturar(beira, miolo, i / DEGRAUS_DE_TOM))
  return { forca, cor: (f) => tons[Math.min(DEGRAUS_DE_TOM, Math.round((f / forca) * DEGRAUS_DE_TOM))] }
}
const CHEIA = tinta(0.33, SOMBRA, BEIRA)
const RALA = tinta(0.17, SOMBRA_NA_NEVE, BEIRA_NA_NEVE)

/** Leva um ponto do desenho (em casas) para a cena (em px, no giro do carimbo). */
function noGiro(giro: number): (x: number, y: number) => Ponto {
  const co = Math.cos(giro) * PX
  const si = Math.sin(giro) * PX
  return (x, y) => [x * co - y * si, x * si + y * co]
}

// ---------- a nuvem ----------

/**
 * Uma massa da nuvem, em casas a partir do centro: o lugar, o meio comprimento e a meia largura, o raio do menor e do maior
 * gomo da beira, e para que lado (em voltas) ficam os grandes.
 */
type Massa = readonly [x: number, y: number, comprido: number, largo: number, menor: number, maior: number, cheio: number]

interface Nuvem {
  readonly massas: readonly Massa[]
  /** O fiapo solto do lado dela. */
  readonly fiapos?: readonly Disco[]
  /** Por onde passa o sol. */
  readonly rasgos?: readonly Disco[]
  /** Para que lado (em voltas) a beira se desfaz; do outro ela é firme. */
  readonly solta: number
}

/** Quanto do gomo fica para dentro da massa, e quanto um avança sobre o outro. */
const DENTRO = 0.55
const AVANCO = { menos: 1.15, mais: 0.5 } as const

/** Os gomos em volta da massa, encostados, grandes de um lado e miúdos do outro. */
function gomosDe([x, y, comprido, largo, menor, maior, cheio]: Massa, semente: number): Disco[] {
  const gomos: Disco[] = []
  const comeca = hash(0, 0, semente) * VOLTA
  for (let i = 1, rumo = comeca; rumo < comeca + VOLTA - 0.12; i += 1) {
    const lado = 0.5 + 0.5 * Math.cos(rumo - cheio * VOLTA)
    const raio = menor + (maior - menor) * (0.25 + 0.75 * lado) * (0.35 + 0.65 * hash(i, 1, semente))
    const longe = 1 / Math.hypot(Math.cos(rumo) / (comprido - raio * DENTRO), Math.sin(rumo) / (largo - raio * DENTRO))
    gomos.push([x + Math.cos(rumo) * longe, y + Math.sin(rumo) * longe, raio])
    rumo += (raio * (AVANCO.menos + AVANCO.mais * hash(i, 2, semente))) / longe
  }
  return gomos
}

/** O quanto a beira da nuvem e a da copa andam fora do compasso, e a folga da caixa para o borrão (px). */
interface Beira {
  readonly onda: number
  readonly quanto: number
  readonly folga: number
}

/** A mancha da nuvem: as massas, os gomos delas e os fiapos, menos os rasgos. */
function manchaDa(c: ContextoDoCarimbo, n: Nuvem, { onda, quanto, folga }: Beira): Mancha {
  const no = noGiro(c.giro)
  const emDisco = ([x, y, raio]: Disco): Forma => disco(...no(x, y), raio * PX)
  const discos = [...n.massas.flatMap((m, i) => gomosDe(m, 7100 + c.semente * 13 + i)), ...(n.fiapos ?? [])].map(emDisco)
  // O miolo vai até onde o menor gomo alcança por dentro, senão sobra um anel de luz entre os dois.
  const miolos = n.massas.map(([x, y, comprido, largo, menor]) => elipseGirada(...no(x, y), (comprido - menor * 1.25) * PX, (largo - menor * 1.25) * PX, c.giro))
  const caixa: Caixa = [Math.min(...discos.map((f) => f.b[0])) - folga, Math.min(...discos.map((f) => f.b[1])) - folga, Math.max(...discos.map((f) => f.b[2])) + folga, Math.max(...discos.map((f) => f.b[3])) + folga]
  return { caixa, cheias: [...miolos, ...discos], furos: (n.rasgos ?? []).map(emDisco), torta: { onda, quanto, onde: salto(c.semente, 3) } }
}

const NO_CEU: Espalho = { passo: 3.5, firme: 2, solta: 4 }
const BEIRA_DA_NUVEM: Beira = { onda: 27, quanto: 4, folga: 34 }

const nublar = (de: Tinta) => (c: ContextoDoCarimbo, cena: Cena, n: Nuvem): void => {
  const mancha = manchaDa(c, n, BEIRA_DA_NUVEM)
  const s = salto(c.semente, 5)
  const co = Math.cos(c.giro + n.solta * VOLTA)
  const si = Math.sin(c.giro + n.solta * VOLTA)
  const veu = penumbra(mancha, NO_CEU, (x, y) => passoSuave(-40, 90, x * co + y * si + vai(x, y, 90, s) * 40))
  porVeu(c, cena, veu.forma, SOMBRA, (x, y) => veu.forca(x, y) * de.forca, de.cor)
}

// ---------- a copa ----------

/** Uma copa: quantas moitas em volta da do meio, quanto ela é comprida e para que lado, e o lado que se desfaz (em voltas). */
interface Copa {
  readonly moitas: number
  readonly comprida: number
  readonly rumo: number
  readonly solta: number
}

const NA_COPA: Espalho = { passo: 2.2, firme: 1, solta: 2 }
const BEIRA_DA_COPA: Beira = { onda: 9, quanto: 3.4, folga: 14 }
/** Até onde vai a copa, do centro (casas). */
const ALCANCE_DA_COPA = 2.4

/**
 * As moitas em volta da do meio, cada uma com os gomos dela, e o sol nos vãos entre elas. Copa de um disco só, com gomos na
 * beira e pintas espalhadas, lia como biscoito.
 */
function copada({ moitas, comprida, rumo, solta }: Copa, semente: number): Nuvem {
  const h = (i: number, k: number): number => hash(i, k, semente)
  const co = Math.cos(rumo * VOLTA)
  const si = Math.sin(rumo * VOLTA)
  /** Um lugar da copa, antes do giro: o ângulo em voltas e a distância do centro, em casas. */
  const lugar = (volta: number, longe: number): Ponto => {
    const a = Math.cos(volta * VOLTA) * longe
    const b = (Math.sin(volta * VOLTA) * longe) / comprida
    return [a * co - b * si, a * si + b * co]
  }
  const massas: Massa[] = [[0, 0, 1.6, 1.6 / comprida, 0.3, 0.4, 0]]
  const rasgos: Disco[] = []
  for (let i = 0; i < moitas; i += 1) {
    const volta = (i + 0.5 * h(i, 1)) / moitas
    const raio = (2.7 + 0.9 * h(i, 2)) / Math.sqrt(moitas * 2.3)
    const [x, y] = lugar(volta, ALCANCE_DA_COPA - raio)
    massas.push([x, y, raio, raio * (0.85 + 0.15 * h(i, 3)), 0.13, 0.36, volta + rumo])
    // O vão entre esta moita e a seguinte, e um furo solto na do meio.
    const [vx, vy] = lugar(volta + 0.5 / moitas, (ALCANCE_DA_COPA - raio) * (0.82 + 0.3 * h(i, 4)))
    const deita = VOLTA * h(i, 5)
    for (let k = 0; k < 2 + Math.floor(3 * h(i, 6)); k += 1) rasgos.push([vx + Math.cos(deita + k) * 0.15 * k, vy + Math.sin(deita + k) * 0.15 * k, 0.08 + 0.12 * h(i, 7 + k)])
    const [mx, my] = lugar(h(i, 12), 0.25 + 1.5 * h(i, 13))
    rasgos.push([mx, my, 0.05 + 0.08 * h(i, 14)], [mx + 0.12, my + 0.07, 0.04 + 0.06 * h(i, 15)])
  }
  return { massas, rasgos, solta }
}

function sombrear(c: ContextoDoCarimbo, cena: Cena, copa: Copa): void {
  const mancha = manchaDa(c, copada(copa, 7600 + c.semente), BEIRA_DA_COPA)
  const co = Math.cos(c.giro + copa.solta * VOLTA)
  const si = Math.sin(c.giro + copa.solta * VOLTA)
  const veu = penumbra(mancha, NA_COPA, (x, y) => passoSuave(-50, 80, x * co + y * si))
  porVeu(c, cena, veu.forma, SOMBRA, (x, y) => veu.forca(x, y) * CHEIA.forca, CHEIA.cor)
}

// ---------- o morro e o prédio ----------

/** A beira de baixo da sombra, da esquerda para a direita, em casas. O lado reto fica em cima, no giro zero. */
type Degraus = readonly Ponto[]

const LADO_RETO = -2
const NA_PAREDE: Espalho = { passo: 2, firme: 1, solta: 2 }
/** A sombra dura pesa mais que a macia: um pouco menos de força. */
const FORCA_DURA = 0.3
/** Quanto a sombra se deita para o lado, por casa que avança. */
const DEITA = 0.16

/** Quebra cada lance em pedaços, com o meio deles para dentro ou para fora: é rocha, não parede. */
function quebrada(degraus: Degraus, semente: number): Ponto[] {
  return degraus.flatMap(([x, y], i): Ponto[] => {
    if (i === degraus.length - 1) return [[x, y]]
    const [fx, fy] = degraus[i + 1]
    const l = Math.hypot(fx - x, fy - y)
    const n = Math.max(1, Math.round(l / 0.42))
    return Array.from({ length: n }, (_, k): Ponto => {
      const t = k === 0 ? 0 : (k + 0.5 * (hash(i, k, semente) - 0.5)) / n
      const sai = k === 0 ? 0 : (hash(i, k, semente + 1) - 0.5) * 0.3
      return [x + (fx - x) * t - ((fy - y) / l) * sai, y + (fy - y) * t + ((fx - x) / l) * sai]
    })
  })
}

function porDegraus(c: ContextoDoCarimbo, cena: Cena, degraus: Degraus): void {
  const no = noGiro(c.giro)
  // A forma passa do lado reto: quem a corta ali é o quadro, sem borrão.
  const pontos: Ponto[] = [[-3, LADO_RETO - 0.4], ...degraus, [3, LADO_RETO - 0.4]]
  const forma = poligono(pontos.map(([x, y]) => no(x + (y - LADO_RETO) * DEITA - 0.2, y)))
  const [x0, y0, x1, y1] = forma.b
  const co = Math.cos(c.giro) / PX
  const si = Math.sin(c.giro) / PX
  // Longe de quem a faz, a sombra amolece.
  const veu = penumbra({ caixa: [x0 - 12, y0 - 12, x1 + 12, y1 + 12], cheias: [forma] }, NA_PAREDE, (x, y) => passoSuave(LADO_RETO, 2, y * co - x * si))
  porVeu(c, cena, dentroDe(quadroNoGiro(c.giro, [-3.4, LADO_RETO, 3.4, 2.3]), veu.forma), SOMBRA, (x, y) => veu.forca(x, y) * FORCA_DURA, CHEIA.cor)
}

// ---------- as formas ----------

const REDONDAS: readonly Nuvem[] = [
  { massas: [[0, 0, 1.8, 1.65, 0.35, 0.9, 0.1]], solta: 0.6 },
  { massas: [[-0.3, -0.25, 1.45, 1.4, 0.3, 0.75, 0.55], [0.85, 0.75, 0.9, 0.8, 0.3, 0.55, 0.1]], solta: 0.12 },
  { massas: [[0, 0.1, 1.85, 1.35, 0.4, 0.8, 0.75], [0.35, -0.9, 0.9, 0.7, 0.3, 0.5, 0.75]], solta: 0.3 },
  { massas: [[0.3, 0.3, 1.4, 1.35, 0.4, 0.95, 0.12], [-0.9, -0.75, 0.85, 0.8, 0.25, 0.5, 0.6]], solta: 0.62 },
  { massas: [[-0.1, 0.45, 1.6, 1.25, 0.35, 0.75, 0.3], [0.3, -0.75, 1.15, 0.95, 0.3, 0.65, 0.8]], solta: 0.85 },
  { massas: [[-0.7, 0.4, 1.05, 1.15, 0.35, 0.65, 0.45], [0.7, -0.4, 1.1, 1.15, 0.35, 0.7, 0.95]], solta: 0.1 },
  { massas: [[-0.2, 0, 1.5, 1.55, 0.45, 1, 0.5]], fiapos: [[1.45, -0.9, 0.24], [1.6, -0.66, 0.16]], solta: 0.9 },
  { massas: [[0, 0.5, 1.8, 1.1, 0.3, 0.65, 0.3], [-0.5, -0.7, 1, 0.9, 0.35, 0.7, 0.7]], solta: 0.02 },
]

const COMPRIDAS: readonly Nuvem[] = [
  { massas: [[-1.7, 0.1, 1.6, 1.1, 0.3, 0.65, 0.4], [0.9, 0, 2.1, 1.3, 0.35, 0.8, 0.9]], solta: 0.5 },
  { massas: [[-1.3, 0, 2, 1.35, 0.35, 0.85, 0.6], [1.5, 0.25, 1.8, 0.85, 0.25, 0.5, 0]], solta: 0 },
  { massas: [[-2.1, 0.45, 1.2, 0.8, 0.25, 0.5, 0.4], [0, -0.1, 1.7, 1.2, 0.35, 0.75, 0.75], [2, -0.35, 1.3, 0.85, 0.25, 0.55, 0.9]], solta: 0.5 },
  { massas: [[-1, 0.15, 2.3, 1, 0.35, 0.75, 0.3], [1.3, -0.15, 2, 1.15, 0.35, 0.8, 0.85]], solta: 0.75 },
  { massas: [[-2, -0.3, 1.35, 0.95, 0.3, 0.6, 0.6], [0.5, 0.2, 1.6, 1.15, 0.35, 0.7, 0.3], [2.45, 0, 0.9, 0.65, 0.2, 0.4, 0]], solta: 0.02 },
  { massas: [[1.4, 0, 1.9, 1.35, 0.4, 0.85, 0.05], [-1.4, 0.1, 1.9, 0.8, 0.25, 0.5, 0.5]], solta: 0.48 },
  { massas: [[-1.9, 0.2, 1.4, 1.1, 0.3, 0.7, 0.35], [1.7, -0.15, 1.6, 1.15, 0.35, 0.75, 0.85], [0, 0.4, 1.3, 0.85, 0.3, 0.55, 0.25]], solta: 0.25 },
  { massas: [[-0.4, 0, 2.6, 1.25, 0.3, 0.7, 0.8]], fiapos: [[2.75, 0.2, 0.34], [3.12, 0.1, 0.2]], solta: 0.98 },
]

/** Os dois lóbulos e, em terceiro, o que enche a cintura de um lado só: com ela dos dois lados, a nuvem era um boneco de neve. */
const DUPLAS: readonly Nuvem[] = [
  { massas: [[-1.15, 0.35, 1.7, 1.4, 0.35, 0.8, 0.4], [1.3, -0.4, 1.5, 1.4, 0.35, 0.8, 0.95], [0.25, 0.5, 1, 0.75, 0.3, 0.5, 0.25]], solta: 0.9 },
  { massas: [[-1.4, -0.45, 1.4, 1.15, 0.35, 0.7, 0.6], [0.95, 0.3, 1.85, 1.55, 0.4, 0.95, 0.1], [-0.35, -0.75, 1, 0.65, 0.3, 0.45, 0.75]], solta: 0.6 },
  { massas: [[-1.5, 0.3, 1.3, 1.5, 0.35, 0.75, 0.5], [0.95, -0.2, 1.8, 1.25, 0.4, 0.85, 0], [-0.3, 0.75, 1.1, 0.7, 0.3, 0.5, 0.3]], solta: 0.1 },
  { massas: [[-0.85, 0.4, 1.9, 1.4, 0.4, 0.9, 0.35], [1.6, -0.75, 1.2, 1.05, 0.3, 0.6, 0.85], [0.5, -0.85, 0.9, 0.65, 0.25, 0.45, 0.7]], solta: 0.4 },
  { massas: [[-1.2, -0.4, 1.6, 1.25, 0.35, 0.8, 0.65], [1.25, 0.55, 1.5, 1.3, 0.35, 0.75, 0.15], [0.3, -0.45, 1, 0.7, 0.3, 0.5, 0.8]], solta: 0.65 },
  { massas: [[-1.6, 0.75, 1.25, 0.95, 0.3, 0.6, 0.35], [0.75, -0.3, 2, 1.55, 0.45, 1, 0.9], [-0.4, 0.95, 1.05, 0.6, 0.25, 0.45, 0.25]], solta: 0.35 },
  { massas: [[-1.05, 0.1, 1.7, 1.6, 0.4, 0.9, 0.5], [1.5, 0.25, 1.3, 1.2, 0.3, 0.65, 0], [0.45, -0.6, 0.95, 0.7, 0.3, 0.5, 0.75]], solta: 0.05 },
  { massas: [[-1.3, 0.6, 1.5, 1.1, 0.35, 0.7, 0.4], [1.1, -0.5, 1.7, 1.35, 0.4, 0.85, 0.9], [-0.35, -0.6, 0.9, 0.7, 0.25, 0.5, 0.65]], solta: 0.75 },
]

const RASGADAS: readonly Nuvem[] = [
  { massas: [[0, 0, 2.7, 1.95, 0.45, 1, 0.1]], rasgos: [[-1.1, 0.42, 0.14], [-0.75, 0.3, 0.24], [-0.3, 0.12, 0.33], [0.2, 0, 0.3], [0.6, -0.18, 0.34], [1.05, -0.3, 0.22], [1.4, -0.42, 0.12]], solta: 0.6 },
  { massas: [[-0.95, -0.2, 1.85, 1.65, 0.4, 0.9, 0.55], [1.15, 0.3, 1.65, 1.55, 0.4, 0.85, 0.1]], rasgos: [[-1.45, -0.6, 0.12], [-1, -0.32, 0.24], [-0.4, -0.08, 0.33], [0.2, 0, 0.27], [0.7, -0.1, 0.24], [1.2, -0.36, 0.13]], solta: 0.3 },
  { massas: [[-0.3, 0.3, 2.3, 1.7, 0.4, 0.95, 0.45], [0.8, -0.7, 1.6, 1.3, 0.35, 0.75, 0.85]], rasgos: [[-1, 0.7, 0.13], [-0.75, 0.35, 0.24], [-0.3, 0.2, 0.3], [0.2, 0.25, 0.22], [0.6, 0.05, 0.3], [0.85, -0.4, 0.2], [1.3, 0.2, 0.16]], solta: 0.1 },
  { massas: [[-0.1, 0, 2.65, 1.9, 0.4, 0.9, 0.5]], rasgos: [[-0.2, 0.05, 0.14], [0.25, 0.12, 0.25], [0.8, 0.05, 0.3], [1.35, 0.18, 0.33], [1.95, 0.12, 0.4], [2.6, 0.22, 0.5]], solta: 0.75 },
  { massas: [[-0.7, 0.15, 2, 1.8, 0.4, 0.9, 0.4], [1.35, -0.3, 1.4, 1.35, 0.35, 0.75, 0.9]], rasgos: [[-1.7, 0.45, 0.12], [-1.25, 0.32, 0.25], [-0.75, 0.35, 0.18], [0.1, -0.35, 0.13], [0.55, -0.35, 0.28], [1.05, -0.5, 0.26], [1.5, -0.8, 0.13]], solta: 0.02 },
  { massas: [[0, 0, 2.75, 1.7, 0.4, 0.85, 0.85]], rasgos: [[-1.9, -0.45, 0.1], [-1.4, -0.28, 0.2], [-0.8, 0, 0.25], [-0.2, 0.12, 0.28], [0.45, 0.05, 0.26], [1.1, 0.18, 0.2], [1.65, 0.42, 0.11]], solta: 0.25 },
  { massas: [[0.4, 0.1, 2.2, 1.85, 0.45, 1, 0.2], [-1.4, -0.3, 1.3, 1.2, 0.3, 0.6, 0.55]], rasgos: [[-1.3, -0.75, 0.12], [-0.95, -0.45, 0.24], [-0.6, -0.05, 0.3], [-0.15, 0.2, 0.2], [0.75, 0.35, 0.16], [1.1, 0.15, 0.27], [1.5, 0.2, 0.17]], solta: 0.55 },
  { massas: [[-0.9, 0.35, 1.8, 1.55, 0.4, 0.85, 0.35], [1, -0.25, 1.75, 1.7, 0.4, 0.95, 0.95]], rasgos: [[-1.35, 0.65, 0.12], [-0.8, 0.35, 0.26], [-0.2, 0.05, 0.36], [0.35, -0.32, 0.26], [0.8, -0.75, 0.14], [0.4, 0.3, 0.22], [0.9, 0.5, 0.13]], solta: 0.68 },
]

const COPAS: readonly Copa[] = [
  { moitas: 6, comprida: 1.05, rumo: 0, solta: 0.6 },
  { moitas: 5, comprida: 1.2, rumo: 0.1, solta: 0.1 },
  { moitas: 7, comprida: 1, rumo: 0, solta: 0.3 },
  { moitas: 5, comprida: 1.3, rumo: 0.38, solta: 0.65 },
  { moitas: 6, comprida: 1.15, rumo: 0.25, solta: 0.9 },
  { moitas: 8, comprida: 1.1, rumo: 0.05, solta: 0.45 },
  { moitas: 7, comprida: 1.25, rumo: 0.44, solta: 0.05 },
  { moitas: 5, comprida: 1, rumo: 0, solta: 0.8 },
]

const MORROS: readonly Degraus[] = [
  [[-3, 1.55], [-1.95, 1.85], [-1.7, 1], [-0.55, 1.2], [-0.35, 0.35], [0.85, 0.5], [1.05, -0.4], [2.05, -0.3], [2.35, -1.2], [3, -1.3]],
  [[-3, -1.1], [-2.3, -0.95], [-2.1, -0.1], [-1.35, 0.05], [-1.15, 1], [-0.5, 1.15], [-0.2, 1.9], [0.6, 1.7], [0.8, 0.8], [1.6, 0.65], [1.85, -0.35], [2.6, -0.55], [2.8, -1.4], [3, -1.45]],
  [[-3, -1.3], [-2, -1.1], [-1.8, -0.2], [-0.8, -0.05], [-0.55, 0.75], [0.5, 0.9], [0.75, 1.65], [1.9, 1.85], [2.1, 1.1], [3, 0.95]],
  [[-3, 0.4], [-2.2, 0.55], [-2, 1.35], [-0.9, 1.2], [-0.7, 0.2], [0.2, 0.05], [0.4, 0.95], [1.4, 1.1], [1.6, 0.15], [2.4, 0], [2.6, -1], [3, -1.1]],
  [[-3, -0.6], [-2.5, -0.45], [-2.3, 0.5], [-1.4, 0.7], [-1.15, 1.7], [0.9, 1.9], [1.1, 0.95], [1.9, 0.8], [2.1, -0.2], [2.7, -0.35], [2.85, -1.2], [3, -1.25]],
  [[-3, 1], [-2.4, 1.15], [-2.2, 0.3], [-1.1, 0.15], [-0.9, -0.6], [0.3, -0.5], [0.5, 0.4], [1.3, 0.55], [1.55, 1.5], [2.5, 1.65], [2.7, 0.7], [3, 0.65]],
  [[-3, -1.4], [-2.6, -1.3], [-2.45, -0.5], [-1.7, -0.4], [-1.5, 0.45], [-0.6, 0.6], [-0.4, 1.4], [0.4, 1.5], [0.65, 1.95], [1.5, 1.8], [1.7, 0.6], [2.4, 0.45], [2.6, -0.7], [3, -0.8]],
  [[-3, 1.85], [-2.3, 1.95], [-2.1, 1.1], [-1.2, 0.95], [-1, 0.1], [0, 0.2], [0.2, -0.5], [1.4, -0.35], [1.65, -1], [3, -0.9]],
]

/** Os dentes de uma ameia de `x0` a `x1`, com o vão em `y` e o dente `alto` casas para fora. */
function ameia(x0: number, x1: number, y: number, alto: number, dentes: number): Ponto[] {
  const passo = (x1 - x0) / (2 * dentes - 1)
  return Array.from({ length: dentes }, (_, i): Ponto[] => {
    const [a, b] = [x0 + 2 * i * passo, x0 + (2 * i + 1) * passo]
    return [[a, y], [a, y + alto], [b, y + alto], [b, y]]
  }).flat()
}

const PREDIOS: readonly Degraus[] = [
  [[-3, 0.4], [-1.6, 0.4], ...ameia(-1.6, 0.4, 1.6, 0.32, 4), [0.4, 0.4], [1.7, 0.4], [1.7, -0.8], [3, -0.8]],
  [[-3, -0.7], [-2.5, -0.7], [-2.5, 0.3], [-1.55, 1.25], [-0.6, 0.3], [-0.6, -0.7], [0.1, -0.7], [0.1, 0.75], [1.25, 1.9], [2.4, 0.75], [2.4, -0.7], [3, -0.7]],
  [[-3, 0.6], [-2.2, 0.6], [-2.2, 1.15], [-1.75, 1.15], [-1.75, 0.6], [0.5, 0.6], [0.5, 1.4], [1, 1.4], [1, 0.6], [1.9, 0.6], [1.9, -0.5], [3, -0.5]],
  [[-3, -0.9], [-2.1, -0.9], [-2.1, 0.1], [-1.2, 0.1], [-1.2, 1.1], [-0.55, 1.1], [-0.55, 1.75], [0, 2], [0.55, 1.75], [0.55, 1.1], [1.2, 1.1], [1.2, 0.1], [2.1, 0.1], [2.1, -0.9], [3, -0.9]],
  [[-3, 0.2], ...ameia(-3, 3, 0.2, 0.34, 8)],
  [[-3, 1.3], [-1.7, 1.3], [-1.7, 0.4], [-0.3, 0.4], [-0.3, -0.5], [1.3, -0.5], [1.3, -1.2], [3, -1.2]],
  [[-3, -0.1], [-2, 0.9], [-1, -0.1], [-1, -0.8], [1, -0.8], ...ameia(1, 2.4, 1.55, 0.32, 3), [2.4, -0.8], [3, -0.8]],
  [[-3, 0.9], [-1.3, 0.9], [-1.3, -0.9], [-0.4, -0.9], [-0.4, 0.9], [0.55, 1.8], [1.5, 0.9], [1.5, 0.2], [3, 0.2]],
]

function pintada<T>(id: string, nome: string, casas: number, desenhos: readonly T[], montar: (c: ContextoDoCarimbo, cena: Cena, desenho: T) => void): CarimboPintado {
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, desenhos[c.semente % desenhos.length]) })
}

/** Quatro casas de sombra cheia; a meia casa a mais é a beira que se desfaz. */
export const carimbo = pintada('sombra-de-nuvem', 'Sombra de nuvem', 4.5, REDONDAS, nublar(CHEIA))
export const comprida = pintada('sombra-de-nuvem-comprida', 'Sombra de nuvem comprida', 7, COMPRIDAS, nublar(CHEIA))
export const dupla = pintada('sombra-de-nuvem-dois-lobulos', 'Sombra de nuvem dupla', 6, DUPLAS, nublar(CHEIA))
export const rasgada = pintada('sombra-de-nuvem-rasgo', 'Sombra de nuvem com rasgo de sol', 6, RASGADAS, nublar(CHEIA))
export const rala = pintada('sombra-de-nuvem-rala', 'Sombra de nuvem rala, para a neve', 4.5, REDONDAS, nublar(RALA))
export const deCopa = pintada('sombra-de-nuvem-copa', 'Sombra de copa', 5, COPAS, sombrear)
export const deMorro = pintada('sombra-de-nuvem-morro', 'Sombra de morro', 7, MORROS, (c, cena, d) => porDegraus(c, cena, quebrada(d, 7800 + c.semente)))
export const dePredio = pintada('sombra-de-nuvem-predio', 'Sombra de prédio', 7, PREDIOS, porDegraus)

export const paleta: readonly Rgb[] = [SOMBRA, BEIRA, SOMBRA_NA_NEVE, BEIRA_NA_NEVE]
