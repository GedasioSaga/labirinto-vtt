/** Os outros CAPACETES DE MINEIRO: o de lampião na testa e o largado em cima da picareta. */
import { montarCapaceteComLampiao, montarCapaceteComPicareta } from '../capaceteDeMineiro'
import type { VersoesDesenhadas } from '.'

export const versoesDoCapaceteDeMineiro = { comLampiao: montarCapaceteComLampiao, comPicareta: montarCapaceteComPicareta } as const satisfies VersoesDesenhadas
