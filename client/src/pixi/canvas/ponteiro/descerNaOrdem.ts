/** O CLIQUE DE NOVO NO MESMO LUGAR desce um na ordem (01/01/2027). A conta pura; a ordem em si é de `ordemDoClique.ts`. */

export interface CoisaNoPonto {
  /** É ela que está escolhida agora? */
  readonly escolhida: boolean
  /** O duplo clique nela já quer dizer outra coisa (o nome da sala, a porta trancada): dois cliques muito juntos não descem. */
  readonly duploClique?: boolean
  readonly escolher: () => void
}

/**
 * Qual o clique pega, na lista de cima para baixo. Num lugar novo, a de cima. De novo no mesmo lugar, a de baixo da que está escolhida, e depois da
 * última a de cima outra vez.
 */
export function aQueOCliquePega(aqui: readonly CoisaNoPonto[], mesmoLugar: boolean): CoisaNoPonto | null {
  const qual = mesmoLugar ? aqui.findIndex((c) => c.escolhida) + 1 : 0
  return aqui[qual] ?? aqui[0] ?? null
}
