/** As versões da COPIADORA (28/12/2026): a 1ª, fechada, é o desenho de `../copiadora.ts`. */
import { copiadora } from '../copiadora'
import type { VersoesDesenhadas } from '.'

export const versoesDaCopiadora = {
  copiando: (c, cena) => copiadora(c, cena, true),
} as const satisfies VersoesDesenhadas
