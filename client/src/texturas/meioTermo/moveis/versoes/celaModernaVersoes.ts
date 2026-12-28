/** A versão ABERTA da CELA MODERNA (28/12/2026): a 1ª, fechada, é o desenho de `../celaModerna.ts`; aqui a porta correu para a esquerda. */
import { montarCelaModernaAberta } from '../celaModerna'
import type { VersoesDesenhadas } from '.'

export const versoesDaCelaModerna = {
  aberta: montarCelaModernaAberta,
} as const satisfies VersoesDesenhadas
