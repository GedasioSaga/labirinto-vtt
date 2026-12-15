/**
 * As versões do ventilador gigante: `parado` (as pás noutro ângulo, enferrujadas e empoeiradas, e a ave morta
 * amortalhada pela poeira na cantoneira de baixo à esquerda). A `girando` é o desenho do arquivo principal. As duas
 * saem de `ventiladorGiganteNo`.
 */
import { ventiladorGiganteNo } from '../ventiladorGigante'
import type { VersoesDesenhadas } from '.'

export const versoesDoVentiladorGigante: VersoesDesenhadas = {
  parado: ventiladorGiganteNo('parado'),
}
