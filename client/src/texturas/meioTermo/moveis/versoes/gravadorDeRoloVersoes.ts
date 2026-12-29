/** Os outros GRAVADORES DE ROLO: o parado, com as janelas dos rolos à vista, e o de caixa de madeira, gravando. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { CHAPA } from '../apoioDaTransmissao'
import { porGravador } from '../gravadorDeRolo'
import type { VersoesDesenhadas } from '.'

export const versoesDoGravadorDeRolo = {
  parado: naPegada(0.8, 0.7, (o) => porGravador(o, { corpo: CHAPA, tampo: [0x76, 0x82, 0x8a], gravando: false })),
  deMadeira: naPegada(0.8, 0.7, (o) => porGravador(o, { corpo: { classe: 'madeira', rgb: [0x94, 0x68, 0x48] }, tampo: [0x8c, 0x84, 0x74], gravando: true })),
} as const satisfies VersoesDesenhadas
