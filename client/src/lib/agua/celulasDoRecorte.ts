/**
 * AS CÉLULAS DO RECORTE (P46): o lago e o mar comuns mandam uma lista de textos ("col,lin"); o mar com terra (`Agua.ilhas`), que
 * enche o mapa, manda as mesmas células em faixas deitadas, e o pacote fica dez vezes menor. Quem lê o recorte pergunta aqui. Pura.
 */

/** As células de uma parte do recorte, de um jeito ou do outro. */
export interface CelulasDoRecorte {
  readonly celulas?: readonly string[]
  /** Três números por faixa: a linha, a primeira coluna e a última. Em ordem de linha e, nela, de coluna. */
  readonly faixas?: readonly number[]
}

const DESLOCA = 16384
const LARGO = 32768

/** A célula num número só, em ordem de linha e, nela, de coluna. */
export const numeroDaCelula = (col: number, lin: number): number => (lin + DESLOCA) * LARGO + col + DESLOCA
const colunaDe = (n: number): number => (n % LARGO) - DESLOCA
const linhaDe = (n: number): number => Math.floor(n / LARGO) - DESLOCA

export const emTextos = (celulas: ReadonlySet<number>): string[] => [...celulas].map((n) => `${colunaDe(n)},${linhaDe(n)}`).sort()

export function emFaixas(celulas: ReadonlySet<number>): number[] {
  const emOrdem = Float64Array.from(celulas).sort()
  const saida: number[] = []
  for (let i = 0; i < emOrdem.length; i += 1) {
    if (i > 0 && emOrdem[i] === emOrdem[i - 1] + 1) saida[saida.length - 1] += 1
    else saida.push(linhaDe(emOrdem[i]), colunaDe(emOrdem[i]), colunaDe(emOrdem[i]))
  }
  return saida
}

const lidas = new WeakMap<readonly unknown[], ReadonlySet<string>>()
const NENHUMA: ReadonlySet<string> = new Set()

/** As células que ela conhece, em "col,lin". Guardadas pela lista: o recorte não muda depois de pronto. */
export function chavesDasCelulas({ celulas, faixas }: CelulasDoRecorte): ReadonlySet<string> {
  const lista = faixas ?? celulas
  if (lista === undefined) return NENHUMA
  const pronta = lidas.get(lista)
  if (pronta !== undefined) return pronta
  const chaves = new Set(celulas)
  if (faixas !== undefined) for (let i = 0; i + 2 < faixas.length; i += 3) for (let col = faixas[i + 1]; col <= faixas[i + 2]; col += 1) chaves.add(`${col},${faixas[i]}`)
  lidas.set(lista, chaves)
  return chaves
}
