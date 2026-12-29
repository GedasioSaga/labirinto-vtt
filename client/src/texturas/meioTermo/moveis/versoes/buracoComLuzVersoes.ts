/** Os outros BURACOS COM LUZ: o de luar e o sem luz, de noite fechada. */
import { buracoDe, LUAR_NO_MATO } from '../buracoComLuz'
import type { VersoesDesenhadas } from '.'

export const versoesDoBuracoComLuz = { luar: buracoDe(LUAR_NO_MATO), semLuz: buracoDe(null) } as const satisfies VersoesDesenhadas
