/** Os outros ELEVADORES DE MINA: a gaiola lá embaixo e o de cabo partido. */
import { montarElevadorEmbaixo, montarElevadorPartido } from '../elevadorDeMina'
import type { VersoesDesenhadas } from '.'

export const versoesDoElevadorDeMina = { embaixo: montarElevadorEmbaixo, partido: montarElevadorPartido } as const satisfies VersoesDesenhadas
