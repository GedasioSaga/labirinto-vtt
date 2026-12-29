/** As outras ESCADAS LARGAS: a de mármore nu e a gasta, com o pano roto, os degraus lascados e metade de um corrimão. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { montarEscadaSemPassadeira, porEscadaLarga } from '../escadaLarga'
import type { VersoesDesenhadas } from '.'

export const versoesDaEscadaLarga = {
  semPassadeira: montarEscadaSemPassadeira,
  gasta: naPegada(3, 3, (o, a, b, c) => porEscadaLarga(o, a, b, { pano: c.m.tecido.rgb, gasta: true })),
} as const satisfies VersoesDesenhadas
