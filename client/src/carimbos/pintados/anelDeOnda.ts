/**
 * ANEL DE ONDA (22/12/2026): os fios claros que a água faz em volta do que sai dela, vistos de cima. O miolo é vazio: a pedra,
 * a estaca, a folha boiando ou o barco fica dentro. O carimbo mora embaixo do móvel, então dá para pôr depois do barco já no
 * lugar. É o que faz a peça parecer dentro da água, e não colada por cima.
 *
 * Como lê a 25% de zoom: uma auréola fina e quebrada em volta da pedra, da estaca ou do barco.
 *
 * Por que é assim: cada fio é a volta da própria peça, mais larga e mais mole quanto mais longe, quebrada em dois ou três
 * riscos de pincel cujas pontas passam uma pela outra, como escama. O de dentro é forte e o de fora quase some.
 */
import { caixa, capsula, poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { Rgb } from '../../texturas/ruido'
import { sorteioDaPeca, VOLTA } from './_folha'
import { AGUA, BRASA, girado, pesoDaLuz, porOndas, PX, voltaDaPeca, type Pincelada, type TintaDaOnda, type VoltaDaPeca } from './_ondas'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

type Sorte = ReturnType<typeof sorteioDaPeca>

/** Um fio do anel: a distância da peça (em casas), a meia grossura (px), a força, o tremido (px), em quantos riscos ele se
 *  quebra e quanto da volta eles cobrem. */
interface Fio {
  readonly longe: number
  readonly meia: number
  readonly forca: number
  readonly treme: number
  readonly riscos: number
  readonly cobre: number
}

const DENTRO: Fio = { longe: 0.08, meia: 1.3, forca: 0.8, treme: 1.6, riscos: 2, cobre: 0.9 }
const MEIO: Fio = { longe: 0.175, meia: 1, forca: 0.52, treme: 2.4, riscos: 2, cobre: 0.76 }
const FORA: Fio = { longe: 0.3, meia: 0.75, forca: 0.32, treme: 3, riscos: 2, cobre: 0.46 }
const TRES_FIOS: readonly Fio[] = [DENTRO, MEIO, FORA]
const DOIS_FIOS: readonly Fio[] = [{ ...DENTRO, riscos: 3, cobre: 0.86 }, { ...MEIO, longe: 0.21, meia: 0.95, cobre: 0.62 }]
const ARCOS: readonly Fio[] = [
  { ...DENTRO, riscos: 4, cobre: 0.62, treme: 2.2 },
  { ...MEIO, riscos: 3, cobre: 0.46, treme: 3 },
  { ...FORA, riscos: 3, cobre: 0.34 },
]
/** A volta do barco é comprida: mais riscos, para nenhum virar arame. */
const COMPRIDOS: readonly Fio[] = [
  { ...DENTRO, riscos: 4, cobre: 0.88, meia: 1.45 },
  { ...MEIO, riscos: 4, cobre: 0.7, meia: 1.1 },
  { ...FORA, riscos: 4, cobre: 0.46, meia: 0.85 },
]

/** Quanto um fio começa depois do de dentro, na volta: nenhuma falha cai em cima da outra. */
const DESENCONTRO = 0.37

/** Um trecho da volta em que o fio aparece, de 0 a 1; passa de 1 quando atravessa o começo. */
type Trecho = readonly [number, number]

function trechosDoFio({ riscos, cobre }: Fio, sorte: Sorte, qual: number): Trecho[] {
  const partes = Array.from({ length: riscos }, (_, k) => 0.7 + 0.6 * sorte(qual * 10 + k, 1))
  const vaos = Array.from({ length: riscos }, (_, k) => 0.35 + 1.3 * sorte(qual * 10 + k, 2))
  const [somaDasPartes, somaDosVaos] = [partes, vaos].map((lista) => lista.reduce((s, x) => s + x, 0))
  let de = sorte(0, 3) + qual * DESENCONTRO
  return partes.map((parte, k): Trecho => {
    const ate = de + (parte / somaDasPartes) * cobre
    const trecho: Trecho = [de, ate]
    de = ate + (vaos[k] / somaDosVaos) * (1 - cobre)
    return trecho
  })
}

/** O passo dos pontos do risco, e em quantos px a ponta foge do fio. */
const PASSO = 2.4
const FOGE = { nascendo: 2.4, morrendo: 1.8, emQuantos: 18 } as const

function pincelada(volta: VoltaDaPeca, giro: number, [de, ate]: Trecho, fio: Fio, semente: number): Pincelada {
  const comprimento = (ate - de) * volta.comprimento
  const passos = Math.max(6, Math.round(comprimento / PASSO))
  const pontos = Array.from({ length: passos + 1 }, (_, i): Ponto => {
    const t = i / passos
    const u = t * comprimento
    const treme = fio.treme * (1.3 * ruido(u * 0.055 + semente * 5.7, semente * 2.3) + 0.5 * ruido(u * 0.16 + semente * 9.1, semente * 4.1))
    // A ponta que nasce vem de fora e a que morre entra: uma passa pela outra, como escama.
    const foge = FOGE.nascendo * Math.max(0, 1 - u / FOGE.emQuantos) ** 2 - FOGE.morrendo * Math.max(0, 1 - (comprimento - u) / FOGE.emQuantos) ** 2
    return girado(giro, volta.em(de + (ate - de) * t, treme + foge))
  })
  return {
    pontos,
    meia: fio.meia,
    forca: fio.forca,
    nasce: 15,
    morre: 23,
    semente,
    peso: (t) => pesoDaLuz(...girado(giro, volta.fora(de + (ate - de) * t))),
  }
}

interface Jeito {
  readonly casas: number
  readonly fios: readonly Fio[]
  /** A peça que está na água, sem giro. */
  readonly peca: (sorte: Sorte) => Forma
  /** Quanto o canto amolece no fio de dentro, em px. */
  readonly amacia: number
  /** Troca o sorteio, para o anel de dois fios não ser o de três com um fio a menos. */
  readonly salto: number
  readonly tinta?: TintaDaOnda
}

function anel(id: string, nome: string, { casas, fios, peca, amacia, salto, tinta = AGUA }: Jeito): CarimboPintado {
  const montar = (c: ContextoDoCarimbo, cena: Cena): void => {
    const sorte = sorteioDaPeca(c.semente, salto)
    const forma = peca(sorte)
    const pinceladas = fios.flatMap((fio, qual) => {
      const volta = voltaDaPeca(forma, fio.longe * PX, amacia + qual * 3)
      return trechosDoFio(fio, sorte, qual).map((trecho, k) => pincelada(volta, c.giro, trecho, fio, 1 + salto + c.semente * 31 + qual * 7 + k))
    })
    porOndas(c, cena, pinceladas, tinta, (casas * PX * 1.2) / 2)
  }
  return carimboPintado({ id, nome, casas, altura: 0, sombra: 'nenhuma', montar })
}

// ---------- o que está dentro do anel ----------

/** Uma peça pelo raio em cada rumo, em casas. */
function pelaBeira(raio: (a: number) => number): Forma {
  return poligono(
    Array.from({ length: 40 }, (_, i): Ponto => {
      const a = (i / 40) * VOLTA
      const r = raio(a) * PX
      return [Math.cos(a) * r, Math.sin(a) * r]
    }),
  )
}

/** O redondo frouxo: um ovo, mais gordo de um lado, virado para um rumo em cada desenho. */
function ovo(sorte: Sorte): Forma {
  const vira = sorte(0, 5) * VOLTA
  const achata = 0.03 + 0.05 * sorte(0, 6)
  return pelaBeira((a) => 0.475 * (1 + achata * Math.cos(2 * (a - vira)) + 0.035 * Math.cos(3 * a - vira * 2)))
}

/** A pedra de canto torto, deitada: cinco a sete quinas, nenhuma igual. */
function pedra(sorte: Sorte): Forma {
  const cantos = 5 + Math.floor(sorte(0, 7) * 3)
  return poligono(
    Array.from({ length: cantos }, (_, i): Ponto => {
      const a = ((i + 0.6 * (sorte(i, 8) - 0.5)) / cantos) * VOLTA
      const r = (0.4 + 0.2 * sorte(i, 9)) * PX
      return [Math.cos(a) * r * 1.06, Math.sin(a) * r * 0.9]
    }),
  )
}

/** O feijão: duas pedras juntas, com a cintura de um lado só. */
function feijao(sorte: Sorte): Forma {
  const cintura = 0.15 + 0.05 * sorte(0, 5)
  const lado = 0.05 * (sorte(0, 6) - 0.5)
  return pelaBeira((a) => {
    const daCintura = Math.atan2(Math.sin(a + VOLTA / 4), Math.cos(a + VOLTA / 4))
    return 0.43 + 0.13 * Math.cos(2 * a) + lado * Math.cos(a) + 0.03 * Math.sin(a) - cintura * Math.exp(-((daCintura / 0.55) ** 2))
  })
}

/** O casco: popa reta à esquerda, bojo no meio e proa em ponta à direita, como o nosso bote. */
const casco = (): Forma =>
  poligono(
    [
      [-1.47, -0.6],
      [-0.85, -0.7],
      [-0.2, -0.75],
      [0.45, -0.66],
      [1, -0.42],
      [1.49, 0],
      [1, 0.42],
      [0.45, 0.66],
      [-0.2, 0.75],
      [-0.85, 0.7],
      [-1.47, 0.6],
    ].map(([x, y]): Ponto => [x * PX, y * PX]),
  )
/** O tronco caído de 3 casas; o de 4,5 é o mesmo anel, uma vez e meia maior. */
const tronco = (): Forma => capsula(-1.25 * PX, 0, 1.25 * PX, 0, 0.24 * PX)
const quina = (): Forma => caixa(-0.45 * PX, -0.45 * PX, 0.45 * PX, 0.45 * PX, 3)

export const carimbo = anel('anel-de-onda', 'Anel de onda', { casas: 1.8, fios: TRES_FIOS, peca: ovo, amacia: 4, salto: 9400 })
export const doisFios = anel('anel-de-onda-dois-fios', 'Anel de onda de dois fios', { casas: 1.8, fios: DOIS_FIOS, peca: ovo, amacia: 4, salto: 9420 })
export const falhado = anel('anel-de-onda-falhado', 'Anel de onda falhado', { casas: 1.8, fios: ARCOS, peca: ovo, amacia: 4, salto: 9440 })
export const torto = anel('anel-de-onda-torto', 'Anel de onda torto', { casas: 1.8, fios: TRES_FIOS, peca: pedra, amacia: 4, salto: 9460 })
export const emFeijao = anel('anel-de-onda-feijao', 'Anel de onda em feijão', { casas: 1.8, fios: TRES_FIOS, peca: feijao, amacia: 5, salto: 9480 })
export const quadrado = anel('anel-de-onda-quadrado', 'Anel de onda quadrado', { casas: 1.8, fios: TRES_FIOS, peca: quina, amacia: 4, salto: 9500 })
export const comprido = anel('anel-de-onda-comprido', 'Anel de onda comprido', { casas: 3.8, fios: COMPRIDOS, peca: casco, amacia: 7, salto: 9520 })
export const doTronco = anel('anel-de-onda-tronco', 'Anel de onda do tronco', { casas: 3.8, fios: COMPRIDOS, peca: tronco, amacia: 5, salto: 9540 })
export const quente = anel('anel-de-onda-quente', 'Anel de onda quente', { casas: 1.8, fios: TRES_FIOS, peca: pedra, amacia: 4, salto: 9560, tinta: BRASA })

export const paleta: readonly Rgb[] = [AGUA.fraca, AGUA.crista, BRASA.fraca, BRASA.crista]
