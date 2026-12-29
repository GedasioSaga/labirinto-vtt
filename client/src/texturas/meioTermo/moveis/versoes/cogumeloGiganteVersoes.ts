/** Os outros COGUMELOS GIGANTES: o verde, o rosado e o cortado. O azul é o do próprio tipo. */
import { cogumeloGiganteDe, montarCogumeloCortado } from '../cogumeloGigante'
import { ROSA_DA_GRUTA, VERDE_DA_GRUTA } from '../oQueNasceNaCaverna'
import type { VersoesDesenhadas } from '.'

export const versoesDoCogumeloGigante = {
  verde: cogumeloGiganteDe(VERDE_DA_GRUTA),
  rosado: cogumeloGiganteDe(ROSA_DA_GRUTA),
  cortado: montarCogumeloCortado,
} as const satisfies VersoesDesenhadas
