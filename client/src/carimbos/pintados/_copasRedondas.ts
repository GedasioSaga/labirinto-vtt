/**
 * A COPA REDONDA (não é carimbo): a árvore fechada vista do alto, sem galho nem tronco à vista. É o esqueleto das peças
 * da família, a verde, a de outono e a nevada: a mesma árvore em três estações, com os gomos no mesmo lugar.
 *
 * A copa é feita de GOMOS, os cachos de folhas de uma árvore de verdade: seis ou sete em volta e um no meio, o mais
 * alto. Cada gomo tem quatro rodas de folhas, cada roda menor e mais alta que a de fora, e joga sombra no gomo de baixo.
 * Aqui se decide ONDE cada folha cai e quanta luz ela pega; a cor é de cada peça.
 */
import type { Rgb } from '../../texturas/ruido'
import { elipse, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import type { Cena, OpcoesDaPeca, Projecao } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, porFolha, sorteioDaPeca, VOLTA, type Folha } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

// ---------- as folhagens ----------

/** Uma roda de folhas do gomo, em frações do raio dele; `degrau` é o tom na escada, `vira` o quanto a folha foge do rumo certo. */
export interface Roda {
  readonly ponta: number
  readonly folhas: number
  readonly comprimento: number
  readonly largura: number
  readonly degrau: number
  readonly vira: number
}

/** O jeito das folhas de uma árvore. */
export interface Folhagem {
  /** Da roda de fora para a de dentro. */
  readonly rodas: readonly Roda[]
  /** Quantas folhas soltas caem por cima de cada gomo. */
  readonly soltas: number
  /** O tom da folha solta no meio do gomo, e quanto ele cai até a beira. */
  readonly tomDaSolta: number
  readonly quedaDaSolta: number
  /** De 0 (ponta fina) a 0,8 (ponta gorda). */
  readonly cheia: number
  /** Quantos degraus de luz vale a virada da folha para a luz. */
  readonly daVirada: number
}

/** A de verão: folha larga, e o claro no alto de cada gomo. */
export const DE_VERAO: Folhagem = {
  rodas: [
    { ponta: 1, folhas: 15, comprimento: 0.52, largura: 0.44, degrau: 0.9, vira: 0.5 },
    { ponta: 0.75, folhas: 12, comprimento: 0.46, largura: 0.41, degrau: 1.8, vira: 0.8 },
    { ponta: 0.52, folhas: 8, comprimento: 0.42, largura: 0.38, degrau: 2.6, vira: 1.2 },
    { ponta: 0.31, folhas: 4, comprimento: 0.38, largura: 0.35, degrau: 3.3, vira: 1.9 },
  ],
  soltas: 6,
  tomDaSolta: 4,
  quedaDaSolta: 2.7,
  cheia: 0.35,
  daVirada: 0.85,
}

/**
 * A solta, para o outono e a geada: no miolo a folha cai para qualquer lado, e o claro fica no lado do gomo que olha para a
 * luz, não no alto dele. Com a folhagem de verão em cor quente, beira vermelha e miolo amarelo, cada gomo era uma dália.
 */
export const SOLTA: Folhagem = {
  rodas: [
    { ponta: 1, folhas: 15, comprimento: 0.51, largura: 0.41, degrau: 0.7, vira: 0.7 },
    { ponta: 0.77, folhas: 12, comprimento: 0.47, largura: 0.39, degrau: 1.6, vira: 1.2 },
    { ponta: 0.55, folhas: 8, comprimento: 0.44, largura: 0.38, degrau: 2.1, vira: 2 },
    { ponta: 0.34, folhas: 5, comprimento: 0.41, largura: 0.36, degrau: 2.5, vira: 3.4 },
  ],
  soltas: 6,
  tomDaSolta: 3.2,
  quedaDaSolta: 1.8,
  cheia: 0.3,
  daVirada: 1.45,
}

// ---------- os gomos ----------

export interface Gomo {
  readonly x: number
  readonly y: number
  readonly raio: number
  /** Quantos degraus de luz o lugar dele soma: positivo em cima à esquerda. */
  readonly luz: number
}

/** Quantos degraus de luz o lugar do gomo na copa vale. */
const DEGRAUS_DO_LUGAR = 1.35

/** Os gomos de uma copa de raio `raio`, do mais baixo para o mais alto: o do meio é o último. */
export function gomosDaCopa(giro: number, semente: number, raio: number): Gomo[] {
  const sorte = sorteioDaPeca(semente, 5400)
  const emVolta = 6 + (semente % 2)
  const gomos = Array.from({ length: emVolta }, (_, i): Gomo => {
    const a = giro + ((i + (sorte(i, 1) - 0.5) * 0.45) / emVolta) * VOLTA
    const doGomo = raio * (emVolta === 6 ? 0.41 + 0.07 * sorte(i, 2) : 0.36 + 0.09 * sorte(i, 2))
    const longe = raio * 0.985 - doGomo - raio * 0.07 * sorte(i, 3)
    const x = Math.cos(a) * longe
    const y = Math.sin(a) * longe
    return { x, y, raio: doGomo, luz: ((x * LUZ_X + y * LUZ_Y) / raio) * DEGRAUS_DO_LUGAR }
  })
  // O do lado da luz fica por cima do vizinho de baixo à direita; o do meio é o mais alto de todos.
  gomos.sort((p, q) => p.luz - q.luz)
  const desvio = sorte(20, 1) * VOLTA
  gomos.push({ x: (LUZ_X * 0.1 + Math.cos(desvio) * 0.05) * raio, y: (LUZ_Y * 0.1 + Math.sin(desvio) * 0.05) * raio, raio: raio * 0.43, luz: 0.45 })
  return gomos
}

// ---------- as folhas ----------

export interface FolhaDaCopa {
  readonly folha: Folha
  /** O degrau de luz dela: 0 é o fundo entre as folhas. */
  readonly tom: number
  /** Do lado do gomo que olha para a luz. */
  readonly noSol: boolean
  /** Uma diferente para cada folha da copa. */
  readonly semente: number
}

/** Quanto a roda de cima escorrega para a luz (fração do raio do gomo). */
const PUXA = 0.16
/** A largura da folha solta, em fração do comprimento. */
const LARGURA_DA_SOLTA = 0.84
/** O salto entre as sementes dos gomos, maior que o número de folhas de um, e onde começam as das folhas soltas. */
const SALTO_DO_GOMO = 60
const DAS_SOLTAS = 50

/** As folhas de um gomo, da roda de fora para a de dentro: em cada roda, primeiro as pares, depois as ímpares por cima. As soltas vêm no fim. */
export function folhasDoGomo(semente: number, folhagem: Folhagem, gomo: Gomo, numero: number): FolhaDaCopa[] {
  const { rodas, soltas, cheia, daVirada } = folhagem
  const daRoda = (r: number): ((i: number, k: number) => number) => sorteioDaPeca(semente, 5500 + numero * 41 + r * 7)
  const folhas: FolhaDaCopa[] = []
  const por = (x: number, y: number, rumo: number, comprimento: number, largura: number, curva: number, tom: number, noSol: boolean, n: number): void => {
    folhas.push({ folha: { x, y, rumo, comprimento, largura, curva, bojo: 0.15, cheia }, tom, noSol, semente: numero * SALTO_DO_GOMO + n })
  }
  rodas.forEach((roda, r) => {
    const sorte = daRoda(r)
    const puxa = PUXA * gomo.raio * (1 - roda.ponta)
    const cx = gomo.x + LUZ_X * puxa + (sorte(1, 11) - 0.5) * 0.12 * gomo.raio
    const cy = gomo.y + LUZ_Y * puxa + (sorte(2, 11) - 0.5) * 0.12 * gomo.raio
    const n = roda.folhas
    const defasagem = sorte(0, 1) * VOLTA
    for (const par of [0, 1]) {
      for (let i = par; i < n; i += 2) {
        const a = defasagem + ((i + (sorte(i, 2) - 0.5) * 0.6) / n) * VOLTA
        const comprimento = roda.comprimento * gomo.raio * (0.86 + 0.28 * sorte(i, 3))
        const ponta = roda.ponta * gomo.raio * (0.9 + 0.1 * sorte(i, 4)) - (par === 1 ? 0.03 * gomo.raio : 0)
        const pe = Math.max(0, ponta - comprimento)
        const virada = Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y
        const tom = roda.degrau + gomo.luz + daVirada * virada * roda.ponta + (sorte(i, 5) - 0.5) * 0.5
        const largura = roda.largura * gomo.raio * (0.86 + 0.28 * sorte(i, 8))
        por(cx + Math.cos(a) * pe, cy + Math.sin(a) * pe, a + (sorte(i, 7) - 0.5) * roda.vira, comprimento, largura, (sorte(i, 9) - 0.5) * 0.4, tom, virada + gomo.luz > 0, r * 15 + i)
      }
    }
  })
  const sorte = daRoda(rodas.length)
  for (let i = 0; i < soltas; i += 1) {
    const a = ((i + sorte(i, 2)) / soltas) * VOLTA
    const longe = 0.22 + 0.4 * sorte(i, 3)
    const virada = Math.cos(a) * LUZ_X + Math.sin(a) * LUZ_Y
    const comprimento = gomo.raio * (0.36 + 0.1 * sorte(i, 4))
    const tom = folhagem.tomDaSolta - folhagem.quedaDaSolta * longe + gomo.luz + daVirada * virada * longe + (sorte(i, 5) - 0.5) * 0.5
    por(gomo.x + Math.cos(a) * longe * gomo.raio * 0.5, gomo.y + Math.sin(a) * longe * gomo.raio * 0.5, a + (sorte(i, 7) - 0.5) * 2, comprimento, comprimento * LARGURA_DA_SOLTA, (sorte(i, 9) - 0.5) * 0.5, tom, virada + gomo.luz > 0, DAS_SOLTAS + i)
  }
  return folhas
}

/** O meio da folha. */
export function meioDaFolha(f: Folha): Ponto {
  return [f.x + Math.cos(f.rumo) * f.comprimento * 0.5, f.y + Math.sin(f.rumo) * f.comprimento * 0.5]
}

// ---------- a pintura ----------

/** O miolo escuro da copa: fecha o vão onde três gomos se encontram. */
export function porMiolo(c: ContextoDoCarimbo, cena: Cena, raio: number, fundo: Rgb): void {
  cena.partes.push(c.peca(elipse(0, 0, raio, raio), { classe: 'folha', rgb: fundo }, { bisel: 0, contorno: 0, tom: 0.92 }))
}

/** A sombra larga de um gomo no de baixo. */
const DO_GOMO: Projecao = { dist: 11, forca: 0.42, suave: 7 }

/** A massa de folhas do gomo: fecha os vãos dele e faz a sombra larga nos gomos de baixo. */
export function porMassa(c: ContextoDoCarimbo, cena: Cena, gomo: Gomo, numero: number, fundo: Rgb, projeta: Projecao = DO_GOMO): void {
  cena.partes.push(c.peca(elipse(gomo.x, gomo.y, gomo.raio * 0.72, gomo.raio * 0.72), { classe: 'folha', rgb: fundo }, { bisel: 0, contorno: 0, semente: numero + 1, projeta }))
}

/** Como toda folha da copa é pintada: a dobra e a sombrinha dela nas de baixo. */
export const DA_FOLHA = { bisel: 1.4, contorno: 0.13, dobra: 0.075, nervura: 0.05, projeta: { dist: 2.4, forca: 0.24, suave: 1.6 } } as const

/** Pinta as folhas na ordem da lista. `mais` muda a pintura de uma folha (a poeira de neve); sem ele, todas saem iguais. */
export function porFolhasDaCopa(c: ContextoDoCarimbo, cena: Cena, folhas: readonly FolhaDaCopa[], cor: (f: FolhaDaCopa) => Rgb, mais?: (f: FolhaDaCopa) => OpcoesDaPeca): void {
  for (const f of folhas) porFolha(c, cena, f.folha, cor(f), { ...DA_FOLHA, semente: f.semente, ...mais?.(f) })
}
