/**
 * COMO É O CHÃO DA IMAGEM (22/12/2026, item 27b): a cor média e a aspereza de cada quarto de casa, para o remendo
 * (`remendo.ts`) copiar chão liso, e não o balcão ou a mesa que estavam por perto: o móvel repetido chama a atenção para o
 * lugar que devia passar despercebido.
 *
 * Quem abre a imagem é `cortadorDoFundo.ts`, que guarda aqui uma cópia pequena dela. Sem cópia, vale qualquer chão conhecido.
 */
import type { GradeDeQuartos } from './quartosDeCasa'

/** O lado maior da cópia pequena, em px: dá alguns px por quarto até num mapa de cem casas. */
export const LADO_DA_COPIA = 1024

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
}

const copias = new Map<string, CopiaPequena>()
const medidas = new WeakMap<CopiaPequena, { readonly lado: number; readonly aparencia: AparenciaDosQuartos }>()

export const guardarCopia = (src: string, copia: CopiaPequena): void => void copias.set(src, copia)
export const esquecerCopia = (src: string): void => void copias.delete(src)

export function medirQuartos({ largura, altura, escala, px }: CopiaPequena, grade: GradeDeQuartos): AparenciaDosQuartos {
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
  return { cor, aspereza }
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

/** Até quantos quartos em volta do que se vai tapar se olha o chão. */
const EM_VOLTA = 3
/** Com menos chão que isto em volta, não dá para dizer como ele é. */
const AMOSTRA_MINIMA = 6
/** A maior diferença de cor, de 0 a 441 (do preto ao branco). */
const COR_PARECIDA = 22
/** Quantas vezes mais áspero que o chão em volta ainda passa por chão, e o piso disso em mapa muito liso. */
const ASPEREZA_PARECIDA = 1.5
const ASPEREZA_LIVRE = 3

const doMeio = (valores: number[]): number => valores.sort((a, b) => a - b)[Math.floor(valores.length / 2)]

/** Diz se um quarto se parece com o chão em volta dos quartos por tapar. Sem chão bastante em volta, todos servem. */
export function chaoParecido({ cor, aspereza }: AparenciaDosQuartos, grade: GradeDeQuartos, alvos: readonly number[], empresta: (quarto: number) => boolean): (quarto: number) => boolean {
  const volta = new Set<number>()
  for (const alvo of alvos) {
    const [coluna, linha] = [alvo % grade.colunas, Math.floor(alvo / grade.colunas)]
    for (let l = Math.max(0, linha - EM_VOLTA); l <= Math.min(grade.linhas - 1, linha + EM_VOLTA); l += 1) {
      for (let c = Math.max(0, coluna - EM_VOLTA); c <= Math.min(grade.colunas - 1, coluna + EM_VOLTA); c += 1) {
        const q = l * grade.colunas + c
        if (empresta(q)) volta.add(q)
      }
    }
  }
  if (volta.size < AMOSTRA_MINIMA) return () => true
  const quartos = [...volta]
  const [r, g, b] = [0, 1, 2].map((canal) => doMeio(quartos.map((q) => cor[q * 3 + canal])))
  const teto = Math.max(ASPEREZA_LIVRE, doMeio(quartos.map((q) => aspereza[q])) * ASPEREZA_PARECIDA)
  return (q) => aspereza[q] <= teto && Math.hypot(cor[q * 3] - r, cor[q * 3 + 1] - g, cor[q * 3 + 2] - b) <= COR_PARECIDA
}
