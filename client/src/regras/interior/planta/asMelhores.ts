/*
 * AS MEDIDAS DE MENOR NOTA (24/12/2026): cada sorteio da casa em faixas e da de salão conta centenas de medidas e desenha
 * só as seis ou oito primeiras. Guardar e ordenar todas era um terço do tempo do gerador na 31x15. O resultado é o mesmo de
 * ordenar tudo e cortar, com quem chegou antes na frente em caso de empate.
 */
export interface AsMelhores<T> {
  /** Uma medida com esta nota ainda entra: quem chama só monta a que serve. */
  readonly serve: (nota: number) => boolean
  readonly por: (nota: number, medida: T) => void
  /** As que ficaram, a de menor nota primeiro. */
  readonly lista: readonly T[]
}

export function asMelhores<T>(quantas: number): AsMelhores<T> {
  const notas: number[] = []
  const lista: T[] = []
  const serve = (nota: number): boolean => notas.length < quantas || nota < notas[notas.length - 1]
  const por = (nota: number, medida: T): void => {
    if (!serve(nota)) return
    let k = notas.length
    while (k > 0 && nota < notas[k - 1]) k -= 1
    notas.splice(k, 0, nota)
    lista.splice(k, 0, medida)
    if (notas.length <= quantas) return
    notas.pop()
    lista.pop()
  }
  return { serve, por, lista }
}
