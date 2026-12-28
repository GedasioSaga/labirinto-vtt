/** As versões do CELULAR NO CHÃO (28/12/2026): a 1ª, apagado, é o desenho de `../celularNoChao.ts`. */
import { ACESO, montarCelular, montarCelularDeCostas, TOCANDO } from '../celularNoChao'
import type { VersoesDesenhadas } from '.'

export const versoesDoCelularNoChao = {
  aceso: montarCelular(ACESO),
  tocando: montarCelular(TOCANDO),
  viradoParaBaixo: montarCelularDeCostas,
  inteiro: montarCelular(ACESO, false),
} as const satisfies VersoesDesenhadas
