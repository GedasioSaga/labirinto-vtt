/**
 * CAIXA REFORÇADA (22/12/2026, item 16 do goal, família "Caixas e caixotes"): a caixa de carga com cantoneiras de
 * ferro, vista de cima. É a caixa de armazém, cais, masmorra e acampamento, a que mais se repete num mapa.
 *
 * O que a separa da caixa de madeira (moldura de tábua e X) é a SILHUETA: a cinta de ferro entra um pouco no meio de
 * cada lado e estica nos cantos, em bico. A 25% de zoom sobram a estrela cinza-azulada de quatro pontas e o quadrado
 * de madeira no meio; por isso não há X, nem trava, nem desenho na tampa: a caixa se repete e o detalhe viraria ruído.
 *
 * Aqui ficam a caixa FECHADA (o desenho de partida) e as partes que as outras versões reusam; a aberta, a com carga e
 * a pilha de três estão em `versoes/caixaReforcadaVersoes.ts`. Materiais: `madeira` e `ferragens`.
 */
import type { Rgb } from '../../ruido'
import { caixa, dentroDe, menos, poligono, type Forma, type Ponto } from './formas'
import type { Cena } from './motor'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { corpoDoCaixote, ferroAzulado, madeiraCrua, rebite, tabuas, type Caixote, type Por } from './apoioDosCaixotes'

/** A altura da caixa, em casas (a da caixa de madeira). */
const ALTURA_DA_REFORCADA = 0.5
/** Em frações da meia largura: o quanto o meio do lado entra, a largura da cinta ali e o braço da cantoneira. */
const FLECHA = 0.12
const CINTA = 0.125
const CANTONEIRA = 0.5
/** O bico é aparado (px do protótipo): a ponta viva some a 64 px por casa e pisca quando o mapa anda. */
const PONTA_APARADA = 1.2
/** Rebite menor que isto (raio, px do protótipo) vira sujeira: na caixa pequena fica só o do bico. */
const REBITE_QUE_SE_VE = 1
/** O escuro mais fundo da caixa: neutro, para a cantoneira na sombra continuar de ferro, e não virar madeira. */
export const ESCURO_DO_FERRO: Rgb = [0x46, 0x44, 0x46]

/** O quadrado de lados curvos para dentro: cada lado é um arco de círculo com o centro do lado de fora. */
function estrela(a: number, b: number, flecha: number): Forma {
  const raio = (corda: number): number => (corda * corda + flecha * flecha) / (2 * flecha)
  const [ry, rx] = [raio(a), raio(b)]
  const [cy, cx] = [b - flecha + ry, a - flecha + rx]
  const ponta = Math.hypot(a, b) - PONTA_APARADA
  return {
    b: [-a, -b, a, b],
    // A raiz direta, e não `Math.hypot`: a sombra arrastada pede esta conta vinte vezes por pixel.
    d(x, y) {
      const ax = Math.abs(x)
      const ay = Math.abs(y)
      const dy = cy - ay
      const dx = cx - ax
      return Math.max(ry - Math.sqrt(x * x + dy * dy), rx - Math.sqrt(dx * dx + y * y), Math.sqrt(x * x + y * y) - ponta)
    },
  }
}

/** As medidas da cinta de uma caixa. */
export interface Cinta {
  readonly fora: Forma
  /** Os meios lados da boca, dentro da cinta. */
  readonly ia: number
  readonly ib: number
}

/** `flecha`: o quanto o meio do lado entra; a caixa que fica embaixo de outra quase não tem bico. */
export function cintaDe({ a, b }: Pick<Caixote, 'a' | 'b'>, flecha = FLECHA): Cinta {
  const m = Math.min(a, b)
  const borda = m * (flecha + CINTA)
  return { fora: estrela(a, b, m * flecha), ia: a - borda, ib: b - borda }
}

/** A cinta de ferro, as quatro cantoneiras e os rebites. `tampada`: a chapa do canto atravessa a boca, por cima da tampa. */
export function ferragensDaCaixa(c: ContextoDoMovel, por: Por, q: Caixote, { fora, ia, ib }: Cinta, tampada: boolean): void {
  const ferro = ferroAzulado(c.m.ferragens)
  const { a, b, tom, sem } = q
  const banda = menos(fora, caixa(-ia, -ib, ia, ib, 0.8))
  por(banda, ferro, { bisel: 1.1, contorno: 0.1, metal: 0.12, tom, semente: sem + 40, projeta: { dist: 1.5, forca: 0.4, suave: 0.9 } })
  const braco = Math.min(a, b) * CANTONEIRA
  const beira = a - ia + 0.5
  const r = Math.min(a, b) * 0.042
  const cantos: readonly (readonly [number, number])[] = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
  cantos.forEach(([sx, sy], k) => {
    const canto = (dx: number, dy: number): Ponto => [sx * (a - dx), sy * (b - dy)]
    const placa = poligono([canto(-1, -1), canto(braco, -1), canto(braco, beira), canto(beira, braco), canto(-1, braco)])
    por(dentroDe(placa, tampada ? fora : banda), ferro, { bisel: 1, contorno: 0.12, metal: 0.16, tom: tom * 1.18, semente: sem + 41 + k, projeta: { dist: 1.2, forca: 0.36, suave: 0.8 } })
    rebite(por, ...canto(beira * 0.74, beira * 0.74), r * 1.2, ferro)
    if (r < REBITE_QUE_SE_VE) return
    rebite(por, ...canto(braco - r * 2.1, beira * 0.7), r, ferro)
    rebite(por, ...canto(beira * 0.7, braco - r * 2.1), r, ferro)
  })
}

/** A largura de uma tábua da tampa (px do protótipo): a caixa esticada ganha tábua, e não tábua larga. */
const TABUA = 7.5
const TABUAS_NO_MINIMO = 4

/** Uma caixa fechada, no lugar dela: o corpo, as tábuas da tampa e o ferro (`flecha`: ver `cintaDe`). */
export function caixaFechada(c: ContextoDoMovel, cena: Cena, q: Caixote, flecha = FLECHA): void {
  const cinta = cintaDe(q, flecha)
  const por = corpoDoCaixote(c, cena, q, cinta.fora)
  tabuas(por, [-cinta.ia - 0.6, -cinta.ib - 0.6, cinta.ia + 0.6, cinta.ib + 0.6], Math.max(TABUAS_NO_MINIMO, Math.round((2 * cinta.ia) / TABUA)), q.mad, q.tom, q.sem + 10)
  ferragensDaCaixa(c, por, q, cinta, true)
}

/** A caixa do tamanho da pegada, no chão. */
export function caixaInteira(c: ContextoDoMovel): Caixote {
  return { x: 0, y: 0, ang: 0, a: c.hw - 0.4, b: c.hh - 0.4, topo: c.g * ALTURA_DA_REFORCADA, degrau: 0, mad: madeiraCrua(c.m.madeira), tom: 1, sem: 700 }
}

export const montarCaixaReforcada: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FERRO
  caixaFechada(c, cena, caixaInteira(c))
}
