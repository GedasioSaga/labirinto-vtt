/** As outras TORRES DE HASTES: a enferrujada, com três hastes que já caíram, e a Grande, no pátio dela (`../basePorFora/antenas.ts`). */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { enferrujado, LATAO_BACO } from '../apoioDaTransmissao'
import { torreDeHastesGrande } from '../basePorFora/antenas'
import { porTorreDeHastes } from '../torreDeHastes'
import type { VersoesDesenhadas } from '.'

export const versoesDaTorreDeHastes = {
  enferrujada: naPegada(4, 4, (o) => porTorreDeHastes(o, { ferro: [0x86, 0x78, 0x6c], haste: [0x94, 0x86, 0x78], miolo: LATAO_BACO, faltam: [3, 4, 16], pincel: enferrujado(0.85, 5) })),
  grande: torreDeHastesGrande.inteira,
} as const satisfies VersoesDesenhadas
