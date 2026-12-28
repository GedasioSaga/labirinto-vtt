/** As versões do PROVADOR (28/12/2026): a 1ª, com a cortina aberta, é o desenho de `../provador.ts`. */
import { G } from '../contexto'
import { comCabines, comUmaCabine } from '../provador'
import type { VersoesDesenhadas } from '.'

export const versoesDoProvador = {
  cortinaFechada: comUmaCabine([0, 1]),
  // Dois lado a lado: um livre e um ocupado.
  duplo: comCabines([1.2 * G, 0.6 * G], (a) => [{ x0: -a, x1: 2, pano: [0, 1] }, { x0: 2, x1: a, pano: [0.66, 1] }]),
} as const satisfies VersoesDesenhadas
