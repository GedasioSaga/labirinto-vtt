/**
 * COMO É O CHÃO DA IMAGEM (22/12/2026, item 27b): a cor média e a aspereza de cada quarto de casa, para o remendo
 * (`remendo.ts`) copiar chão liso, e não o balcão ou a mesa que estavam por perto: o móvel repetido chama a atenção para o
 * lugar que devia passar despercebido.
 *
 * Quem abre a imagem é `cortadorDoFundo.ts`, que guarda aqui uma cópia pequena dela.
 */
import type { GradeDeQuartos } from './quartosDeCasa'

/** O lado maior da cópia pequena, em px: dá alguns px por quarto até num mapa de cem casas, e uma tábua não some nela. */
export const LADO_DA_COPIA = 2048

export interface CopiaPequena {
  readonly largura: number
  readonly altura: number
  /** Quantos px da cópia cabem num px da imagem. */
  readonly escala: number
  readonly px: Uint8ClampedArray
}

export interface AparenciaDosQuartos {
  /** Vermelho, verde e azul de cada quarto, em fila. */
  readonly cor: Float32Array
  /** O quanto o tom varia dentro do quarto: tábua lisa é pouco, prato e cadeira é muito. */
  readonly aspereza: Float32Array
  /** A maior diferença de cor para um quarto encostado: a beira da mesa dá um salto, o meio do chão não. */
  readonly salto: Float32Array
  /** De onde saiu a medida: o encaixe fino do remendo compara px com px. */
  readonly copia: CopiaPequena
}

const copias = new Map<string, CopiaPequena>()
const medidas = new WeakMap<CopiaPequena, { readonly lado: number; readonly aparencia: AparenciaDosQuartos }>()

export const guardarCopia = (src: string, copia: CopiaPequena): void => void copias.set(src, copia)
export const esquecerCopia = (src: string): void => void copias.delete(src)

function medirSaltos(cor: Float32Array, { colunas, linhas }: GradeDeQuartos): Float32Array {
  const salto = new Float32Array(colunas * linhas)
  const comparar = (a: number, b: number): void => {
    const d = Math.hypot(cor[a * 3] - cor[b * 3], cor[a * 3 + 1] - cor[b * 3 + 1], cor[a * 3 + 2] - cor[b * 3 + 2])
    salto[a] = Math.max(salto[a], d)
    salto[b] = Math.max(salto[b], d)
  }
  for (let q = 0; q < salto.length; q += 1) {
    if ((q + 1) % colunas !== 0) comparar(q, q + 1)
    if (q + colunas < salto.length) comparar(q, q + colunas)
  }
  return salto
}

function medirQuartos(copia: CopiaPequena, grade: GradeDeQuartos): AparenciaDosQuartos {
  const { largura, altura, escala, px } = copia
  const total = grade.colunas * grade.linhas
  const cor = new Float32Array(total * 3)
  const aspereza = new Float32Array(total)
  const lado = grade.lado * escala
  for (let q = 0; q < total; q += 1) {
    const [coluna, linha] = [q % grade.colunas, Math.floor(q / grade.colunas)]
    const [x0, y0] = [Math.floor(coluna * lado), Math.floor(linha * lado)]
    const [x1, y1] = [Math.min(largura, Math.max(x0 + 1, Math.ceil((coluna + 1) * lado))), Math.min(altura, Math.max(y0 + 1, Math.ceil((linha + 1) * lado)))]
    let [r, g, b, tom, tom2, n] = [0, 0, 0, 0, 0, 0]
    for (let y = y0; y < y1; y += 1) {
      for (let x = x0; x < x1; x += 1) {
        const i = (y * largura + x) * 4
        const claro = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11
        r += px[i]
        g += px[i + 1]
        b += px[i + 2]
        tom += claro
        tom2 += claro * claro
        n += 1
      }
    }
    if (n === 0) continue
    cor.set([r / n, g / n, b / n], q * 3)
    aspereza[q] = Math.sqrt(Math.max(0, tom2 / n - (tom / n) ** 2))
  }
  return { cor, aspereza, salto: medirSaltos(cor, grade), copia }
}

/** A aparência da imagem na grade deste mapa. `null` = ela ainda não foi aberta para cortar. */
export function aparenciaDe(src: string, grade: GradeDeQuartos): AparenciaDosQuartos | null {
  const copia = copias.get(src)
  if (copia === undefined) return null
  const pronta = medidas.get(copia)
  if (pronta !== undefined && pronta.lado === grade.lado && pronta.aparencia.aspereza.length === grade.colunas * grade.linhas) return pronta.aparencia
  const aparencia = medirQuartos(copia, grade)
  medidas.set(copia, { lado: grade.lado, aparencia })
  return aparencia
}
