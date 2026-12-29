/** Os outros GUINCHOS DE MINA: o parado, com uma alavanca a menos, e só a roldana, de 1,4 x 1 casa. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { montarSoARoldana, porBaseDoGuincho, porTambor } from '../guinchoDeMina'
import { quartosDoGiro } from '../pipaDeitada'
import type { VersoesDesenhadas } from '.'

export const versoesDoGuinchoDeMina = {
  parado: naPegada(2, 1.6, (o, _a, _b, c) => { porBaseDoGuincho(o, quartosDoGiro(c.giro), c.m); porTambor(o, c.m, 3) }),
  roldana: montarSoARoldana,
} as const satisfies VersoesDesenhadas
