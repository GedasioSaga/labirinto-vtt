/** As versões das CÁPSULAS NO CHÃO (28/12/2026): a 1ª, com seis, é o desenho de `../capsulasNoChao.ts`. */
import { montarEstojos, type Estojo } from '../capsulasNoChao'
import type { VersoesDesenhadas } from '.'

const TRES: readonly Estojo[] = [[-0.52, 0.3, 0.7], [0.12, -0.46, -0.5], [0.62, 0.34, 2.4]]

/** A rajada cai em leque do mesmo lado da arma: juntas perto dela, soltas na ponta. */
const RAJADA: readonly Estojo[] = [
  [-0.88, 0.1, 0.3], [-0.74, -0.42, 1.4], [-0.62, 0.62, -0.6], [-0.5, 0.12, 2.6], [-0.4, -0.7, 0.2],
  [-0.24, 0.5, 1.1], [-0.12, -0.24, -0.4], [0.04, 0.82, 2.9], [0.16, 0.24, 0.8], [0.26, -0.66, -1.2],
  [0.44, 0.58, 0.1], [0.5, -0.14, 2.1], [0.7, -0.76, 0.6], [0.8, 0.3, -0.8], [0.94, -0.3, 1.7],
]

export const versoesDasCapsulasNoChao = {
  tres: montarEstojos(TRES),
  rajada: montarEstojos(RAJADA),
} as const satisfies VersoesDesenhadas
