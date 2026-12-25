/**
 * O GESTO DE CADA OBRA, puro (25/12/2026): uma fila de pontos no quadro e o quanto já foi feito. No `toque`, a mão bate no
 * ponto da vez; no `risco`, ela passa por eles na ordem, sem tempo nem mira fina: o raio é folgado, parar no meio guarda o
 * que já foi, e recomeça-se dali. Nada aqui depende de reflexo.
 */
export interface Ponto {
  readonly x: number
  readonly y: number
}

/** O quanto a mão pode passar longe do ponto, em px do quadro de 1600. */
export const RAIO_DO_TOQUE = 54
export const RAIO_DO_RISCO = 50

/** O pedaço do traço (0 a 1) em que a mão passou mais perto do ponto, e a que distância. */
function maisPerto(ponto: Ponto, de: Ponto, para: Ponto): { em: number; longe: number } {
  const dx = para.x - de.x
  const dy = para.y - de.y
  const tamanho = dx * dx + dy * dy
  const em = tamanho === 0 ? 0 : Math.min(1, Math.max(0, ((ponto.x - de.x) * dx + (ponto.y - de.y) * dy) / tamanho))
  return { em, longe: Math.hypot(ponto.x - (de.x + dx * em), ponto.y - (de.y + dy * em)) }
}

/** Bateu: conta só no ponto da vez. */
export function passosDoToque(pontos: readonly Ponto[], feitos: number, onde: Ponto): number {
  const daVez = pontos[feitos]
  return daVez !== undefined && Math.hypot(daVez.x - onde.x, daVez.y - onde.y) <= RAIO_DO_TOQUE ? feitos + 1 : feitos
}

/** A mão foi de `de` a `para`: quantos pontos estão feitos agora. Um traço rápido passa por vários, sempre na ordem. */
export function passosDoRisco(pontos: readonly Ponto[], feitos: number, de: Ponto, para: Ponto): number {
  let agora = feitos
  let desde = 0
  while (agora < pontos.length) {
    const { em, longe } = maisPerto(pontos[agora], de, para)
    // O ponto seguinte não pode ficar para trás do que acabou de ser feito, no mesmo traço.
    if (longe > RAIO_DO_RISCO || em < desde) return agora
    desde = em
    agora += 1
  }
  return agora
}
