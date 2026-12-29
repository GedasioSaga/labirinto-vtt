/** As outras DINAMITES: a caixa, a de pavio comprido aceso e a marca de onde ela estourou. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { VERMELHO_GASTO } from '../apoioDoSubsolo'
import { montarCaixaDeDinamite, montarDinamiteComPavio, porEstouro } from '../dinamite'
import { quartosDoGiro } from '../pipaDeitada'
import type { VersoesDesenhadas } from '.'

export const versoesDaDinamite = {
  caixa: montarCaixaDeDinamite,
  comPavio: montarDinamiteComPavio,
  estourada: naPegada(1.6, 1.6, (o, _a, _b, c) => porEstouro(o, quartosDoGiro(c.giro), 43, { classe: 'tecido', rgb: VERMELHO_GASTO }, 5)),
} as const satisfies VersoesDesenhadas
