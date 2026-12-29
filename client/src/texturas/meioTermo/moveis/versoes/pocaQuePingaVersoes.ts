/** As outras POÇAS QUE PINGAM: a parada, sem goteira, e a com musgo na beira. */
import { pocaDe } from '../pocaQuePinga'
import type { VersoesDesenhadas } from '.'

export const versoesDaPocaQuePinga = { parada: pocaDe({ aneis: false }), comMusgo: pocaDe({ aneis: true, musgo: true }) } as const satisfies VersoesDesenhadas
