/**
 * NAVIO INTEIRO VISTO DE CIMA (22/12/2026, item 16 do goal; Porto e navio, qualquer época): o casco de madeira para pôr
 * na água ou encostar no cais, com o convés livre para a luta.
 *
 * COMO LÊ A 25%: uma folha comprida de madeira de borda clara e dupla, com a ponta de um lado e a popa redonda do outro, e
 * o degrau da popa atravessado, com a balaustrada e a sombra dele no convés.
 *
 * A AMURADA e o convés são uma peça só: cada faixa (o verdugo, o tampo claro, a cara de dentro, a tábua de margem) mora a
 * tantos px da beira do casco (`medirCasco`), e por isso acompanha a popa e a proa. O tom sai de para onde a faixa olha: a
 * cara de dentro do lado da luz fica no escuro e faz sombra no convés, a do outro lado clareia.
 *
 * As tábuas do convés correm no comprimento e são contadas do meio do navio. Elas são mais pálidas que o casco, de sol e de
 * sal, e o contraste delas é baixo de propósito: a luta acontece ali, e a ficha tem de aparecer.
 *
 * O que diz que a popa é MAIS ALTA é a sombra dela no convés de baixo: a do degrau, cheia, e adiante a do corrimão, ligada a
 * ela pelos riscos dos balaústres (do alto não se vê balaústre nenhum, só a sombra deles).
 *
 * ESTICAR soma navio: a popa e a proa têm o tamanho da boca, e o que cresce é o meio, em tábuas e em cabeços. As partes
 * (`versoes/navioDeCimaVersoes.ts`) são cortes deste mesmo casco: com a mesma largura, emendam.
 */
import { hash, misturar, passoSuave, rgb, type Rgb } from '../../ruido'
import { cadeia, caixa, elipse, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { inclinacaoDoRolo, luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { campo, curvaPor, degrauDoPlano, deitadoNaPegada, ESCURO_DO_MAR, levarPonto, limitar, liso, madeiraDeMar, pintarNoLugar, porCorda, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { ferroDoMar, frenteDaBeira, lugaresNaBorda, medirCasco, porSombraDoCasco, type MedidaDoCasco } from './apoioDoNavioDeCima'

/** A altura do convés até a água, em casas. */
export const ALTURA_DO_NAVIO_DE_CIMA = 1.2

// ---------- as medidas (px do protótipo, na boca de 4 casas) ----------

/** O que sobra de pegada em volta do casco. */
const FOLGA = 3
const BOCA_DE_PARTIDA = 2 * G - FOLGA
/** Onde cada faixa acaba, em px da beira para dentro. */
const VERDUGO = 2.6
const TAMPO = 10.4
const AMURADA = 15
/** A tábua de margem, que acompanha o casco: as outras acabam nela. */
const MARGEM = 8.6
/** Cinco tábuas por casa. */
const TABUA = 11.2
const EMENDA_DO_TAMPO = 74
const EMENDA_DO_CONVES = 128
/** Um cabeço a cada 1,2 casa. */
const PASSO_DOS_CABECOS = 1.2 * G
const CURVA_DO_DEGRAU = 16

/** A popa é um quarto de superelipse: funda assim, em meias bocas, e de quina tanto mais cheia quanto menor o expoente. */
const POPA = { funda: 0.98, quina: 0.6 } as const
const PROA_COMPRIDA = 2.6
/** Quanto a medida passa do lado cortado: lá o navio continua. */
const ALEM_DO_CORTE = 60

/** A madeira que a mão e o sol clarearam: o alto dos cabeços e dos pilares e um pouco do tampo da amurada. */
const TOPO_GASTO = rgb('#ead9b4')

/** A cor da sombra pintada no convés, sempre com pouca opacidade. */
export const SOMBRA_NO_CONVES: Rgb = [0x2b, 0x21, 0x1a]

export type ParteDoNavio = 'inteiro' | 'proa' | 'meio' | 'popa'

export interface DesenhoDoNavio {
  readonly parte: ParteDoNavio
  /** O aro de ferro onde entra o mastro. */
  readonly mastro: boolean
  readonly escotilha: boolean
  /** O cabo da âncora, enrolado e amarrado nas abitas. */
  readonly cabo: boolean
}

export interface Navio extends Lugar {
  /** Onde ele começa e acaba no comprimento: a popa e a proa, ou o corte. */
  readonly popa: number
  readonly proa: number
  readonly temPopa: boolean
  readonly temProa: boolean
  readonly meiaBoca: number
  /** Quanto as partes encolhem: 1 na boca de partida ou maior. */
  readonly k: number
  readonly banda: readonly Ponto[]
  readonly medida: MedidaDoCasco
  readonly luz: Ponto
  readonly madeira: TonsDaMadeira
  /** A madeira do convés, mais lavada que a do casco. */
  readonly tabuado: TonsDaMadeira
  readonly topo: Rgb
  readonly ferro: MaterialDaPeca
  /** Onde o convés alto da popa acaba, na beira do navio. */
  readonly degrau: number
}

// ---------- o casco ----------

/** A beira do casco na metade de baixo. A popa e a proa têm o tamanho da boca: esticar soma navio no meio. */
function bandaDoNavio(popa: number, proa: number, B: number, temPopa: boolean, temProa: boolean): Ponto[] {
  const banda: Ponto[] = []
  if (temPopa) {
    for (let i = 0; i <= 18; i += 1) {
      const a = (i / 18) * QUARTO
      banda.push([popa + POPA.funda * B * (1 - Math.cos(a) ** POPA.quina), B * Math.sin(a) ** POPA.quina])
    }
  } else banda.push([popa, B])
  if (temProa) {
    const comprida = Math.min(PROA_COMPRIDA * B, (proa - popa) * (temPopa ? 0.5 : 0.85))
    for (let i = 0; i <= 18; i += 1) banda.push([proa - comprida * (1 - i / 18), B * (1 - (i / 18) ** 2)])
  } else banda.push([proa, B])
  return banda
}

function novoNavio(c: ContextoDoMovel, parte: ParteDoNavio): Navio {
  const l = deitadoNaPegada(c)
  const temPopa = parte === 'inteiro' || parte === 'popa'
  const temProa = parte === 'inteiro' || parte === 'proa'
  const meiaBoca = l.hh - FOLGA
  const popa = temPopa ? -l.hw + FOLGA : -l.hw
  const proa = temProa ? l.hw - FOLGA : l.hw
  const banda = bandaDoNavio(popa, proa, meiaBoca, temPopa, temProa)
  const medida = medirCasco([...(temPopa ? [] : [[popa - ALEM_DO_CORTE, meiaBoca] as const]), ...banda, ...(temProa ? [] : [[proa + ALEM_DO_CORTE, meiaBoca] as const])], 3)
  const k = limitar(meiaBoca / BOCA_DE_PARTIDA, 0.5, 1)
  const madeira = madeiraDeMar(c.m.madeira, 0.1)
  return {
    x: l.x,
    y: l.y,
    ang: l.ang,
    popa,
    proa,
    temPopa,
    temProa,
    meiaBoca,
    k,
    banda,
    medida,
    luz: luzNaCoisa(c.giro, l.ang),
    madeira,
    tabuado: madeiraDeMar(c.m.madeira, 0.42),
    topo: misturar(madeira.quebra, TOPO_GASTO, 0.5),
    ferro: ferroDoMar(c.m.ferragens),
    degrau: popa + limitar((proa - popa) * (temProa ? 0.27 : 0.55), 1.9 * G * k, 3.2 * G),
  }
}

type Pintor = (x: number, y: number, s: Float32Array, escala: number) => void

/** Põe na cena uma peça desenhada no referencial do navio. */
export function noNavio(c: ContextoDoMovel, cena: Cena, n: Navio, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca, pintar?: Pintor): void {
  cena.partes.push(c.peca(levada(forma, n), mat, { ...o, textura: pintar === undefined ? undefined : pintarNoLugar(n, pintar) }))
}

/** O ponto dentro da amurada: `v` px da beira (na boca de partida). */
type PintorDaFaixa = (x: number, y: number, v: number, s: Float32Array) => void

function pintorDaAmurada({ medida, luz, topo, madeira: { escada } }: Navio): PintorDaFaixa {
  return (x, y, v, s) => {
    const frente = frenteDaBeira(medida, luz, x, y)
    // As duas metades são a mesma linha espelhada: sem o desvio, as emendas saíam aos pares.
    const u = medida.aoLongo(x, y) + (y < 0 ? EMENDA_DO_TAMPO * 0.45 : 0)
    const fibra = veio(u, v, y < 0 ? 17 : 23)
    let t: number
    let gasto = 0
    if (v < VERDUGO) t = 1.95 + 0.95 * frente + 0.45 * fibra
    else if (v < TAMPO) {
      // O tampo é a faixa mais clara do navio; a quina de fora brilha do lado da luz, e a de dentro, do outro.
      t = 4.55 + 0.25 * frente + 0.6 * fibra + 0.45 * frente * (passoSuave(4.8, 3.1, v) - passoSuave(8.4, 10, v))
      gasto = 0.3 + 0.35 * fibra
      const daEmenda = Math.abs((u % EMENDA_DO_TAMPO) - EMENDA_DO_TAMPO / 2 - (v - 6.5) * 1.1)
      if (daEmenda < 1.1) t -= 1.4 * passoSuave(1.1, 0.3, daEmenda)
    } else t = 1.15 - 0.6 * frente + 0.45 * fibra
    const doRisco = Math.min(Math.abs(v - VERDUGO), Math.abs(v - TAMPO))
    if (doRisco < 0.9) t -= passoSuave(0.9, 0.25, doRisco)
    porTom(s, escada, t)
    if (gasto > 0) tingir(s, topo, gasto)
  }
}

interface Tabuado {
  /** O degrau da tábua plana. */
  readonly tom: number
  /** A quantos px da beira do casco ele começa. */
  readonly beira: number
  /** Até onde a amurada faz sombra nele (px). */
  readonly sombra: number
}

/** Longe assim do lado cortado as manchas voltam: perto dele, duas peças vizinhas teriam manchas diferentes na emenda. */
const CALMA_NO_CORTE = 46
/** As manchas são largas: medidas de tantos em tantos px, uma vez, elas custam metade do que ponto a ponto. */
const PASSO_DAS_MANCHAS = 8

/** O tabuado de um convés: a tábua de margem, as tábuas no comprimento, as emendas com os pregos e as manchas de uso. */
function pintorDoConves(n: Navio, { tom, beira, sombra }: Tabuado): PintorDaFaixa {
  const { medida, luz, k, temPopa, temProa, popa, proa, tabuado: { escada } } = n
  const larga = TABUA * k
  const margem = beira + MARGEM * k
  const meias = Math.ceil(n.meiaBoca / larga) + 1
  // O sorteio é pela conta da tábua a partir do meio: a mesma tábua atravessa as três partes.
  const tons = Float32Array.from({ length: 2 * meias }, (_, i) => hash(i - meias + 60, 3, 3101) - 0.5)
  const desvios = Float32Array.from({ length: 2 * meias }, (_, i) => ((i - meias + 60) % 4) * EMENDA_DO_CONVES * 0.27 + 14 * hash(i - meias + 60, 5, 3102))
  const calma = (x: number): number => Math.min(temPopa ? 1 : passoSuave(0, CALMA_NO_CORTE, x - popa), temProa ? 1 : passoSuave(0, CALMA_NO_CORTE, proa - x))
  const manchas = campo([popa, -n.meiaBoca, proa, n.meiaBoca], PASSO_DAS_MANCHAS, (x, y) => 0.95 * calma(x) * ruido(x * 0.0105 + 3.1, y * 0.021 + 8.7))
  // A de cada tábua: o segundo eixo da grade é a conta da tábua.
  const daTabua = campo([popa / PASSO_DAS_MANCHAS, -meias, proa / PASSO_DAS_MANCHAS, meias], 1, (u, j) => 0.6 * calma(u * PASSO_DAS_MANCHAS) * ruido(u * PASSO_DAS_MANCHAS * 0.022 + j * 7.3, j * 3.1 + 1.5))
  const alcance = (sombra * k) / Math.hypot(luz[0], luz[1])
  const naSombra = beira + sombra * k + 3
  const deLuz = luz[1] < 0
  return (x, y, r, s) => {
    let t = tom
    if (r < margem) {
      t += 0.12 + 0.75 * veio(medida.aoLongo(x, y), r, y < 0 ? 31 : 37)
      if (margem - r < 1.2) t -= 1.1 * passoSuave(1.2, 0.3, margem - r)
    } else {
      const j = Math.floor(y / larga)
      const v = y - j * larga
      t += 0.6 * tons[j + meias] + manchas(x, y) + daTabua(x / PASSO_DAS_MANCHAS, j) + 0.45 * ruido(x * 0.075 + j * 5.7, v * 0.8)
      const daFresta = v < larga - v ? v : larga - v
      if (daFresta < 1.1) t -= passoSuave(1.1, 0.25, daFresta)
      else if ((deLuz ? v : larga - v) < 2.5) t += 0.2
      const e = x + desvios[j + meias]
      const u = e - Math.floor(e / EMENDA_DO_CONVES) * EMENDA_DO_CONVES
      const doTopo = u < EMENDA_DO_CONVES - u ? u : EMENDA_DO_CONVES - u
      if (doTopo < 4.6) {
        t -= 1.1 * passoSuave(1.1, 0.25, doTopo)
        t -= 1.2 * passoSuave(1.25, 0.5, Math.hypot(doTopo - 3.2, Math.abs(v - larga / 2) - larga * 0.23))
      }
    }
    // Quem anda daqui para a luz e bate na amurada está na sombra dela.
    if (r < naSombra) t -= 0.95 * passoSuave(2.4, -2.4, -medida.longe(x + luz[0] * alcance, y + luz[1] * alcance) - beira)
    porTom(s, escada, t)
  }
}

function porCasco(c: ContextoDoMovel, cena: Cena, n: Navio): void {
  const { medida, k, meiaBoca, madeira, temPopa } = n
  const naAmurada = pintorDaAmurada(n)
  const noConves = pintorDoConves(n, { tom: 3.4, beira: AMURADA * k, sombra: 14 })
  noNavio(c, cena, n, { b: [n.popa, -meiaBoca, n.proa, meiaBoca], d: medida.longe }, liso(madeira.escada[3]), { bisel: 1.5, contorno: 0.2 }, (x, y, s) => {
    const r = -medida.longe(x, y)
    if (r < AMURADA * k) naAmurada(x, y, r / k, s)
    // O que a popa alta cobre não se vê: as tábuas de lá custavam tempo à toa.
    else if (!temPopa || x > beiraDaPopa(n, y) - 4) noConves(x, y, r, s)
  })
}

// ---------- a popa alta ----------

const SOLEIRA = 5

/** Onde o convés alto acaba em `y`: a beira dele é curva, mais comprida no meio. */
const beiraDaPopa = (n: Navio, y: number): number => n.degrau + CURVA_DO_DEGRAU * n.k * (1 - (y / n.meiaBoca) ** 2)

/** As duas escadinhas, em fração da meia boca: o meio e a meia largura. */
const ESCADA = { meio: 0.545, meia: 0.15, comprida: 32, degraus: 4 } as const
/** O corrimão: a grossura, o recuo da beira da popa e o vão entre dois balaústres (px). */
const CORRIMAO = { raio: 3.3, recuo: 4.6, vao: 14 } as const

/** Os três trechos da balaustrada, em y: entre a amurada e cada escadinha, e o do meio. */
function trechosDaBalaustrada({ meiaBoca, k }: Navio): readonly Ponto[] {
  const [de, ate] = [(ESCADA.meio - ESCADA.meia) * meiaBoca, (ESCADA.meio + ESCADA.meia) * meiaBoca]
  const naAmurada = meiaBoca - (TAMPO + 1) * k
  return [[-naAmurada, -ate], [-de, de], [ate, naAmurada]]
}

/** Quanto a sombra anda no convés de baixo, por cima do degrau e por cima do corrimão (px). */
const SOMBRA_DO_DEGRAU = { degrau: 10, corrimao: 32 } as const

/** A sombra da popa no convés de baixo: a do degrau, a do corrimão e, entre as duas, os riscos dos balaústres. */
function porSombraDoDegrau(c: ContextoDoMovel, cena: Cena, n: Navio): void {
  const { k, meiaBoca, medida, luz, degrau } = n
  const tamanho = Math.hypot(luz[0], luz[1])
  const [ux, uy] = [-luz[0] / tamanho, -luz[1] / tamanho]
  const [doDegrau, doCorrimao, recuo] = [SOMBRA_DO_DEGRAU.degrau * k, SOMBRA_DO_DEGRAU.corrimao * k, CORRIMAO.recuo * k]
  const trechos = trechosDaBalaustrada(n)
  const foraDosTrechos = (y: number): number => Math.min(...trechos.map(([y0, y1]) => Math.max(y0 - y, y - y1)))
  const vao = CORRIMAO.vao * k
  // Com a luz pela proa a sombra cai para trás, debaixo da própria popa: não há corrimão a mostrar.
  const paraProa = ux > 0.3
  const forma: Forma = {
    b: [degrau - 6 * k, -meiaBoca, degrau + (CURVA_DO_DEGRAU + 4) * k + doCorrimao, meiaBoca],
    d(x, y) {
      let d = x - ux * doDegrau - beiraDaPopa(n, y - uy * doDegrau)
      if (paraProa && d > 0) {
        const y1 = y - uy * doCorrimao
        const noCorrimao = Math.max(Math.abs(x - ux * doCorrimao - beiraDaPopa(n, y1) + recuo) - 2.2 * k, foraDosTrechos(y1))
        // O risco do balaústre corre do pé dele, na beira da popa, até a sombra do corrimão.
        const andou = (x - beiraDaPopa(n, y) + recuo) / ux
        const pe = y - uy * andou
        const noBalaustre = Math.max(Math.abs(pe - Math.round(pe / vao) * vao) - 1.2 * k, andou - doCorrimao, foraDosTrechos(pe))
        d = Math.min(d, noCorrimao, noBalaustre)
      }
      return Math.max(d, medida.longe(x, y) + AMURADA * k)
    },
  }
  noNavio(c, cena, n, forma, liso(SOMBRA_NO_CONVES), { alfa: 0.42, suave: 1.4 * k, bisel: 0, contorno: 0 })
}

function porPopaAlta(c: ContextoDoMovel, cena: Cena, n: Navio): void {
  const { medida, k, meiaBoca, madeira, degrau } = n
  porSombraDoDegrau(c, cena, n)
  const noConves = pintorDoConves(n, { tom: 4.25, beira: TAMPO * k, sombra: 5 })
  const forma: Forma = { b: [n.popa, -meiaBoca, degrau + CURVA_DO_DEGRAU * k, meiaBoca], d: (x, y) => Math.max(medida.longe(x, y) + TAMPO * k, x - beiraDaPopa(n, y)) }
  noNavio(c, cena, n, forma, liso(madeira.escada[3]), { bisel: 1.2, contorno: 0.24, semente: 5 }, (x, y, s) => {
    const daQuina = beiraDaPopa(n, y) - x
    if (daQuina > SOLEIRA * k) noConves(x, y, -medida.longe(x, y), s)
    else porTom(s, madeira.escada, 4.4 + 0.6 * veio(y, daQuina, 53) - 1.2 * passoSuave(1.2, 0.3, SOLEIRA * k - daQuina))
  })
}

function porEscadinha(c: ContextoDoMovel, cena: Cena, n: Navio, lado: number): void {
  const { k, meiaBoca, luz, madeira: { escada } } = n
  const cy = lado * ESCADA.meio * meiaBoca
  const meia = ESCADA.meia * meiaBoca
  const x0 = beiraDaPopa(n, cy) - SOLEIRA * k
  const comprida = ESCADA.comprida * k
  const passo = comprida / ESCADA.degraus
  // A escada desce para a proa: com a luz da popa, cada degrau fica na sombra do de cima; com a da proa, só o vão entre eles.
  const naSombra = limitar(0.55 - 0.9 * luz[0], 0.5, 1.2)
  noNavio(c, cena, n, caixa(x0, cy - meia, x0 + comprida, cy + meia, 1), liso(escada[3]), { bisel: 0.9, contorno: 0.24, semente: 7 + lado, projeta: { dist: 4 * k, forca: 0.3, suave: 1.6 } }, (x, y, s) => {
    const q = (x - x0) / passo
    const i = limitar(Math.floor(q), 0, ESCADA.degraus - 1)
    const f = q - i
    let t = 4.95 - 0.42 * i + 0.6 * veio(y, f * passo, 71 + i + lado * 5)
    // O pé de cada degrau fica na sombra do de cima; na beira da frente, gasta, ele brilha.
    if (i > 0) t -= 1.9 * naSombra * passoSuave(0.44, 0.3, f)
    t += 0.5 * passoSuave(0.7, 0.86, f) - 0.9 * passoSuave(0.93, 1, f)
    porTom(s, escada, t)
  })
  for (const beira of [-1, 1]) {
    const y = cy + beira * meia
    noNavio(c, cena, n, caixa(x0 - k, y - 2.3 * k, x0 + comprida + 2 * k, y + 2.3 * k, 1.4), liso(escada[4]), { bisel: 1.1, contorno: 0.22, projeta: { dist: 4 * k, forca: 0.4, suave: 1.2 } }, (x, v, s) => porTom(s, escada, 4.3 + 0.6 * veio(x, v, 83 + beira)))
  }
}

/** Um pilar visto de topo: o disco escuro e o alto claro, gasto de mão. */
function porPilar(c: ContextoDoMovel, cena: Cena, n: Navio, [cx, cy]: Ponto, raio: number, dist: number, sem: number): void {
  const { topo, madeira: { escada } } = n
  noNavio(c, cena, n, elipse(cx, cy, raio, raio), liso(escada[2]), { bisel: raio * 0.4, contorno: 0.3, semente: sem, projeta: { dist, forca: 0.44, suave: 1.1 } }, (x, y, s) => {
    const q = Math.hypot(x - cx, y - cy) / raio
    porTom(s, escada, 2.3)
    tingir(s, topo, passoSuave(0.8, 0.58, q) * (0.9 + 0.5 * ruido(x * 0.4 + sem, y * 0.4)))
  })
}

function porBalaustrada(c: ContextoDoMovel, cena: Cena, n: Navio): void {
  const { k, meiaBoca, luz, madeira: { escada } } = n
  const [raio, recuo] = [CORRIMAO.raio * k, CORRIMAO.recuo * k]
  trechosDaBalaustrada(n).forEach(([y0, y1], qual) => {
    const passos = Math.max(1, Math.round((y1 - y0) / (12 * k)))
    const linha = Array.from({ length: passos + 1 }, (_, i): Ponto => {
      const y = y0 + ((y1 - y0) * i) / passos
      return [beiraDaPopa(n, y) - recuo, y]
    })
    noNavio(c, cena, n, cadeia(linha, raio), liso(escada[4]), { bisel: 1.5, contorno: 0.24, semente: 61 + qual, projeta: { dist: 4 * k, forca: 0.4, suave: 1.3 } }, (x, y, s) => {
      const q = limitar((x - beiraDaPopa(n, y) + recuo) / raio, -1, 1)
      porTom(s, escada, Math.min(4.3, 4.05 + 0.3 * degrauDoPlano(luz, inclinacaoDoRolo(0.8 * q), 0) + 0.6 * veio(y, x, 61)))
    })
    // Um pilar em cada lado de escadinha; na amurada o corrimão entra direto.
    linha.forEach((p, i) => {
      const naPonta = i === 0 || i === passos
      if (naPonta && Math.abs(p[1]) < 0.8 * meiaBoca) porPilar(c, cena, n, p, 5.6 * k, 5 * k, 90 + i)
    })
  })
}

// ---------- o que fica no convés ----------

/** A escotilha: a braçola clara e a grade de ripas por cima do porão escuro. */
function porEscotilha(c: ContextoDoMovel, cena: Cena, n: Navio, cx: number): void {
  const { k, luz, madeira: { escada } } = n
  const [a, b] = [38 * k, 31 * k]
  const borda = 6.4 * k
  noNavio(c, cena, n, caixa(cx - a, -b, cx + a, b, 2.4), liso(escada[4]), { bisel: 1.6, contorno: 0.24, semente: 11, projeta: { dist: 6 * k, forca: 0.44, suave: 1.8 } }, (x, y, s) => {
    // As quatro tábuas da braçola se encontram na diagonal.
    const [px, py] = [a - Math.abs(x - cx), b - Math.abs(y)]
    const deitada = py < px
    porTom(s, escada, 4.25 + 0.65 * veio(deitada ? x : y, deitada ? py : px, 113) - 1.1 * passoSuave(0.9, 0.2, Math.abs(px - py)))
  })
  const [fa, fb] = [a - borda, b - borda]
  const [vaoX, vaoY] = [(2 * fa) / 5, (2 * fb) / 4]
  const ripa = 2.2 * k
  noNavio(c, cena, n, caixa(cx - fa, -fb, cx + fa, fb, 0.8), liso(escada[3]), { bisel: 0, contorno: 0, semente: 12, recesso: { k: 3.4 * k, forca: 0.34 } }, (x, y, s) => {
    const fx = (((x - cx + fa) % vaoX) + vaoX) % vaoX
    const fy = (((y + fb) % vaoY) + vaoY) % vaoY
    const noVao = Math.min(fx - ripa, vaoX - ripa - fx, fy - ripa, vaoY - ripa - fy)
    const tomDaRipa = 3.75 + 0.6 * veio(fx < ripa || fx > vaoX - ripa ? y : x, fx, 127)
    if (noVao <= 0) {
      porTom(s, escada, tomDaRipa)
      return
    }
    // A cara de dentro da ripa que olha para a luz aparece, clara, no fundo do vão.
    const daFace = Math.min(luz[0] < 0 ? vaoX - ripa - fx : fx - ripa, luz[1] < 0 ? vaoY - ripa - fy : fy - ripa)
    const noEscuro = 0.15 + 1.9 * passoSuave(2.3 * k, 0.9 * k, daFace)
    porTom(s, escada, tomDaRipa + (noEscuro - tomDaRipa) * passoSuave(0, 0.9, noVao))
  })
}

/** O lugar do mastro: a enora de quatro tábuas, o aro de ferro e o furo. O mastro (peça à parte) tapa o furo e deixa o aro. */
function porLugarDoMastro(c: ContextoDoMovel, cena: Cena, n: Navio, cx: number): void {
  const { k, luz, ferro, madeira: { escada } } = n
  const fora = 29 * k
  noNavio(c, cena, n, caixa(cx - fora, -fora, cx + fora, fora, 8 * k), liso(escada[3]), { bisel: 1.6, contorno: 0.24, semente: 13, projeta: { dist: 3.4 * k, forca: 0.4, suave: 1.2 } }, (x, y, s) => {
    const [dx, dy] = [Math.abs(x - cx), Math.abs(y)]
    const deitada = dy > dx
    porTom(s, escada, 4 + 0.75 * veio(deitada ? x : y, deitada ? dy : dx, 131) - 1.2 * passoSuave(1, 0.2, Math.abs(dx - dy)))
  })
  noNavio(c, cena, n, elipse(cx, 0, 21 * k, 21 * k), ferro, { bisel: 2, contorno: 0.28, metal: 0.18, semente: 14, projeta: { dist: 1.8, forca: 0.36, suave: 0.8 } })
  const raio = 15.4 * k
  noNavio(c, cena, n, elipse(cx, 0, raio, raio), liso(escada[1]), { bisel: 0, contorno: 0, semente: 15 }, (x, y, s) => {
    // O furo é fundo: só a parede do lado que olha para a luz aparece.
    const [dx, dy] = [(x - cx) / raio, y / raio]
    const daParede = -(dx * luz[0] + dy * luz[1]) / 0.784
    porTom(s, escada, 0.1 + 1.9 * passoSuave(0.45, 1, daParede) * passoSuave(0.62, 0.96, Math.hypot(dx, dy)) + 0.4 * ruido(x * 0.3, y * 0.3))
  })
}

/** As abitas: os dois pilares e a travessa onde se amarra o cabo da âncora, perto da proa. */
function porAbitas(c: ContextoDoMovel, cena: Cena, n: Navio, x: number): void {
  const { k, madeira: { escada } } = n
  const meia = 15 * k
  noNavio(c, cena, n, caixa(x - 3.4 * k, -meia - 9 * k, x + 3.4 * k, meia + 9 * k, 1.8), liso(escada[4]), { bisel: 1.5, contorno: 0.24, semente: 21, projeta: { dist: 7 * k, forca: 0.42, suave: 1.6 } }, (px, y, s) => porTom(s, escada, 4.1 + 0.8 * veio(y, px, 137)))
  for (const lado of [-1, 1]) porPilar(c, cena, n, [x, lado * meia], 5.6 * k, 4 * k, 140 + lado)
}

/** O cabo da âncora: o rolo no canto da proa, as voltas nas abitas e a ponta que passa por cima da amurada e desce. */
function porCaboDaAncora(c: ContextoDoMovel, cena: Cena, n: Navio, x: number): void {
  const { k } = n
  const emCima = { sem: 171, tom: 0.96, projeta: { dist: 1.8 * k, forca: 0.4, suave: 1 } } as const
  const [cx, cy] = [x - 2 * k, 0.37 * n.meiaBoca]
  const rolo = Array.from({ length: 43 }, (_, i): Ponto => {
    const ang = 0.6 + (i / 42) * Math.PI * 2 * 3.1
    const raio = (3 + (9.4 * i) / 42) * k
    return levarPonto(n, cx + raio * Math.cos(ang), cy + raio * Math.sin(ang))
  })
  porCorda(c, cena, rolo, 1.75 * k, { sem: 173, tom: 0.96, projeta: { dist: 2.4 * k, forca: 0.42, suave: 1.1 } })
  const pilar: Ponto = [x, 15 * k]
  porCorda(c, cena, curvaPor([rolo[rolo.length - 1], levarPonto(n, x + 11 * k, cy - 8 * k), levarPonto(n, pilar[0] + 7 * k, pilar[1] + 3 * k)], 5), 1.75 * k, emCima)
  const fora = n.proa - 52 * k
  let naBeira = 0
  while (n.medida.longe(fora, naBeira) < -k) naBeira += 0.5
  porCorda(c, cena, [levarPonto(n, pilar[0] + 5 * k, pilar[1] - 2 * k), levarPonto(n, fora, naBeira)], 1.75 * k, emCima)
}

// ---------- a borda ----------

function porCabecos(c: ContextoDoMovel, cena: Cena, n: Navio): void {
  const { k } = n
  lugaresNaBorda(n.banda, 6.5 * k, PASSO_DOS_CABECOS).forEach(([x, y], i) => {
    for (const lado of [-1, 1]) porPilar(c, cena, n, [x, y * lado], 5 * k, 3.4 * k, 200 + i * 2 + lado)
  })
}

/** A proa por dentro: a buçarda, que fecha a ponta, e a roda de proa, que passa um pouco do casco. */
function porPonta(c: ContextoDoMovel, cena: Cena, n: Navio): void {
  const { k, medida, proa, madeira: { escada } } = n
  const funda = 58 * k
  const forma: Forma = { b: [proa - funda, -0.6 * n.meiaBoca, proa, 0.6 * n.meiaBoca], d: (x, y) => Math.max(medida.longe(x, y) + TAMPO * k, proa - funda + (y * y) / (46 * k) - x) }
  noNavio(c, cena, n, forma, liso(escada[4]), { bisel: 1.4, contorno: 0.24, semente: 31, projeta: { dist: 4 * k, forca: 0.36, suave: 1.4 } }, (x, y, s) => {
    const larga = 10.4 * k
    const j = Math.floor((x - proa) / larga)
    const v = x - proa - j * larga
    const daQuina = x - (proa - funda + (y * y) / (46 * k))
    porTom(s, escada, 4 + 0.5 * (hash(-j, 7, 3111) - 0.5) + 0.7 * veio(y, v, 151 - j) - passoSuave(1.1, 0.25, Math.min(v, larga - v)) + 0.4 * passoSuave(2.6 * k, 1.2 * k, daQuina))
  })
  const [x0, x1] = [proa - 30 * k, proa + FOLGA - 0.4]
  const meia = 4.6 * k
  const roda: Forma = { b: [x0, -meia, x1, meia], d: (x, y) => Math.max(Math.abs(y) - meia * (1 - 0.45 * passoSuave(x1 - 9 * k, x1, x)), x0 - x, x - x1 + (y * y) / (3 * k)) }
  noNavio(c, cena, n, roda, liso(escada[4]), { bisel: 1.5, contorno: 0.24, semente: 33, projeta: { dist: 2.4 * k, forca: 0.36, suave: 1 } }, (x, y, s) => porTom(s, escada, 4.05 + 0.7 * veio(x, y, 157)))
}

// ---------- o navio ----------

/** Curto assim, o convés não tem lugar para tudo (px). */
const CURTO = { escotilha: 6.6 * G, abitas: 5 * G } as const

/** Monta o casco e o que é preso nele, de baixo para cima. As versões põem os mastros por cima do que volta daqui. */
export function porNavio(c: ContextoDoMovel, cena: Cena, { parte, mastro, escotilha, cabo }: DesenhoDoNavio): Navio {
  const n = novoNavio(c, parte)
  const { popa, proa, k, meiaBoca } = n
  cena.corDoPiso = ESCURO_DO_MAR
  porSombraDoCasco(c, cena, { ...n, longe: n.medida.longe, caixa: [popa, -meiaBoca, proa, meiaBoca], cortadoNaPopa: !n.temPopa, cortadoNaProa: !n.temProa }, ALTURA_DO_NAVIO_DE_CIMA * G)
  porCasco(c, cena, n)
  const comprido = proa - popa
  const doMeio = lugarDoMastro(n)
  if (escotilha && comprido > CURTO.escotilha * k) porEscotilha(c, cena, n, doMeio + 104 * k)
  if (mastro) porLugarDoMastro(c, cena, n, doMeio)
  if (n.temProa) {
    const x = proa - 1.12 * meiaBoca
    if (comprido > CURTO.abitas * k) {
      if (cabo) porCaboDaAncora(c, cena, n, x)
      porAbitas(c, cena, n, x)
    }
    porPonta(c, cena, n)
  }
  porCabecos(c, cena, n)
  if (n.temPopa) {
    porPopaAlta(c, cena, n)
    for (const lado of [-1, 1]) porEscadinha(c, cena, n, lado)
    porBalaustrada(c, cena, n)
  }
  return n
}

/** No meio do convés de baixo; com a proa, um pouco para a popa, que a ponta estreita não conta. */
export function lugarDoMastro(n: Navio): number {
  const de = n.temPopa ? n.degrau : n.popa
  const ate = n.temProa ? n.proa - 1.1 * n.meiaBoca : n.proa
  return de + (ate - de) * 0.42
}

export const montarNavioDeCima: MontarMovel = (c, cena) => {
  porNavio(c, cena, { parte: 'inteiro', mastro: true, escotilha: true, cabo: true })
}
