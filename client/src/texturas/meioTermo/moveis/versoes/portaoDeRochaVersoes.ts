/** O PORTÃO DE ROCHA aberto: a laje encostada na rocha e o vão livre. */
import { montarPortaoDeRochaAberto } from '../portaoDeRocha'
import type { VersoesDesenhadas } from '.'

export const versoesDoPortaoDeRocha = { aberto: montarPortaoDeRochaAberto } as const satisfies VersoesDesenhadas
