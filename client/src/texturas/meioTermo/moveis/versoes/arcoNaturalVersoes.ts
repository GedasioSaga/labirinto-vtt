/** Os outros ARCOS NATURAIS: o com musgo e o partido. */
import { montarArcoComMusgo, montarArcoPartido } from '../arcoNatural'
import type { VersoesDesenhadas } from '.'

export const versoesDoArcoNatural = { comMusgo: montarArcoComMusgo, partido: montarArcoPartido } as const satisfies VersoesDesenhadas
