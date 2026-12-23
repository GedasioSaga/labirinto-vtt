/**
 * A PEDRA DOS PISOS DE PEDRA (23/12/2026): o que a espinha de peixe e o lajedo de rocha dividem. Os dois são um chão que se
 * encaixa sozinho: cada ponto é de uma pedra só, e a conta dele diz a que distância da beira ela está e para onde a beira
 * olha. Por isso não há peça pintada por cima de peça, e o ladrilho inteiro sai numa passada.
 *
 * O ladrilho em blocos (pintar só o pedaço pedido, guardar, ler entre os texels) é o dos Pisos gastos.
 */
import { hash, passoSuave, type Rgb } from '../ruido'
import { LADO_DA_TABELA, limitar, LUZ_X, LUZ_Y, puxar, tabelaDeRuido } from './_pisosGastos'

export type Sorte = () => number
export const entre = (sorte: Sorte, a: number, b: number): number => a + (b - a) * sorte()

const M = LADO_DA_TABELA - 1
/** O ruído da tabela no texel, dando a volta. Recebe inteiros. */
export const noRuido = (tabela: Float32Array, x: number, y: number): number => tabela[((y & M) << 8) | (x & M)]

export interface Ruidos {
  /** A pincelada comprida, que cada pedra lê no próprio rumo. */
  readonly pincel: Float32Array
  /** Os planos de tom, de beira quase firme: é o que faz a pedra parecer pintada e não borrifada. */
  readonly planos: Float32Array
  /** A onda larga: entorta a beira talhada. */
  readonly onda: Float32Array
  /** A linha que anda reta e quebra: é a beira da rocha que rachou sozinha. */
  readonly quebra: Float32Array
  /** O áspero já virado em luz: o grão que olha para a luz acende, o de costas apaga. */
  readonly relevo: Float32Array
}

/** Um ruído de planos retos, de -0,5 a 0,5: quem anda por ele muda de rumo de uma vez, nas dobras. */
function tabelaDeQuebras(porLado: number, semente: number): Float32Array {
  const canto = (x: number, y: number): number => hash(x % porLado, y % porLado, semente) - 0.5
  return Float32Array.from({ length: LADO_DA_TABELA * LADO_DA_TABELA }, (_, i) => {
    const x = ((i & M) / LADO_DA_TABELA) * porLado
    const y = ((i >> 8) / LADO_DA_TABELA) * porLado
    const [ix, iy] = [Math.floor(x), Math.floor(y)]
    const [fx, fy] = [x - ix, y - iy]
    // Cada quadrado da grade são dois triângulos planos.
    if (fx + fy < 1) return canto(ix, iy) * (1 - fx - fy) + canto(ix + 1, iy) * fx + canto(ix, iy + 1) * fy
    return canto(ix + 1, iy + 1) * (fx + fy - 1) + canto(ix, iy + 1) * (1 - fx) + canto(ix + 1, iy) * (1 - fy)
  })
}

let prontos: Ruidos | null = null
export function ruidos(): Ruidos {
  if (prontos !== null) return prontos
  const aspero = tabelaDeRuido(36, 36, 9303)
  const relevo = aspero.map((_, i) => noRuido(aspero, (i & M) + 1, (i >> 8) + 1) - noRuido(aspero, (i & M) - 1, (i >> 8) - 1))
  const planos = tabelaDeRuido(6, 11, 9304).map((n) => (passoSuave(-0.09, -0.03, n) + passoSuave(0.06, 0.12, n)) / 2 - 0.5)
  const [largas, miudas] = [tabelaDeQuebras(7, 9305), tabelaDeQuebras(19, 9306)]
  prontos = { pincel: tabelaDeRuido(4, 14, 9301), planos, onda: tabelaDeRuido(8, 8, 9302), quebra: largas.map((n, i) => n * 0.72 + miudas[i] * 0.28), relevo }
  return prontos
}

/** Quanto uma beira olha para a luz, de -1 (de costas) a 1. */
export const olhar = (nx: number, ny: number): number => nx * LUZ_X + ny * LUZ_Y

/**
 * A pedra puxa para `clara` onde pega luz e para `escura` onde não pega, com `luz` de -1 a 1. Onde ela cobre só parte do
 * texel, o que já está pintado aparece por baixo.
 */
export function porLuz(tela: Float32Array, i: number, cor: Rgb, clara: Rgb, escura: Rgb, luz: number, cobre: number): void {
  const k = luz < 0 ? (luz < -1 ? 1 : -luz) : luz > 1 ? 1 : luz
  const para = luz < 0 ? escura : clara
  if (cobre >= 1) {
    tela[i] = cor[0] + (para[0] - cor[0]) * k
    tela[i + 1] = cor[1] + (para[1] - cor[1]) * k
    tela[i + 2] = cor[2] + (para[2] - cor[2]) * k
    return
  }
  tela[i] += (cor[0] + (para[0] - cor[0]) * k - tela[i]) * cobre
  tela[i + 1] += (cor[1] + (para[1] - cor[1]) * k - tela[i + 1]) * cobre
  tela[i + 2] += (cor[2] + (para[2] - cor[2]) * k - tela[i + 2]) * cobre
}

/** Uma cor entre `a` e `b`, com `k` de 0 a 1, mais clara ou mais escura por `luz`. */
export function porMistura(tela: Float32Array, i: number, a: Rgb, b: Rgb, k: number, luz: number): void {
  tela[i] = (a[0] + (b[0] - a[0]) * k) * luz
  tela[i + 1] = (a[1] + (b[1] - a[1]) * k) * luz
  tela[i + 2] = (a[2] + (b[2] - a[2]) * k) * luz
}

/** Uma racha fina: a meia largura dela, a borda macia, e quanto a linha olha para a luz (o sinal diz qual das beiras acende). */
export interface Risco {
  readonly meia: number
  readonly macio: number
  readonly olha: number
  readonly clara: Rgb
  readonly escura: Rgb
}

/** Pinta a racha no texel que está a `longe` da linha dela, em casas: o risco escuro e, na beira que pega luz, um fio aceso. */
export function riscar(tela: Float32Array, i: number, longe: number, r: Risco, forca: number): void {
  const daBeira = longe + r.olha * r.meia * 2.2
  const acende = limitar(0.5 + (r.meia - (daBeira < 0 ? -daBeira : daBeira)) / r.macio, 0, 1) * 0.4 * forca
  const risca = limitar(0.5 + (r.meia - (longe < 0 ? -longe : longe)) / r.macio, 0, 1) * 0.85 * forca
  if (acende > 0) puxar(tela, i, r.clara[0], r.clara[1], r.clara[2], acende)
  if (risca > 0) puxar(tela, i, r.escura[0], r.escura[1], r.escura[2], risca)
}
