/**
 * CORDÃO DE HERA (22/12/2026): o fio de folhinhas que corre pela fenda da pedra, pelo muro ou pela viga, visto de cima.
 * Como lê a 25% de zoom: um traço verde miúdo que engrossa e afina, com pontas soltas para os lados.
 *
 * O corrido é um módulo de 1,2 casa para riscar no modo Traço: em todos os desenhos o fio entra e sai no meio da altura do
 * quadro, com a mesma inclinação nas duas pontas, e quem faz a curva é o mestre. Sem marca forte, porque no traço o desenho
 * se repete. O cheio no meio e o de ramo têm 2 casas e se pousam um a um, por cima dele.
 *
 * O que não serviu: módulo de 2 casas no traço. O programa só tem oito rumos, e entre um e outro as pontas de um módulo
 * comprido se desencontravam em escada; e uma ponta solta comprida, que virava marca repetida.
 */
import type { Rgb } from '../../texturas/ruido'
import type { Ponto } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, ruido, type Cena } from '../../texturas/meioTermo/moveis/motor'
import type { DefinicaoDeCarimbo } from '../embutidos'
import { LUZ_X, LUZ_Y, sorteioDaPeca, VOLTA } from './_folha'
import { folhasDaHaste, haste, porHaste, porHera, SECA_DA_HERA, tonsDaHera, VERDE_DA_HERA, type CoresDaHera, type FeitioDaHera, type FolhaDeHera, type Haste } from './_hera'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** Folhas a mais em cada ponta do módulo: na curva são elas que tapam a cunha entre dois. */
const NA_PONTA = 3
/** Px entre dois pontos do fio: o mesmo passo das hastes. */
const PASSO = 2

interface Jeito {
  readonly casas: number
  /** Do meio do quadro a cada ponta do fio (px). No traço, os módulos ficam a 0,8 do tamanho, e um fio entra no outro. */
  readonly meia: number
  readonly cores: CoresDaHera
  readonly feitio: FeitioDaHera
  /** O comprimento da folha nas pontas e no meio do fio (px), e o vão entre duas. */
  readonly folha: readonly [number, number]
  readonly vao: number
  /** Quantas pontas soltas saem para os lados, e o comprimento da maior (px). */
  readonly pontas: number
  readonly comprida: number
  /** Quantos trechos do fio aparecem quase sem folha. */
  readonly falhas: number
  /** Folhas a mais em volta do meio do fio. */
  readonly recheio: number
  /** O comprimento (px) do ramo que larga do meio e vai embora para um lado; 0 = sem ramo. */
  readonly ramo: number
}

interface NaPilha {
  readonly folha: FolhaDeHera
  readonly alto: number
  readonly nova: number
}

/** O fio, sem giro: entra e sai em y = 0, com a mesma inclinação. */
function fioDoModulo(semente: number, meia: number): Haste {
  const sorte = sorteioDaPeca(semente, 16100)
  const larga = (sorte(0, 1) < 0.5 ? 1 : -1) * (0.8 + 1.4 * sorte(0, 2))
  const curta = 1 + 0.9 * sorte(0, 3)
  const fase = sorte(0, 4) * VOLTA
  const passos = Math.round((2 * meia) / PASSO)
  const pontos = Array.from({ length: passos + 1 }, (_, i): Ponto => {
    const t = i / passos
    return [-meia + 2 * meia * t, larga * Math.sin(VOLTA * t) + curta * (Math.sin(VOLTA * 2 * t + fase) - Math.sin(fase))]
  })
  const rumos = pontos.map((_, i) => {
    const a = pontos[Math.max(0, i - 1)]
    const b = pontos[Math.min(passos, i + 1)]
    return Math.atan2(b[1] - a[1], b[0] - a[0])
  })
  return { pontos, rumos }
}

/** As falhas do fio: de onde a onde (0 a 1) quase não há folha. */
function falhasDoFio(semente: number, quantas: number): (t: number) => boolean {
  const sorte = sorteioDaPeca(semente, 16200)
  const trechos = Array.from({ length: quantas }, (_, i): readonly [number, number] => {
    const meio = (i + 0.3 + 0.4 * sorte(i, 1)) / quantas
    const meia = 0.07 + 0.05 * sorte(i, 2)
    return [meio - meia, meio + meia]
  })
  return (t) => trechos.some(([de, ate]) => t > de && t < ate)
}

function montar(c: ContextoDoCarimbo, cena: Cena, j: Jeito): void {
  cena.corDoPiso = PISO_DA_FOLHA
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const sorte = sorteioDaPeca(c.semente, 16300)
  const reto = fioDoModulo(c.semente, j.meia)
  const fio: Haste = { pontos: reto.pontos.map(([x, y]): Ponto => [x * co - y * si, x * si + y * co]), rumos: reto.rumos.map((r) => r + c.giro) }
  const falhou = falhasDoFio(c.semente, j.falhas)
  const pilha: NaPilha[] = []
  porHaste(c, cena, fio, j.cores.haste, 0.75, 3)
  const [pequena, grande] = j.folha
  folhasDaHaste(fio, { feitio: j.feitio, vao: [j.vao, j.vao], tamanho: [1, 1], abre: 1.05, semente: c.semente * 90 }).forEach(({ folha, ponta }, n) => {
    if (falhou(ponta) && sorte(n, 1) < 0.8) return
    const cheia = Math.sin(Math.PI * ponta) ** 0.8 * (0.75 + 0.5 * ruido(ponta * 7 + c.semente * 3.1, 2.2))
    // Folha miúda entre as grandes: todas do mesmo tamanho, o cordão lia como guirlanda de festa.
    const tamanho = (pequena + (grande - pequena) * cheia) * (0.72 + 0.44 * sorte(n, 4))
    pilha.push({ folha: { ...folha, comprimento: folha.comprimento * tamanho }, alto: 0.25 + 0.75 * sorte(n, 2), nova: sorte(n, 3) < 0.2 ? 0.8 : 0 })
  })
  /** Uma haste que larga do fio na altura `t` (0 a 1), com as folhas dela. */
  const brotar = (n: number, t: number, lado: number, abre: number, comprimento: number, vira: number): void => {
    const em = Math.round((fio.pontos.length - 1) * t)
    const [x, y] = fio.pontos[em]
    const h = haste({ x, y, rumo: fio.rumos[em] + lado * abre, comprimento, vira, treme: 0.6, numero: c.semente * 20 + n })
    porHaste(c, cena, h, j.cores.haste, 0.55, 10 + n)
    for (const { folha, ponta } of folhasDaHaste(h, { feitio: j.feitio, vao: [j.vao * 1.1, j.vao * 1.4], tamanho: [grande * 0.88, pequena * 0.85], abre: 0.95, semente: c.semente * 90 + 10 + n })) {
      pilha.push({ folha, alto: 0.6 * (1 - ponta) + 0.25 * sorte(200 + n, 5), nova: ponta > 0.7 ? 0.75 : 0 })
    }
  }
  // Muitas pontas curtas, dos dois lados: uma só, comprida, virava marca repetida a cada módulo do traço.
  for (let i = 0; i < j.pontas; i += 1) {
    const n = 100 + i
    const t = 0.08 + (0.84 * (i + 0.15 + 0.7 * sorte(n, 1))) / j.pontas
    brotar(i, t, i % 2 === c.semente % 2 ? 1 : -1, 0.5 + 0.7 * sorte(n, 2), j.comprida * (0.5 + 0.5 * sorte(n, 3)), (sorte(n, 4) - 0.5) * 1.2)
  }
  if (j.ramo > 0) {
    const lado = c.semente % 2 === 0 ? 1 : -1
    brotar(50, 0.3 + 0.14 * sorte(50, 1), lado, 0.75 + 0.25 * sorte(50, 2), j.ramo, -lado * 0.5)
  }
  for (let i = 0; i < NA_PONTA * 2; i += 1) {
    const n = 400 + i
    const [x, y] = fio.pontos[i % 2 === 0 ? 1 : fio.pontos.length - 2]
    const rumo = c.giro + (i % 2 === 0 ? Math.PI : 0) + (Math.floor(i / 2) - 1) * 1.15 + (sorte(n, 1) - 0.5) * 0.6
    pilha.push({ folha: { feitio: j.feitio, x: x + Math.cos(rumo) * 0.8, y: y + Math.sin(rumo) * 0.8, rumo, comprimento: pequena * (0.85 + 0.25 * sorte(n, 2)), semente: 8000 + n }, alto: 0.1 + 0.3 * sorte(n, 3), nova: 0 })
  }
  for (let i = 0; i < j.recheio; i += 1) {
    const n = 300 + i
    const t = 0.5 + 0.34 * (sorte(n, 1) + sorte(n, 2) - 1)
    const [x, y] = fio.pontos[Math.round((fio.pontos.length - 1) * t)]
    const longe = (sorte(n, 3) + sorte(n, 4) - 1) * 9
    const rumo = c.giro + (longe >= 0 ? 1 : -1) * Math.PI * (0.3 + 0.4 * sorte(n, 5))
    pilha.push({ folha: { feitio: j.feitio, x: x - si * longe, y: y + co * longe, rumo, comprimento: grande * (0.72 + 0.3 * sorte(n, 6)), semente: 7000 + n }, alto: 1 - Math.abs(longe) / 12, nova: 0 })
  }
  pilha.sort((a, b) => a.alto - b.alto)
  for (const { folha, alto, nova } of pilha) {
    const daVirada = Math.cos(folha.rumo) * LUZ_X + Math.sin(folha.rumo) * LUZ_Y
    const clarao = ruido(folha.x * 0.08 + c.semente * 3.3, folha.y * 0.08 + 7)
    const tom = 1.3 + 3 * alto + 1.4 * clarao + 0.6 * daVirada
    porHera(c, cena, folha, tonsDaHera(j.cores, Math.round(tom * 2) / 2, nova), { fio: j.feitio === 'redonda' ? 0.4 : 0.5, alto: 1.3 + alto })
  }
}

export type CordaoDeHera = CarimboPintado & Pick<DefinicaoDeCarimbo, 'traco'>

/** `corrido` = o de riscar de ponta a ponta; os outros têm marca forte e se pousam um a um. */
function cordao(id: string, nome: string, j: Jeito, corrido: boolean): CordaoDeHera {
  return { ...carimboPintado({ id, nome, casas: j.casas, altura: 0, sombra: 'nenhuma', montar: (c, cena) => montar(c, cena, j) }), traco: { espaco: 0.8, emenda: true, rumo: true, preferido: corrido } }
}

const FIO: Jeito = { casas: 1.2, meia: 26.5, cores: VERDE_DA_HERA, feitio: 'redonda', folha: [6.2, 7], vao: 2.1, pontas: 6, comprida: 10, falhas: 0, recheio: 0, ramo: 0 }

export const carimbo = cordao('hera-em-cordao', 'Cordão de hera', FIO, true)
export const tresPontas = cordao('hera-em-cordao-tres-pontas', 'Cordão de hera de três pontas', { ...FIO, feitio: 'tres', meia: 25.8, folha: [6.4, 7.2] }, true)
export const cheio = cordao('hera-em-cordao-cheio', 'Cordão de hera cheio no meio', { ...FIO, casas: 2, meia: 48, folha: [5.4, 7.6], pontas: 9, comprida: 15, recheio: 36 }, false)
export const falhado = cordao('hera-em-cordao-falhado', 'Cordão de hera falhado', { ...FIO, vao: 2.8, pontas: 3, falhas: 2 }, true)
export const comRamo = cordao('hera-em-cordao-ramo', 'Cordão de hera com ramo', { ...FIO, casas: 2, meia: 48, folha: [5.4, 7.6], pontas: 7, comprida: 11, ramo: 42 }, false)
export const seca = cordao('hera-em-cordao-seca', 'Cordão de hera seca', { ...FIO, cores: SECA_DA_HERA }, true)

export const paleta: readonly Rgb[] = [VERDE_DA_HERA, SECA_DA_HERA].flatMap((c) => [...c.escada, c.fio, c.nova, c.haste])
