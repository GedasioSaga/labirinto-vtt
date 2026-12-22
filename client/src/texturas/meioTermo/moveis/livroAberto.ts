/**
 * LIVRO ABERTO visto de cima (22/12/2026, item 16 do goal, família "Livros e papéis de mesa"): o livro que alguém
 * deixou aberto na mesa. As duas PÁGINAS creme sobem da dobra e descem para a beira, com a sombra funda no meio; em
 * cada uma, as linhas de texto, com a letra capitular na esquerda e a erva do herbário na direita. A CAPA aparece como
 * um fio escuro em volta, as folhas de baixo saem em degraus nas duas beiras e a FITA marcadora escorre da dobra para
 * fora.
 *
 * Quem lê o livro de longe é a forma de asa (dois retângulos claros com o vale escuro no meio), por isso a luz das
 * páginas sai da curva delas: a da direita clareia junto da dobra, a da esquerda escurece.
 *
 * A 25% de zoom (uns 8 px) sobram as duas manchas creme com o risco escuro no meio; o texto, a erva e a fita somem.
 *
 * Material: `capa` (a encadernação). Medidas na pegada de partida (0,5 x 0,4 casa); maior ou menor, o livro cresce por
 * igual. O giro só serve para a luz das páginas. As outras versões estão em `versoes/livroAbertoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { caixa, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import {
  claridade, ESCURO_DO_PAPEL, escrita, liso, LUZ_MAXIMA_DO_PAPEL, luzNaCoisa, noTamanho, risco, tingir, tira, traco, VERMELHO_DA_FITA, type Risco,
} from './apoioDosLivrosEPapeis'
import { capaDoMaterial } from './pilhaDeLivros'

/** A pegada de partida (px do protótipo): 0,5 x 0,4 casa. */
export const PEGADA_DO_LIVRO: Ponto = [28, 22.4]

const PAGINA: Rgb = [0xea, 0xe1, 0xc8]
const PAGINA_FUNDA: Rgb = [0xd4, 0xc7, 0xa5]
const SEPIA: Rgb = [0x64, 0x54, 0x42]

/** Os meios lados da capa e de cada página, a partir da dobra (px). */
const CAPA = { x: 13.2, y: 9.45 } as const
const FOLHA_DO_LIVRO = { x: 11.9, y: 8.6 } as const
/** A subida da página junto da dobra: quanto ela inclina e em quantos px a curva morre; depois ela desce de leve. */
const SUBIDA = 1.15
const FIM_DA_SUBIDA = 1.9
const DESCIDA = 0.026
/** A sombra da dobra. */
const FORCA_DO_VALE = 0.46
const LARGURA_DO_VALE = 1.05

/** O contorno das duas páginas: a beira de cima e a de baixo afundam junto da dobra (a asa). */
function asa(x: number, y: number): Forma {
  const afunda: readonly (readonly [number, number])[] = [[0, 1], [0.8, 0.5], [2, 0.12], [4, 0]]
  const lado = (sx: number, sy: number): Ponto[] => afunda.map(([ao, quanto]) => [sx * ao, sy * (y - quanto)] as const)
  const quina = (sx: number, sy: number): Ponto[] => [[sx * (x - 0.7), sy * y], [sx * (x - 0.15), sy * (y - 0.25)], [sx * x, sy * (y - 0.8)]]
  return poligono([
    ...lado(1, -1), ...quina(1, -1), ...quina(1, 1).reverse(), ...lado(1, 1).reverse(),
    ...lado(-1, 1).slice(1), ...quina(-1, 1), ...quina(-1, -1).reverse(), ...lado(-1, -1).reverse().slice(0, -1),
  ])
}

export interface Aberto {
  readonly capa: Rgb
  readonly pagina?: Rgb
  readonly paginaFunda?: Rgb
  readonly fita?: Rgb
  readonly riscos: readonly Risco[]
  readonly sem: number
}

/** O livro aberto no meio da pegada: a capa, o maço de folhas nas duas beiras, as páginas desenhadas e a fita. */
export function livroAbertoNaMesa(c: ContextoDoMovel, cena: Cena, q: Aberto): void {
  const P = c.peca
  const L = cena.partes
  const { sem } = q
  const pagina = q.pagina ?? PAGINA
  const funda = q.paginaFunda ?? PAGINA_FUNDA
  const luz = luzNaCoisa(c.giro, 0)
  const capa = caixa(-CAPA.x, -CAPA.y, CAPA.x, CAPA.y, 1.1)
  cena.sombras.push(contato(capa, 0.32), { forma: capa, z: 2.8, forca: 0.28 })
  L.push(P(capa, liso(q.capa), { tabua: 0, bisel: 0.5, contorno: 0.24, tom: 0.86, semente: sem }))
  // O maço: as folhas de baixo saem um pouco mais a cada camada, mais de um lado que do outro (o livro aberto no começo).
  const { x: fx, y: fy } = FOLHA_DO_LIVRO
  L.push(P(caixa(-fx - 0.55, -fy + 0.1, fx + 0.75, fy - 0.1, 0.5), liso(funda), {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    semente: sem + 1,
    projeta: { dist: 0.7, forca: 0.3, suave: 0.5 },
    textura: (_u, _v, x, _y, _p, s, escala) => {
      s[3] += 0.08 * Math.sin(Math.abs(x) * 9) * (escala < 1.5 ? 0.4 : 1)
    },
  }))
  L.push(P(asa(fx, fy), liso(pagina), {
    tabua: 0,
    bisel: 0,
    contorno: 0.14,
    semente: sem + 2,
    projeta: { dist: 0.55, forca: 0.28, suave: 0.4 },
    textura: (_u, _v, x, y, _p, s, escala) => {
      s[3] += ruido(x * 0.16 + sem, y * 0.16) * 0.07 + ruido(x * 0.8, y * 0.8 + sem) * 0.03
      const longe = Math.abs(x)
      const sobe = SUBIDA * Math.exp(-longe / FIM_DA_SUBIDA) - DESCIDA * longe
      s[3] = Math.min(LUZ_MAXIMA_DO_PAPEL, s[3] + claridade(luz, x < 0 ? -sobe : sobe, 0))
      const borda = Math.min(fx - longe, fy - Math.abs(y))
      if (borda < 1.8) tingir(s, funda, 0.55 * (1 - (borda < 0 ? 0 : borda) / 1.8))
      for (const r of q.riscos) r(x, y, s, escala)
      // O vale esquenta antes de escurecer: só escurecer o creme dava cinza.
      tingir(s, funda, 0.8 * Math.exp(-longe / 2.2))
      const noVale = longe / LARGURA_DO_VALE
      s[3] -= FORCA_DO_VALE * Math.exp(-noVale * noVale) + 0.14 * Math.exp(-longe / 2.6)
    },
  }))
  if (q.fita !== undefined) {
    const forma = tira([[0.3, -fy + 1.4], [0.7, -3], [1.6, 2], [2.2, 6], [1.8, 9], [2.9, 10.6]], 0.62)
    L.push(P(forma, liso(q.fita), { tabua: 0, bisel: 0.5, contorno: 0.2, semente: sem + 3, projeta: { dist: 0.7, forca: 0.32, suave: 0.5 } }))
  }
}

/** Uma página de texto: `linhas` linhas a partir de `y0`; `lado` -1 é a da esquerda. */
export function paginaDeTexto(lado: -1 | 1, y0: number, linhas: number, sem: number, ultima = 0.6): Risco {
  const [x0, x1] = lado < 0 ? [-FOLHA_DO_LIVRO.x + 1.7, -2.3] : [2.5, FOLHA_DO_LIVRO.x - 1.7]
  return escrita({ x0, y0, x1, linhas, passo: 2, sem, ultima, m: 0.42, cor: SEPIA, forca: 0.72 })
}

/** A letra capitular: o quadradinho vermelho no começo do texto. */
export function capitular(x: number, y: number, cor: Rgb = VERMELHO_DA_FITA): Risco {
  return (px, py, s, escala) => {
    const d = Math.max(Math.abs(px - x), Math.abs(py - y))
    tingir(s, cor, 0.85 * traco(d, 1.45, escala))
    tingir(s, PAGINA, 0.75 * traco(Math.hypot(px - x, py - y) - 0.75, 0.24, escala))
  }
}

const VERDE_DA_ERVA: Rgb = [0x74, 0x80, 0x50]

/** O desenho pequeno da página: a erva do herbário, com o talo, as folhas aos pares, a flor e a raiz. */
function erva(cx: number, cy: number): readonly Risco[] {
  const em = (pontos: readonly Ponto[]): Ponto[] => pontos.map(([x, y]) => [cx + x, cy + y] as const)
  const folhas: readonly (readonly [number, number, number])[] = [[-1.5, 0.9, -0.62], [1.5, 0.5, 0.62], [-1.35, -0.9, -0.7], [1.3, -1.3, 0.7]]
  return [
    risco(em([[0.2, 3.1], [-0.1, 1.4], [0.15, -0.4], [0, -2.4]]), 0.34, SEPIA, 0.85),
    risco(em([[-1.2, 3.5], [0.2, 2.6], [1.3, 3.6]]), 0.28, SEPIA, 0.7),
    (px, py, s, escala) => {
      const [x, y] = [px - cx, py - cy]
      if (Math.abs(x) > 4 || Math.abs(y) > 4.5) return
      for (const [fx, fy, giro] of folhas) {
        const [co, si] = [Math.cos(giro), Math.sin(giro)]
        const [ao, de] = [(x - fx) * co + (y - fy) * si, -(x - fx) * si + (y - fy) * co]
        const oval = (Math.hypot(ao / 1.55, de / 0.78) - 1) * 0.78
        tingir(s, VERDE_DA_ERVA, 0.88 * traco(oval + 0.5, 0.5 + Math.max(0, -oval), escala))
      }
      tingir(s, VERMELHO_DA_FITA, 0.85 * traco(Math.hypot(x, y + 3), 1.1, escala))
      tingir(s, [0xd8, 0xb0, 0x68], 0.9 * traco(Math.hypot(x, y + 3), 0.42, escala))
    },
  ]
}

/** As duas páginas do desenho base: o texto com a capitular e, na direita, a erva com as notas dela. */
export function paginasDeTexto(sem: number): readonly Risco[] {
  return [
    paginaDeTexto(-1, -6.4, 7, sem, 0.7),
    capitular(-8.9, -5.5),
    ...erva(6.9, -3.2),
    paginaDeTexto(1, 2.4, 3, sem + 3, 0.5),
  ]
}

export const montarLivroAberto: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DO_LIVRO, (cena) => {
    cena.corDoPiso = ESCURO_DO_PAPEL
    livroAbertoNaMesa(c, cena, { capa: capaDoMaterial(c.m.capa), fita: VERMELHO_DA_FITA, riscos: paginasDeTexto(9501), sem: 9501 })
  })
}
