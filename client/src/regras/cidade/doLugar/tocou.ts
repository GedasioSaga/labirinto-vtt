/** A PLANTA E A MANCHA: que pedaço dela precisa cair dentro para a mancha a pegar. O pincel de tirar e o chão aberto perguntam daqui. Pura. */
import type { PecaDoQuintal } from '../blocoDoQuintal'
import type { Ponto } from '../contas'
import { raioDaPeca } from './grupos'

const RUMOS = Array.from({ length: 8 }, (_, k): Ponto => [Math.cos((k * Math.PI) / 4), Math.sin((k * Math.PI) / 4)])
const NA_TIRA = [-0.5, -0.25, 0, 0.25, 0.5]
/** A árvore pelo meio ou pela copa, até `daCopa` do raio dela; a tira de roça, que é comprida, em qualquer pedaço. */
export function tocou(p: PecaDoQuintal, dentro: (x: number, y: number) => boolean, daCopa: number): boolean {
  if (dentro(p.x, p.y)) return true
  if (p.tipo === 'objeto') {
    const r = raioDaPeca(p) * daCopa
    return RUMOS.some(([x, y]) => dentro(p.x + x * r, p.y + y * r))
  }
  if (!('frente' in p) || !('fundo' in p)) return false
  const [co, si] = [Math.cos(p.giro), Math.sin(p.giro)]
  return NA_TIRA.some((u) => NA_TIRA.some((v) => dentro(p.x + co * u * p.frente - si * v * p.fundo, p.y + si * u * p.frente + co * v * p.fundo)))
}
