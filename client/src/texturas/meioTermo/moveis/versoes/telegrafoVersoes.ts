/** Os outros TELÉGRAFOS: o que escreve na fita de papel e o gasto, de latão esverdeado e fio partido. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { LATAO_BACO } from '../apoioDaTransmissao'
import { montarTelegrafoComFita, porFioPartido, porTelegrafo } from '../telegrafo'
import type { VersoesDesenhadas } from '.'

export const versoesDoTelegrafo = {
  comFita: montarTelegrafoComFita,
  gasto: naPegada(0.6, 0.5, (o) => {
    porTelegrafo(o, { latao: LATAO_BACO, tabua: { classe: 'madeira', rgb: [0x84, 0x72, 0x60] }, bobina: [0x88, 0x80, 0x68] })
    porFioPartido(o)
  }),
} as const satisfies VersoesDesenhadas
