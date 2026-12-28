/** As versões da IMPRESSORA (28/12/2026): a 1ª, pronta, é o desenho de `../impressora.ts`. */
import { impressora } from '../impressora'
import type { VersoesDesenhadas } from '.'

export const versoesDaImpressora = {
  imprimindo: (c, cena) => impressora(c, cena, 'imprimindo'),
  semPapel: (c, cena) => impressora(c, cena, 'semPapel'),
} as const satisfies VersoesDesenhadas
