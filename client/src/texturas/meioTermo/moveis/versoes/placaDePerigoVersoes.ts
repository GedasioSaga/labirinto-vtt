/** As outras PLACAS DE PERIGO: a pregada na parede e a caída. */
import { montarPlacaCaida, montarPlacaNaParede } from '../placaDePerigo'
import type { VersoesDesenhadas } from '.'

export const versoesDaPlacaDePerigo = { naParede: montarPlacaNaParede, caida: montarPlacaCaida } as const satisfies VersoesDesenhadas
