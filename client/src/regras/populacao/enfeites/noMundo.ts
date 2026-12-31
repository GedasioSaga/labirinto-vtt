import type { Ponto } from '../../../lib/vida/tipos'

/** O ponto `local` da peça (x para a direita dela, y para a frente) no mundo. */
export function noMundo(centro: Ponto, giroGraus: number, local: Ponto): Ponto {
  const giro = (giroGraus * Math.PI) / 180
  const [cos, sen] = [Math.cos(giro), Math.sin(giro)]
  return { x: centro.x + cos * local.x - sen * local.y, y: centro.y + sen * local.x + cos * local.y }
}
