/**
 * CAIXA COMPRIDA DE TÁBUAS (22/12/2026, item 16 do goal, família "Pólvora, caixa e mochila", 1,7 x 0,6 casa): a caixa que
 * serve para tudo. É lenheira na cabana, arca no quarto de peão, banco de parede na taverna e caixa de armas no porão.
 *
 * A 25% de zoom ela lê como uma prancha clara e comprida com faixas de través. São as TRAVESSAS que dizem caixa: sem elas
 * o tampo de tábuas corridas vira assoalho ou porta caída. Não tem fechadura nem canto de metal, que é o que o baú tem; o
 * que ela tem é a alça de corda nas duas cabeceiras, e é a alça que diz por onde se carrega.
 *
 * O TAMANHO dela varia muito (0,9 a 1,9 casa), então ela é montada na pegada e não esticada: a tábua cresce, a travessa,
 * o prego e a corda não. A partir de uma casa e um terço entra a travessa do meio.
 *
 * Aqui ficam a caixa FECHADA (o desenho de partida) e as partes que as abertas reusam (`versoes/caixaCompridaVersoes.ts`).
 * Material: `madeira`. A corda e o ferro dos pregos são fixos.
 */
import { hash, type Rgb } from '../../ruido'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { caixa, elipse, menos, poligono, type Forma } from './formas'
import type { Cena, MaterialDaPeca, Projecao } from './motor'
import { ESCURO_DO_CAIXOTE, levada, madeiraCrua, porNoLugar, prego, sombraNoChao, sombraNoDeBaixo, type Lugar, type Por } from './apoioDosCaixotes'
import { liso } from './apoioDosLivrosEPapeis'
import { corda } from './apoioDosFardosSacosEVasos'
import { curva } from './apoioDaPolvoraCaixaEMochila'

/** A altura da caixa, em casas. */
const ALTURA_DA_CAIXA = 0.4
/** A largura da travessa e a da tábua do tampo, mais ou menos (px do protótipo). */
const TRAVESSA = 6
const TABUA = 8.4
/** Daqui para cima (px de tampo) a caixa leva a travessa do meio. */
const TAMPO_COM_TRES = 68

export interface CaixaDeTabuas extends Lugar {
  /** Os meios lados da caixa, sem as alças (px). */
  readonly a: number
  readonly b: number
  readonly topo: number
  readonly mad: MaterialDaPeca
  readonly sem: number
}

/** O quanto a alça sai da cabeceira (px). */
export const SAI_A_ALCA = 3.3
const FOLGA_DO_LADO = 0.9

/** A caixa que cabe na pegada, com o lugar das duas alças. */
export function caixaNaPegada(c: ContextoDoMovel, sem: number): CaixaDeTabuas {
  return { x: 0, y: 0, ang: 0, a: c.hw - SAI_A_ALCA, b: c.hh - FOLGA_DO_LADO, topo: c.g * ALTURA_DA_CAIXA, mad: madeiraCrua(c.m.madeira), sem }
}

// ---------- a alça ----------

const CORDA_DA_ALCA: Rgb = [0xb2, 0x99, 0x69]

/** A alça de corda numa cabeceira: a volta curta que sai de dois furos, cada um com o nó dela. */
export function alca(c: ContextoDoMovel, cena: Cena, q: CaixaDeTabuas, lado: 1 | -1): void {
  const por = porNoLugar(c, cena, q)
  const { a, b, topo } = q
  const em = Math.min(5.4, b * 0.42)
  const volta = curva([[lado * (a - 1.6), -em], [lado * (a + 1.5), -em * 0.86], [lado * (a + SAI_A_ALCA - 1), -em * 0.1], [lado * (a + 1.7), em * 0.8], [lado * (a - 1.6), em]])
  const forma = levada(poligono(volta), q)
  cena.sombras.push({ forma, z: topo * 0.5, forca: 0.24, suave: 1 })
  corda(c, por, q, volta, 1.05, { cor: CORDA_DA_ALCA, volta: 2.2, projeta: { dist: 1, forca: 0.34, suave: 0.6 } })
}

// ---------- as tábuas e as travessas ----------

const SOMBRA_DA_TRAVESSA: Projecao = { dist: 1.7, forca: 0.42, suave: 0.8 }
/** A ponta serrada da tábua, mais clara que a cara dela. */
const PONTA_SERRADA = 1.12
const RACHA: MaterialDaPeca = liso([0x5a, 0x41, 0x30])

/** Uma tábua ao comprido de (x0, y0) a (x1, y1): cada ponta acaba onde quis, com o corte claro da serra. */
export function tabuaCorrida(por: Por, x0: number, y0: number, x1: number, y1: number, mad: MaterialDaPeca, tom: number, sem: number, lasca = false): void {
  const [de, ate] = [x0 + 1.3 * hash(1, sem, 1011), x1 - 1.3 * hash(2, sem, 1011)]
  const reta = caixa(de, y0, ate, y1, 0.5)
  const forma: Forma = lasca ? menos(reta, poligono([[ate - 5.4, y1 + 1], [ate - 3.6, y1 - 1.5], [ate - 1.7, y1 - 1.9], [ate - 1, y1 - 3.6], [ate + 1, y1 - 4.4], [ate + 1, y1 + 1]])) : reta
  por(forma, mad, { tabua: 0, bisel: 0.9, contorno: 0.2, tom, semente: sem })
  for (const [x, d] of [[de, 1.2], [ate, -1.2]]) por(caixa(Math.min(x, x + d) + 0.2, y0 + 0.5, Math.max(x, x + d) - 0.2, lasca && d < 0 ? y1 - 4 : y1 - 0.5, 0.2), mad, { tabua: 0, bisel: 0, contorno: 0, tom: tom * PONTA_SERRADA, semente: sem + 1 })
  const meio = (y0 + y1) / 2
  if (hash(3, sem, 1011) < 0.6) {
    // A racha, que começa na ponta e corre pelo veio.
    const [x, l] = [ate - 0.6, 8 + 9 * hash(4, sem, 1011)]
    const y = meio + (hash(5, sem, 1011) - 0.5) * (y1 - y0) * 0.4
    por(poligono([[x, y - 0.5], [x - l * 0.5, y - 0.25 + 0.5], [x - l, y + 0.7], [x - l * 0.5, y + 0.85], [x, y + 0.5]]), RACHA, { bisel: 0, contorno: 0, alfa: 0.8 })
  }
  if (hash(6, sem, 1011) < 0.7) {
    const x = de + (ate - de) * (0.24 + 0.5 * hash(7, sem, 1011))
    const y = meio + (hash(8, sem, 1011) - 0.5) * (y1 - y0) * 0.3
    por(elipse(x, y, 2, 1.1), mad, { tabua: 0, bisel: 0, contorno: 0, tom: tom * 0.82, semente: sem, suave: 0.8 })
    por(elipse(x, y, 1.05, 0.6), RACHA, { bisel: 0, contorno: 0, alfa: 0.7, suave: 0.4 })
  }
}

/** Uma travessa pregada de través em `x`, de meia largura `m` e meio comprimento `b`, com as quinas serradas. */
function travessa(por: Por, x: number, m: number, b: number, cortes: readonly number[], mad: MaterialDaPeca, tom: number, sem: number): void {
  const q = 1.1
  const forma = poligono([[x - m, -b + q], [x - m + q, -b], [x + m - q, -b], [x + m, -b + q], [x + m, b - q], [x + m - q, b], [x - m + q, b], [x - m, b - q]])
  por(forma, mad, { eixo: QUARTO, tabua: 0, bisel: 1, contorno: 0.2, tom, semente: sem, projeta: SOMBRA_DA_TRAVESSA })
  // Dois pregos por tábua, desencontrados: em fila, os dois rachariam a travessa no mesmo veio.
  for (let i = 1; i < cortes.length; i += 1) {
    const [y0, y1] = [cortes[i - 1], cortes[i]]
    prego(por, x - m * 0.42, y0 + (y1 - y0) * 0.32, 0.78)
    prego(por, x + m * 0.42, y0 + (y1 - y0) * 0.68, 0.78)
  }
}

/** Os cortes entre as tábuas de um tampo de meia largura `b`: três ou quatro, nenhuma da mesma largura. */
function cortesDoTampo(b: number, sem: number): number[] {
  const n = Math.max(3, Math.round((2 * b) / TABUA))
  return Array.from({ length: n + 1 }, (_, i) => -b + ((2 * b) / n) * (i === 0 || i === n ? i : i + (hash(i, sem, 1012) - 0.5) * 0.3))
}

/** A fresta entre duas tábuas do tampo (px). */
const FRESTA = 0.8

/** A tampa: o escuro das frestas, as tábuas ao comprido e as travessas por cima. */
export function tampaDeTabuas(c: ContextoDoMovel, cena: Cena, q: CaixaDeTabuas, degrau: number, lascada: number): void {
  const { a, b, mad, sem } = q
  const por = porNoLugar(c, cena, q)
  const r = 0.9
  por(caixa(-a + r, -b + r, a - r, b - r), mad, { tabua: 0, bisel: 0, contorno: 0, tom: 0.46, semente: sem, projeta: degrau > 0 ? sombraNoDeBaixo(degrau) : undefined })
  const cortes = cortesDoTampo(b, sem)
  for (let i = 1; i < cortes.length; i += 1) {
    const [y0, y1] = [cortes[i - 1] + (i === 1 ? 0 : FRESTA / 2), cortes[i] - (i === cortes.length - 1 ? 0 : FRESTA / 2)]
    tabuaCorrida(por, -a, y0, a, y1, mad, 0.84 + 0.2 * hash(i, sem, 1013), sem + 10 * i, i === lascada)
  }
  const [m, meia] = [TRAVESSA / 2, b - 0.9]
  const ponta = a - Math.min(9, a * 0.24)
  const onde = 2 * a > TAMPO_COM_TRES ? [-ponta, 0.6, ponta] : [-ponta, ponta]
  onde.forEach((x, i) => travessa(por, x, m, meia, cortes, mad, 1.08 - 0.05 * (i % 2), sem + 60 + i))
}

export const montarCaixaComprida: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIXOTE
  const q = caixaNaPegada(c, 1100)
  sombraNoChao(cena, levada(caixa(-q.a, -q.b, q.a, q.b, 0.6), q), q.topo, true)
  alca(c, cena, q, -1)
  alca(c, cena, q, 1)
  tampaDeTabuas(c, cena, q, 0, cortesDoTampo(q.b, q.sem).length - 1)
}
