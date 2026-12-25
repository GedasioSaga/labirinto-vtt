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
/** O anel desenhado em volta da peça que espera no gancho: dentro dele a mão sempre pega. */
export const RAIO_DE_PEGAR = 46

/** O pedaço do traço (0 a 1) em que a mão passou mais perto do ponto, onde foi e a que distância. */
function maisPerto(ponto: Ponto, de: Ponto, para: Ponto): { em: number; onde: Ponto; longe: number } {
  const dx = para.x - de.x
  const dy = para.y - de.y
  const tamanho = dx * dx + dy * dy
  const em = tamanho === 0 ? 0 : Math.min(1, Math.max(0, ((ponto.x - de.x) * dx + (ponto.y - de.y) * dy) / tamanho))
  const onde = { x: de.x + dx * em, y: de.y + dy * em }
  return { em, onde, longe: Math.hypot(ponto.x - onde.x, ponto.y - onde.y) }
}

/** Bateu: conta só no ponto da vez. */
export function passosDoToque(pontos: readonly Ponto[], feitos: number, onde: Ponto): number {
  const daVez = pontos[feitos]
  return daVez !== undefined && Math.hypot(daVez.x - onde.x, daVez.y - onde.y) <= RAIO_DO_TOQUE ? feitos + 1 : feitos
}

/**
 * A mão foi de `de` a `para`: quantos pontos estão feitos agora. Um traço rápido passa por vários, sempre na ordem.
 * `soOMaisPerto` é da costura: os pontos dela ficam tão juntos que a mão, no fim do rasgo, fazia de longe o ponto da vez. Nas
 * outras obras a regra atrapalha: no gancho as peças esperam quase no mesmo lugar, e a mão pegaria a que ainda não é a da vez.
 */
export function passosDoRisco(pontos: readonly Ponto[], feitos: number, de: Ponto, para: Ponto, soOMaisPerto = false): number {
  let agora = feitos
  let desde = 0
  while (agora < pontos.length) {
    const { em, onde, longe } = maisPerto(pontos[agora], de, para)
    // O ponto seguinte não pode ficar para trás do que acabou de ser feito, no mesmo traço.
    if (longe > RAIO_DO_RISCO || em < desde) return agora
    const maisPertoDe = ({ x, y }: Ponto): boolean => Math.hypot(x - onde.x, y - onde.y) < longe
    // A mão ainda está no ponto que acabou de fazer: chega ao seguinte quando fica mais perto dele. Sem isto, um clique no meio põe o leme.
    if (agora > 0 && maisPertoDe(pontos[agora - 1])) return agora
    if (soOMaisPerto && pontos.slice(agora + 1).some(maisPertoDe)) return agora
    desde = em
    agora += 1
  }
  return agora
}
