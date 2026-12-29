/** Os outros RÁDIOS DE MESA: o desligado, de mostrador escuro, e o de caixa de madeira com o pano do alto-falante. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { CHAPA, LATAO } from '../apoioDaTransmissao'
import { porRadio } from '../radioDeMesa'
import type { VersoesDesenhadas } from '.'

export const versoesDoRadioDeMesa = {
  desligado: naPegada(0.8, 0.55, (o) => porRadio(o, { corpo: CHAPA, metal: LATAO, ligado: false })),
  deMadeira: naPegada(0.8, 0.55, (o) => porRadio(o, { corpo: [0x96, 0x6a, 0x4a], metal: LATAO, ligado: true, deMadeira: true })),
} as const satisfies VersoesDesenhadas
