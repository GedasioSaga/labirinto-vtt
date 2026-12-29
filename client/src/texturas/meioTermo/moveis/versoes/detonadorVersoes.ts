/** Os outros DETONADORES: o apertado e o que está sem fio. */
import { montarDetonadorApertado, montarDetonadorSemFio } from '../detonador'
import type { VersoesDesenhadas } from '.'

export const versoesDoDetonador = { apertado: montarDetonadorApertado, semFio: montarDetonadorSemFio } as const satisfies VersoesDesenhadas
