/**
 * CALDEIRÃO SOLTO NO CHÃO, SEM FOGO (22/12/2026, família "Balcão e fogo da taverna" do item 16 do goal): a panela bojuda
 * de ferro, de beiço grosso, duas alças e três pés curtos, cheia de caldo e sem nada embaixo. É a cabana da bruxa, o
 * laboratório, a despensa, o acampamento desmontado. O `caldeirao` de sempre vem em cima da fogueira, com lenha e pedras.
 *
 * A 25% de zoom sobra um aro escuro em volta de uma boca acesa, com um tracinho saindo de cada lado: "caldeirão, e tem
 * coisa dentro". Quem diz isso é o degrau: o beiço faz sombra no caldo e no bojo, e a boca é a parte mais clara.
 *
 * O CALDO roda numa espiral de três voltas (o verde), abre em anéis (o azul) ou fica parado com os pedaços boiando (a
 * sopa): são três jeitos de se mexer, e não três cores do mesmo desenho. A espuma junta de um lado só e as bolhas em
 * dois ou três cachos: em volta toda, a intervalos iguais, elas liam como colar.
 *
 * As outras versões (azul, de sopa, transbordando, vazio, tombado) estão em `versoes/caldeiraoSemFogoVersoes.ts` e usam
 * as peças daqui. Um lugar de material, `metal` (de partida, ferro). O caldo é de cor fixa e acende de leve.
 */
import type { Rgb } from '../../ruido'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { elipse, type Ponto } from './formas'
import type { Cena, Textura } from './motor'
import { noTamanho, tingir } from './apoioDosLivrosEPapeis'
import type { Gota } from './apoioDoFogoEVela'
import {
  alcaDeLado, arameCaido, beicoDaPanela, bojoDaPanela, bolhas, CALDO_VERDE, caldoNaBoca, ESCURO_DA_PANELA, espuma, gotasNaBeira, luzDoCaldo, noRaio, pesDaPanela,
  type Boca, type Caldo, type Mexido, type Panela,
} from './apoioDoBalcaoEFogo'

/** A medida de partida (px do protótipo): 0,9 x 0,9 casa. */
export const PEGADA_DO_CALDEIRAO: Ponto = [50.4, 50.4]
/** Quatro décimos de casa de altura (px). */
const ALTURA = 22.4
/** Os raios de partida (px): o bojo, o beiço por fora e a boca. */
const [BOJO, BEICO, BOCA] = [19.8, 16.6, 13.3]
const TERCO = (Math.PI * 2) / 3

export interface Caldeirao {
  readonly meio?: Ponto
  /** O tamanho, em fração do de partida. */
  readonly k?: number
  /** O rumo da primeira alça (a outra fica do outro lado) e o do primeiro pé (rad). */
  readonly alcas: number
  readonly pes: number
  /** O arame de carregar, caído para este rumo (rad), no lugar das alças em U. */
  readonly arame?: number
  readonly sem: number
}

/** As medidas da panela de ferro de um caldeirão. */
function panelaDo(c: ContextoDoMovel, { meio = [0, 0], k = 1, sem }: Caldeirao): Panela {
  return { meio, bojo: BOJO * k, beico: BEICO * k, boca: BOCA * k, alta: ALTURA * k, metal: c.m.metal, sem }
}

/** O caldeirão em pé: os pés, o bojo e as alças; `encher` pinta o que vai dentro, e o beiço fecha por cima. */
export function caldeiraoEmPe(c: ContextoDoMovel, cena: Cena, q: Caldeirao, encher: (boca: Boca, panela: Panela) => void): Panela {
  const panela = panelaDo(c, q)
  const k = q.k ?? 1
  pesDaPanela(c, cena, panela, [q.pes, q.pes + TERCO, q.pes - TERCO], 3 * k, 2.9 * k)
  bojoDaPanela(c, cena, panela, { dist: 5.4 * k, forca: 0.34, suave: 2.2 })
  encher({ meio: panela.meio, r: panela.boca }, panela)
  beicoDaPanela(c, cena, panela, 3.1 * k)
  if (q.arame !== undefined) arameCaido(c, cena, panela, q.arame, panela.bojo + 3.6 * k, 0.95 * k, q.sem + 5)
  else for (const [i, ang] of [q.alcas, q.alcas + Math.PI].entries()) alcaDeLado(c, cena, panela, { ang, perto: panela.beico - 1.2 * k, longe: panela.bojo + 3.5 * k, abre: 5 * k, r: 1.35 * k }, q.sem + 5 + i)
  return panela
}

/** Uma bolha do caldo: o rumo (graus), a que fração do raio da boca ela fica e o tamanho dela (px). */
export type BolhaNaBoca = readonly [number, number, number]

/** As bolhas em volta do meio da boca. */
function bolhasNaBoca({ meio, r }: Boca, lista: readonly BolhaNaBoca[], k = 1): Gota[] {
  return lista.map(([graus, longe, raio]) => [...noRaio(meio, (graus * Math.PI) / 180, r * longe), raio * k])
}

export interface Cheio {
  readonly caldo: Caldo
  readonly mexido: Mexido
  /** De que rumo a que rumo a espuma junta (rad), quantas gotas e o tamanho da maior (px). */
  readonly espuma: readonly [number, number, number, number]
  readonly bolhas: readonly BolhaNaBoca[]
  readonly sem: number
}

/** O caldo que ferve: as voltas, a espuma de um lado, as bolhas e a luz dele no beiço. */
export function encherDeCaldo(c: ContextoDoMovel, cena: Cena, boca: Boca, q: Cheio, k = 1): void {
  caldoNaBoca(c, cena, boca, q.caldo, q.mexido, q.sem)
  const [de, ate, n, gorda] = q.espuma
  espuma(c, cena, q.caldo.espuma, gotasNaBeira(boca, de, ate, n, gorda * k, q.sem + 1), q.sem + 1, elipse(boca.meio[0], boca.meio[1], boca.r + 0.4, boca.r + 0.4), q.caldo.aceso)
  bolhas(c, cena, q.caldo, bolhasNaBoca(boca, q.bolhas, k), q.sem + 3)
}

/**
 * A luz fraca do caldo no chão em volta: só um tom, para não ler como poça. É uma peça do METAL da panela com a cor do
 * caldo pintada por cima: na vista 3/4 a parede da frente veste o material da maior peça, e com o da luz a panela de ferro
 * ficava verde.
 */
export function luzNoPiso(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, r: number, cor: Rgb, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    const t = Math.min(1, ((px - x) * (px - x) + (py - y) * (py - y)) / (r * r))
    tingir(s, cor, 1)
    s[4] = 1
    s[5] = 0.2 * (1 - t) * (1 - t)
  }
  cena.partes.push(c.peca(elipse(x, y, r, r), c.m.metal, { tabua: 0, bisel: 0, contorno: 0, metal: 0, textura, semente: sem }))
}

/** Dois cachos e duas soltas: oito bolhas, todas perto da parede do outro lado da espuma. */
const BOLHAS_DO_VERDE: readonly BolhaNaBoca[] = [[14, 0.76, 1.9], [27, 0.84, 1.2], [4, 0.9, 0.9], [96, 0.8, 1.6], [84, 0.88, 1], [152, 0.84, 1.3], [48, 0.56, 1.1], [-42, 0.82, 1.4]]

export const montarCaldeiraoSemFogo: MontarMovel = (c, cena) => noTamanho(c, cena, PEGADA_DO_CALDEIRAO, (alvo) => {
  alvo.corDoPiso = ESCURO_DA_PANELA
  luzNoPiso(c, alvo, [0, 0], 25, CALDO_VERDE.clara, 9801)
  const panela = caldeiraoEmPe(c, alvo, { alcas: -0.34, pes: 1.72, sem: 9810 }, (boca) => {
    encherDeCaldo(c, alvo, boca, { caldo: CALDO_VERDE, mexido: { jeito: 'espiral', voltas: 3, fase: 0.1 }, espuma: [3.5, 5.1, 11, 3.2], bolhas: BOLHAS_DO_VERDE, sem: 9830 })
  })
  luzDoCaldo(c, alvo, { meio: panela.meio, r: panela.boca }, CALDO_VERDE, 5, 0.34, 9850)
})
