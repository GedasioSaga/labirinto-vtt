/** As outras BANCADAS DE RÁDIO: a desligada, com o visor escuro e os ponteiros no zero, e a de metal, da base. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { CHAPA_CLARA } from '../apoioDaTransmissao'
import { montarBancadaDesligada, porBancada } from '../bancadaDeRadio'
import type { VersoesDesenhadas } from '.'

export const versoesDaBancadaDeRadio = {
  desligada: montarBancadaDesligada,
  deMetal: naPegada(3, 1, (o, a, b) => porBancada(o, a, b, { tampo: { classe: 'metal', rgb: [0xa6, 0xae, 0xae] }, caixa: CHAPA_CLARA, metal: [0xb6, 0xba, 0xba], ligada: true })),
} as const satisfies VersoesDesenhadas
