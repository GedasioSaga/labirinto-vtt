/**
 * CAIXOTE ABERTO (22/12/2026, item 16 do goal, família "Caixas e caixotes"): o caixote de ripas sem tampa, visto de
 * cima, com o fundo à mostra. É o da feira, do cais e da cozinha, e casa com a caixa do programa que guarda itens.
 *
 * O que diz "aberto" a 25% de zoom é o contraste: a moldura clara de ripas em volta do fundo escuro. Nas versões com
 * mercadoria, uma cor só enche o quadro (o ponto de cor da feira) e uma coisa passa da borda, para não ler tampa pintada.
 *
 * Aqui ficam o caixote VAZIO (o desenho de partida) e as duas metades que as versões reusam: o fundo, que entra antes
 * da mercadoria, e a beira de ripas, que entra depois e faz sombra nela. As seis cheias estão em
 * `versoes/caixoteAbertoVersoes.ts`. Material: `madeira`; o que vai dentro é fixo.
 */
import { caixa, type Caixa } from './formas'
import type { Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { corpoDoCaixote, dentroDoCaixote, ESCURO_DO_CAIXOTE, madeiraCrua, moldura, tufoDePalha, type Caixote, type Por } from './apoioDosCaixotes'

/** A altura do caixote, em casas. */
const ALTURA = 0.35
/** O caixote em fração da pegada: em volta sobra o lugar da folha e do pano que passam da borda. */
const NA_PEGADA = 0.9
/** A largura da ripa da beira e o quanto o fundo fica para dentro da boca, em frações do meio lado. */
const RIPA = 0.21
const FUNDURA = 0.2
/** O pilarete de canto, por dentro das ripas (px do protótipo). */
const PILARETE = 3.4

/** O caixote sem a mercadoria: quem põe peça nele e a boca, de ripa a ripa. */
export interface Aberto {
  readonly q: Caixote
  readonly por: Por
  readonly boca: Caixa
}

/** O corpo, o lado de dentro e os pilaretes dos cantos. */
export function fundoDoCaixoteAberto(c: ContextoDoMovel, cena: Cena): Aberto {
  cena.corDoPiso = ESCURO_DO_CAIXOTE
  const q: Caixote = { x: 0, y: 0, ang: 0, a: c.hw * NA_PEGADA, b: c.hh * NA_PEGADA, topo: c.g * ALTURA, degrau: 0, mad: madeiraCrua(c.m.madeira), tom: 1, sem: 500 }
  const por = corpoDoCaixote(c, cena, q)
  const ripa = Math.min(q.a, q.b) * RIPA
  const [ia, ib] = [q.a - ripa, q.b - ripa]
  dentroDoCaixote(por, ia + 0.4, ib + 0.4, Math.min(q.a, q.b) * FUNDURA, q.mad, 1, q.sem + 10, 0)
  for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
    const [x, y] = [sx * (ia - PILARETE / 2 + 0.4), sy * (ib - PILARETE / 2 + 0.4)]
    por(caixa(x - PILARETE / 2, y - PILARETE / 2, x + PILARETE / 2, y + PILARETE / 2, 0.5), q.mad, { tabua: 0, bisel: 0.8, contorno: 0.16, tom: 0.84, semente: q.sem + 40 + sx * 2 + sy, projeta: { dist: 2, forca: 0.36, suave: 1 } })
  }
  return { q, por, boca: [-ia, -ib, ia, ib] }
}

/** As quatro ripas claras da beira, por cima da mercadoria do fundo. */
export function beiraDoCaixoteAberto({ q, por }: Aberto): void {
  moldura(por, q.a, q.b, Math.min(q.a, q.b) * RIPA, q.mad, 1.1, q.sem + 60)
}

export const montarCaixoteAberto: MontarMovel = (c, cena) => {
  const aberto = fundoDoCaixoteAberto(c, cena)
  const [, , ia, ib] = aberto.boca
  tufoDePalha(aberto.por, ia * 0.3, ib * 0.36, ia * 0.46, ib * 0.36, 11, 580, 0.94)
  beiraDoCaixoteAberto(aberto)
}
