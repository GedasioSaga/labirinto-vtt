/** O que os dois pintores (o da cidade e o da água) usam em cada pixel do azulejo. */
import { entre } from './contas.js'
import { LADO_DO_AZULEJO as S } from './cena.js'

export const suave = (a, b, t) => {
  const v = entre((t - a) / (b - a), 0, 1)
  return v * v * (3 - 2 * v)
}

/** Chama `f(índice, x, y)` em cada pixel do azulejo dentro da caixa (em quadrados). */
export function cadaPixel(T, [x0, y0, x1, y1], f) {
  const px0 = Math.max(0, Math.floor((x0 - T.x0) / T.passo))
  const px1 = Math.min(S - 1, Math.ceil((x1 - T.x0) / T.passo))
  const py1 = Math.min(S - 1, Math.ceil((y1 - T.y0) / T.passo))
  for (let py = Math.max(0, Math.floor((y0 - T.y0) / T.passo)); py <= py1; py += 1) {
    const y = T.y0 + (py + 0.5) * T.passo
    for (let px = px0; px <= px1; px += 1) f(py * S + px, T.x0 + (px + 0.5) * T.passo, y)
  }
}
