/**
 * A NEVE DA COPA REDONDA (não é carimbo): o monte que assenta em cada gomo.
 *
 * A neve em si é a da copa grande (`_copasGrandesNeve.ts`): o recorte das folhas cobertas, a marca delas por cima e a luz
 * do relevo em cinco tons. Aqui se decide ONDE ela está. Cada gomo ganha um monte, que enche o pedaço dele que se vê e
 * para em dois lugares: na franja de folhas da beira e antes do monte de cima. Por isso entre dois montes há sempre folha.
 */
import type { Forma, Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { misturar, passoSuave, type Rgb } from '../../texturas/ruido'
import type { Lobulo } from './_copasGrandes'
import { neveNasFolhas, type Coberta, type NeveDaCopa } from './_copasGrandesNeve'
import type { Gomo } from './_copasRedondas'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'

type Tons = NeveDaCopa['tons']
/** Um acaso de 0 a 1 para cada par (coisa, pergunta): sempre o mesmo. */
type Sorte = (i: number, k: number) => number

export interface MonteDeNeve {
  /** A distância média do meio até a beira (px). */
  readonly raio: number
  readonly forma: Forma
  readonly textura: Textura
}

// ---------- um pedaço da copa ----------

/** Em quantos rumos a beira de um pedaço é medida, e a direção de cada um. */
const RUMOS = 48
const DIRECOES: readonly Ponto[] = Array.from({ length: RUMOS }, (_, i) => [Math.cos((i / RUMOS) * VOLTA), Math.sin((i / RUMOS) * VOLTA)])

interface Pedaco {
  readonly x: number
  readonly y: number
  /** A distância do meio até a beira em cada rumo. */
  readonly beira: readonly number[]
}

function ateABeira(beira: readonly number[], rumo: number): number {
  const k = (((rumo / VOLTA) % 1) + 1) * RUMOS
  const i = Math.floor(k)
  const daqui = beira[i % RUMOS]
  return daqui + (beira[(i + 1) % RUMOS] - daqui) * (k - i)
}

function dentroDe({ x, y, beira }: Pedaco, px: number, py: number): boolean {
  return Math.hypot(px - x, py - y) < ateABeira(beira, Math.atan2(py - y, px - x))
}

function raioMedio(beira: readonly number[]): number {
  return beira.reduce((soma, raio) => soma + raio, 0) / RUMOS
}

// ---------- onde o monte está ----------

/** Até onde o monte de tamanho 1 vai, em raios do gomo: o que sobra é a franja verde. */
const ATE_A_FRANJA = 0.95
/** Quanto a beira sai do círculo em 2, 3 e 5 ondas, e até onde ela pode ir, em raios do gomo. */
const ONDAS = [[2, 0.1], [3, 0.08], [5, 0.04]] as const
const NO_MAXIMO = 1.02
/** Quanto o monte escorrega para a luz, em raios: o pequeno vai mais, e o verde que sobra fica do lado da sombra. */
const PUXA = 0.05
const DO_PEQUENO = 0.45

/** O alto do gomo até a franja, como se nada estivesse por cima. */
function altoDoGomo(gomo: Gomo, tamanho: number, sorte: Sorte): Pedaco {
  const puxa = (PUXA + DO_PEQUENO * Math.max(0, 1 - tamanho)) * gomo.raio
  const fases = ONDAS.map((_, n) => sorte(n, 21) * VOLTA)
  const beira = DIRECOES.map((_, i) => {
    const torta = ONDAS.reduce((soma, [vezes, alta], n) => soma + alta * Math.cos((vezes * i * VOLTA) / RUMOS + fases[n]), 1)
    return Math.min(NO_MAXIMO, ATE_A_FRANJA * tamanho * torta) * gomo.raio
  })
  return { x: gomo.x + LUZ_X * puxa, y: gomo.y + LUZ_Y * puxa, beira }
}

/** O passo com que se procura o meio e a beira da parte livre (px). */
const PASSO_DO_MEIO = 3
const PASSO_DA_BEIRA = 1.5

/** O que se vê de um pedaço por baixo dos outros: o meio passa para o meio da parte livre, e a beira é a primeira que aparece em cada rumo. */
function parteLivre(alto: Pedaco, livre: (x: number, y: number) => boolean): Pedaco {
  const cabe = (x: number, y: number): boolean => dentroDe(alto, x, y) && livre(x, y)
  const alcance = Math.max(...alto.beira)
  let [pontos, somaX, somaY] = [0, 0, 0]
  for (let y = alto.y - alcance; y <= alto.y + alcance; y += PASSO_DO_MEIO) {
    for (let x = alto.x - alcance; x <= alto.x + alcance; x += PASSO_DO_MEIO) {
      if (!cabe(x, y)) continue
      pontos += 1
      somaX += x
      somaY += y
    }
  }
  const [mx, my] = [somaX / Math.max(1, pontos), somaY / Math.max(1, pontos)]
  const beira = DIRECOES.map(([co, si]) => {
    let t = 0
    while (cabe(mx + co * t, my + si * t)) t += PASSO_DA_BEIRA
    return t
  })
  return { x: mx, y: my, beira }
}

/** O verde entre a beira de um monte e a do que está por cima (px). */
const DA_JUNTA = 6

/** Um monte que já está no lugar, com os pontos da beira e a distância do meio em que ele já não atrapalha ninguém. */
interface Posto {
  readonly pedaco: Pedaco
  readonly pontos: readonly Ponto[]
  readonly alcance: number
}

function pousar(pedaco: Pedaco): Posto {
  return {
    pedaco,
    pontos: DIRECOES.map(([co, si], i) => [pedaco.x + co * pedaco.beira[i], pedaco.y + si * pedaco.beira[i]]),
    alcance: Math.max(...pedaco.beira) + DA_JUNTA,
  }
}

/** A junta é medida até o ponto mais perto da beira: contada a partir do meio, nos montes em lua ela mentia. */
function longeDo({ pedaco, pontos, alcance }: Posto, x: number, y: number): boolean {
  if (Math.hypot(x - pedaco.x, y - pedaco.y) > alcance) return true
  return !dentroDe(pedaco, x, y) && pontos.every(([px, py]) => Math.hypot(x - px, y - py) > DA_JUNTA)
}

// ---------- as folhas cobertas ----------

/** A folha coberta: a mesma da copa grande (px), e a largura dela em fração do comprimento. */
const COMPRIMENTO = 19.5
const LARGURA = 0.62
/** Quanto monte cabe a cada folha (px quadrados): com menos folhas sobrava um furo entre elas. */
const CHAO_DA_FOLHA = 60
/** A que distância da beira do monte fica o meio da folha de fora, em comprimentos: a ponta dela passa um pouco, e recorta a neve. */
const DA_PONTA = 0.44
const ANGULO_DE_OURO = Math.PI * (3 - Math.sqrt(5))
/** Quanto o vento anda por px. */
const PASSO_DO_VENTO = 0.045
/** Quanto a folha do meio do monte passou do corte: a da beira passou de zero, e só mostra o recorte dela. */
const NO_MEIO = 0.35

/** As folhas cobertas de um monte, em volta de (0, 0), espalhadas como as de um lóbulo da copa grande: em rodas certas e todas para fora, ele lia como flor. */
function folhasDoMonte(beira: readonly number[], sorte: Sorte): Coberta[] {
  const chao = (Math.PI * beira.reduce((soma, r) => soma + r * r, 0)) / RUMOS
  const quantas = Math.round(chao / CHAO_DA_FOLHA)
  const [defasagem, lugar] = [sorte(0, 1) * VOLTA, sorte(0, 2) * 90]
  return Array.from({ length: quantas }, (_, i): Coberta => {
    const q = Math.sqrt((i + 0.5) / quantas)
    const a = defasagem + i * ANGULO_DE_OURO + (sorte(i, 3) - 0.5) * 0.6
    const comprimento = COMPRIMENTO * (0.8 + 0.42 * sorte(i, 4))
    // A largura da folha também tem de caber: onde a beira entra, ela passava para o monte vizinho.
    const meia = (comprimento * LARGURA * 0.5) / Math.max(8, ateABeira(beira, a))
    const cabe = Math.min(ateABeira(beira, a - meia), ateABeira(beira, a), ateABeira(beira, a + meia))
    const longe = Math.max(0, cabe - COMPRIMENTO * DA_PONTA) * q
    const [x, y] = [Math.cos(a) * longe, Math.sin(a) * longe]
    const vento = ruido(x * PASSO_DO_VENTO + lugar, y * PASSO_DO_VENTO + 130) * 2
    const rumo = a + (vento * 1.9 + (sorte(i, 5) - 0.5) * 1.7) * (1 - 0.6 * q * q)
    const [co, si] = [Math.cos(rumo) * comprimento * 0.5, Math.sin(rumo) * comprimento * 0.5]
    const largura = comprimento * (LARGURA - 0.07 + 0.14 * sorte(i, 6))
    const folha = { x: x - co, y: y - si, rumo, comprimento, largura, curva: (sorte(i, 7) - 0.5) * 0.36, bojo: 0.18, cheia: 0.3 }
    return { f: { folha, x, y, tom: 0, noSol: false, naBeira: q > 0.84, semente: i }, quanto: 0.01 + NO_MEIO * (1 - q) }
  })
}

// ---------- o monte ----------

/** O tamanho do monte diante do da copa grande, em que as medidas da neve foram tomadas, por px de raio: com o mesmo relevo do grande, o monte pequeno ficava quase todo azul. */
const PORTE = 0.0135
/** A altura do rolo da beira (px). */
const ROLO = 4
/** Quantos montinhos em volta do alto: um alto liso lia como almofada. */
const MONTINHOS = 3

function relevoDoMonte(beira: readonly number[], raio: number, sorte: Sorte): Lobulo[] {
  const defasagem = sorte(0, 30) * VOLTA
  const emVolta = Array.from({ length: MONTINHOS }, (_, i): Lobulo => {
    const a = defasagem + ((i + sorte(i, 31) * 0.5) / MONTINHOS) * VOLTA
    const longe = ateABeira(beira, a) * 0.5
    return { x: Math.cos(a) * longe, y: Math.sin(a) * longe, raio: raio * (0.62 + 0.14 * sorte(i, 32)), andar: 1 }
  })
  return [{ x: 0, y: 0, raio: raio * 0.75, andar: 2 }, ...emVolta]
}

/** A sombra de um gomo na neve do de baixo: quanto ela anda (px), a faixa macia, e quanto puxa a neve para o azul do vinco. */
const DA_SOMBRA = 9
const MACIA = 8
const NO_AZUL = 0.5
/** A parte da neve que não escurece com a sombra do motor, que é cinza: quem a escurece é o azul daqui. */
const SEM_CINZA = 0.72

function monteDeNeve({ x: cx, y: cy, beira }: Pedaco, porCima: readonly Gomo[], sorte: Sorte, semente: number, tons: Tons): MonteDeNeve {
  const raio = raioMedio(beira)
  const alcance = Math.max(...beira) + 4
  const { forma, textura } = neveNasFolhas({ raio: alcance, lobulos: relevoDoMonte(beira, raio, sorte) }, { cobertas: folhasDoMonte(beira, sorte), furam: [], furos: [] }, semente, PORTE * raio, { tons, rolo: ROLO })
  const sombras = porCima.map((g) => ({ x: g.x - LUZ_X * DA_SOMBRA, y: g.y - LUZ_Y * DA_SOMBRA, raio: g.raio * 0.9 + MACIA })).filter((g) => Math.hypot(g.x - cx, g.y - cy) < g.raio + alcance)
  const [x0, y0, x1, y1] = forma.b
  return {
    raio,
    forma: { b: [x0 + cx, y0 + cy, x1 + cx, y1 + cy], d: (x, y) => forma.d(x - cx, y - cy) },
    textura: (u, v, x, y, p, s, escala) => {
      textura(u, v, x - cx, y - cy, p, s, escala)
      s[4] = SEM_CINZA
      let dentro = 0
      for (const g of sombras) dentro = Math.max(dentro, g.raio - Math.hypot(x - g.x, y - g.y))
      if (dentro === 0) return
      const k = passoSuave(MACIA / 2, MACIA * 1.5, dentro + ruido(x * 0.16 + p.su, y * 0.16 + p.sv) * 7) * NO_AZUL
      for (let i = 0; i < 3; i += 1) s[i] += (tons[4][i] - s[i]) * k
    },
  }
}

/** Os tons da neve de um gomo: no lado da sombra da copa cada um desce até um terço de degrau. */
function tonsDoGomo([a, b, c, d, e]: Tons, luz: number): Tons {
  const k = Math.min(0.35, Math.max(0, 0.06 - luz * 0.6))
  const desce = (de: Rgb, para: Rgb): Rgb => misturar(de, para, k)
  return [desce(a, b), desce(b, c), desce(c, d), desce(d, e), e]
}

/** Daqui para dentro de um gomo de cima, em raios dele, a folha está enterrada e não leva neve. */
const ENTERRADA = 0.98
/** O gomo quase todo debaixo dos outros fica verde: um monte de raio menor que isto (px) lia como respingo. */
const MENOR_MONTE = 15

/** O monte de cada gomo, na ordem deles. `tamanhos` diz quem leva neve e quanta: 1 vai até a franja, e quem não está nela fica verde. */
export function montesDeNeve(gomos: readonly Gomo[], tamanhos: ReadonlyMap<number, number>, semente: number, tons: Tons): readonly (MonteDeNeve | undefined)[] {
  const postos: Posto[] = []
  const montes = gomos.map((): MonteDeNeve | undefined => undefined)
  // Do gomo mais alto para o mais baixo: um monte só sabe onde parar depois que os de cima estão no lugar.
  for (let numero = gomos.length - 1; numero >= 0; numero -= 1) {
    const tamanho = tamanhos.get(numero)
    if (tamanho === undefined) continue
    const doMonte = semente * 8 + numero
    const sorte = sorteioDaPeca(doMonte, 6600)
    const porCima = gomos.slice(numero + 1)
    const livre = (x: number, y: number): boolean => porCima.every((g) => Math.hypot(x - g.x, y - g.y) > g.raio * ENTERRADA) && postos.every((p) => longeDo(p, x, y))
    const pedaco = parteLivre(altoDoGomo(gomos[numero], tamanho, sorte), livre)
    if (raioMedio(pedaco.beira) < MENOR_MONTE) continue
    postos.push(pousar(pedaco))
    montes[numero] = monteDeNeve(pedaco, porCima, sorte, doMonte, tonsDoGomo(tons, gomos[numero].luz))
  }
  return montes
}
