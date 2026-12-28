/** As versões da CÂMERA DE SEGURANÇA (28/12/2026): a 1ª, de parede, é o desenho de `../cameraDeSeguranca.ts`. */
import { deParede, domo } from '../cameraDeSeguranca'
import type { VersoesDesenhadas } from '.'

export const versoesDaCameraDeSeguranca = {
  domo,
  quebrada: (c, cena) => deParede(c, cena, true),
} as const satisfies VersoesDesenhadas
