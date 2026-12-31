/** As outras MESAS DE MAPAS: a que só tem o mapa aberto, para o mestre pôr as coisas dele em cima, e a de metal, da base. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { montarMesaSoComOMapa, porCoisasDeQuemPlaneja, porMesaComMapa } from '../mesaDeMapas'
import type { VersoesDesenhadas } from '.'
import { mesaDeGuerra } from './daMarinhaVersoes'

export const versoesDaMesaDeMapas = {
  soOMapa: montarMesaSoComOMapa,
  deMetal: naPegada(3.6, 2, (o, a, b) => {
    porMesaComMapa(o, a, b, { classe: 'metal', rgb: [0x9e, 0xa8, 0xaa] }, [0xba, 0xbe, 0xbe])
    porCoisasDeQuemPlaneja(o, a, b)
  }),
  deGuerra: mesaDeGuerra,
} as const satisfies VersoesDesenhadas
