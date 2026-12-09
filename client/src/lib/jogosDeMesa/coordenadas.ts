/**
 * Casas de um tabuleiro 8x8 em notação algébrica ('a1'..'h8').
 * Índice = fileira * 8 + coluna, com a1 = 0, h1 = 7 e a8 = 56.
 */

const COLUNAS = 'abcdefgh'

/** 'e2' vira 12. Devolve -1 para qualquer coisa que não seja uma casa válida. */
export function casaParaIndice(casa: unknown): number {
  if (typeof casa !== 'string' || casa.length !== 2) return -1
  const coluna = COLUNAS.indexOf(casa.charAt(0))
  const fileira = casa.charCodeAt(1) - 49
  if (coluna < 0 || fileira < 0 || fileira > 7) return -1
  return fileira * 8 + coluna
}

/** 12 vira 'e2'. */
export function indiceParaCasa(indice: number): string {
  return COLUNAS.charAt(indice & 7) + String((indice >> 3) + 1)
}

export function colunaDe(indice: number): number {
  return indice & 7
}

export function fileiraDe(indice: number): number {
  return indice >> 3
}

/** Casa vizinha andando (dc, df); -1 se sair do tabuleiro. */
export function andar(indice: number, dc: number, df: number): number {
  const c = (indice & 7) + dc
  const f = (indice >> 3) + df
  if (c < 0 || c > 7 || f < 0 || f > 7) return -1
  return f * 8 + c
}
