/** As outras cores dos CRISTAIS QUE BRILHAM, e o que já se apagou. A azul é a do próprio tipo. */
import { cristaisDe } from '../cristaisQueBrilham'
import { AMBAR_DA_GRUTA, BRASA_DA_GRUTA, LILAS_DA_GRUTA, QUARTZO, VERDE_DA_GRUTA } from '../oQueNasceNaCaverna'
import type { VersoesDesenhadas } from '.'

export const versoesDosCristaisQueBrilham = {
  lilas: cristaisDe(LILAS_DA_GRUTA),
  verde: cristaisDe(VERDE_DA_GRUTA),
  ambar: cristaisDe(AMBAR_DA_GRUTA),
  brasa: cristaisDe(BRASA_DA_GRUTA),
  apagado: cristaisDe(QUARTZO),
} as const satisfies VersoesDesenhadas
