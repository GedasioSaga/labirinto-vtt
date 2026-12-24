/** A chave da aresta entre as casas `a` e `b` da grade: `2i` = a de `i` com `i + 1`; `2i + 1` = a de `i` com a de baixo. */
export function arestaDaGrade(colunas: number, a: number, b: number): number {
  const lo = Math.min(a, b)
  return Math.max(a, b) - lo === colunas ? 2 * lo + 1 : 2 * lo
}

/** As duas casas da grade de uma aresta. */
export function casasDaArestaNaGrade(colunas: number, chave: number): readonly [number, number] {
  const i = chave >> 1
  return (chave & 1) === 0 ? [i, i + 1] : [i, i + colunas]
}
