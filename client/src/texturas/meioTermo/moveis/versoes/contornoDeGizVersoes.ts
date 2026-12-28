/** As versões do CONTORNO DE GIZ (28/12/2026): a 1ª, de lado, é o desenho de `../contornoDeGiz.ts`. */
import { montarGiz, montarGizMeioApagado, type Corpo } from '../contornoDeGiz'
import type { VersoesDesenhadas } from '.'

/** De bruços: os braços ao longo do corpo, um pouco soltos, e as pernas quase juntas. */
const DE_BRUCOS: Corpo = {
  cabeca: [-35, 0],
  partes: [
    [-27, 0, -21, 0, 3.3],
    [-18, 0, 0, 0, 9],
    [0, 0, 6, 0, 8.4],
    [-20, -7, -11, -20.5, 3.4],
    [-11, -20.5, 6, -22, 2.8],
    [-20, 7, -12, 20, 3.4],
    [-12, 20, -1, 25.5, 2.8],
    [7, -4.5, 24, -8.5, 4.6],
    [24, -8.5, 40, -10, 3.7],
    [40, -10, 43, -13.5, 2.7],
    [7, 4.5, 24, 8, 4.6],
    [24, 8, 40, 11.5, 3.7],
    [40, 11.5, 43, 15, 2.7],
  ],
}

/** De costas, com os braços abertos e as pernas afastadas. */
const BRACOS_ABERTOS: Corpo = {
  cabeca: [-35, 0],
  partes: [
    [-27, 0, -21, 0, 3.3],
    [-18, 0, 0, 0, 9.2],
    [0, 0, 5, 0, 9],
    [-18, -8, -20, -18, 3.6],
    [-20, -18, -27, -26, 3],
    [-18, 8, -17, 19, 3.6],
    [-17, 19, -24, 26, 3],
    [7, -4, 23, -12, 5],
    [23, -12, 39, -19, 4],
    [39, -19, 41, -23, 2.8],
    [7, 4, 23, 12, 5],
    [23, 12, 40, 16, 4],
    [40, 16, 43, 20, 2.8],
  ],
}

export const versoesDoContornoDeGiz = {
  deBrucos: montarGiz(DE_BRUCOS),
  bracosAbertos: montarGiz(BRACOS_ABERTOS),
  meioApagado: montarGizMeioApagado,
} as const satisfies VersoesDesenhadas
