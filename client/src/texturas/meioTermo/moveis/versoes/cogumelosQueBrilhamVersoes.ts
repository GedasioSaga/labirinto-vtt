/** As outras cores dos COGUMELOS QUE BRILHAM: a azul é a do próprio tipo. */
import { cogumelosDe } from '../cogumelosQueBrilham'
import { ROSA_DA_GRUTA, VERDE_DA_GRUTA } from '../oQueNasceNaCaverna'
import type { VersoesDesenhadas } from '.'

export const versoesDosCogumelosQueBrilham = { verde: cogumelosDe(VERDE_DA_GRUTA), rosa: cogumelosDe(ROSA_DA_GRUTA) } as const satisfies VersoesDesenhadas
