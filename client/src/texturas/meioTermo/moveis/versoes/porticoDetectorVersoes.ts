/** A versão LIGADA do PÓRTICO DETECTOR (28/12/2026): a 1ª, desligado, é o desenho de `../porticoDetector.ts`. A versão é a chave dele. */
import { comPortico } from '../porticoDetector'
import type { VersoesDesenhadas } from '.'

export const versoesDoPorticoDetector = {
  ligado: comPortico(true),
} as const satisfies VersoesDesenhadas
