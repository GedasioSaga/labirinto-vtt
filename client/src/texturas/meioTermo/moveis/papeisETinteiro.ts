/**
 * PAPÉIS E TINTEIRO vistos de cima (22/12/2026, item 16 do goal, família "Livros e papéis de mesa"): o canto de mesa de
 * quem escreve. Três FOLHAS creme abertas em leque, uma por cima da outra, com as linhas da escrita; o TINTEIRO redondo
 * de vidro azul-escuro com a tinta no gargalo; e a PENA de ganso atravessada, com o bico no fim da última linha e a
 * pluma saindo do papel para a mesa, onde a silhueta dela aparece inteira.
 *
 * A folha é clara e quase chapada; quem a levanta da mesa é a sombra curta que cada uma faz na de baixo e o canto que
 * enrola. A pluma tem a ponta cinza porque pena clara em papel claro some.
 *
 * A 25% de zoom (uns 10 px) sobram a mancha creme torta e o ponto escuro do tinteiro do lado; a escrita e a pena somem.
 *
 * Medidas na pegada de partida (0,6 x 0,4 casa); maior ou menor, o conjunto cresce por igual (`noTamanho`). O giro só
 * serve para a luz do papel ficar do lado certo na tela. Sem material escolhido: papel, tinta e vidro são fixos.
 * As outras versões estão em `versoes/papeisETinteiroVersoes.ts`.
 */
import { misturar, type Rgb } from '../../ruido'
import type { Ponto } from './formas'
import type { Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import {
  ESCURO_DA_TINTA, escrita, folhaSolta, noTamanho, PAPEL, PAPEL_FUNDO, pena, pingo, tinteiro, type FolhaSolta, type Risco,
} from './apoioDosLivrosEPapeis'

/** A pegada de partida (px do protótipo): 0,6 x 0,4 casa. */
export const PEGADA_DOS_PAPEIS: Ponto = [33.6, 22.4]

/** A folha de baixo, na sombra das outras, e a do meio. */
export const PAPEL_DE_BAIXO: Rgb = misturar(PAPEL, PAPEL_FUNDO, 0.75)
export const PAPEL_DO_MEIO: Rgb = misturar(PAPEL, PAPEL_FUNDO, 0.35)

/** A distância entre as linhas da escrita: menos que isto e, a 1x, a folha vira um cinza só. */
const PASSO_DA_ESCRITA = 2.15

/** As linhas que cabem numa folha de meios lados (a, b), com a margem de quem escreve carta. */
function linhasDaCarta(a: number, b: number, linhas: number, sem: number, ultima = 0.5): Risco {
  return escrita({ x0: -a + 1.7, y0: -b + 2.3, x1: a - 1.5, linhas, passo: PASSO_DA_ESCRITA, sem, aMao: true, ultima })
}

/** Uma folha escrita: `linhas` linhas, a última pela metade. */
export function folhaEscrita(c: ContextoDoMovel, cena: Cena, q: Omit<FolhaSolta, 'riscos'>, linhas: number, ultima?: number, mais: readonly Risco[] = []): void {
  folhaSolta(c, cena, { ...q, riscos: [linhasDaCarta(q.a, q.b, linhas, q.sem, ultima), ...mais] })
}

export const montarPapeisETinteiro: MontarMovel = (c, movel) => {
  noTamanho(c, movel, PEGADA_DOS_PAPEIS, (cena) => {
    cena.corDoPiso = ESCURO_DA_TINTA
    folhaEscrita(c, cena, { x: -8.1, y: 0.3, ang: -0.25, a: 6.2, b: 8.4, cor: PAPEL_DE_BAIXO, sem: 9101, cantos: [[-1, 1, 0.9]] }, 7)
    folhaEscrita(c, cena, { x: 1.4, y: 0.2, ang: 0.24, a: 6.3, b: 8.4, cor: PAPEL_DO_MEIO, sem: 9102, cantos: [[1, 1, 1]] }, 7)
    folhaEscrita(c, cena, { x: -3.8, y: 0.3, ang: -0.05, a: 6.4, b: 8.7, sem: 9103, cantos: [[-1, -1, 0.8]] }, 6, 0.45, [pingo(3.6, 6.4, 0.55), pingo(4.7, 5.5, 0.3)])
    tinteiro(c, cena, 12.7, -6.6, 3.3, 9104)
    pena(c, cena, { x: 0, y: 0, ang: 0 }, { bico: [-4.6, 5.8], ponta: [16.4, 1.4], enverga: 1.9, larga: 5.8, sem: 9105 })
  })
}
