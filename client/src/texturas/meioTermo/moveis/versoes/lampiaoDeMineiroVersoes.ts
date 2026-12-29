/** Os outros LAMPIÕES DE MINEIRO: o pendurado no braço de madeira e o apagado. */
import { montarLampiaoApagado, montarLampiaoPendurado } from '../lampiaoDeMineiro'
import type { VersoesDesenhadas } from '.'

export const versoesDoLampiaoDeMineiro = { pendurado: montarLampiaoPendurado, apagado: montarLampiaoApagado } as const satisfies VersoesDesenhadas
