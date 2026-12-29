/** As outras CORNETAS DE SOM: a presa na parede, com a chapa atrás, e a gasta, de latão esverdeado com mancha de ferrugem. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { GRAFITE } from '../apoioDaDelegacia'
import { enferrujado, LATAO, LATAO_BACO, LATAO_FUNDO } from '../apoioDaTransmissao'
import { porCorneta } from '../cornetaDeSom'
import { caixa, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDaCornetaDeSom = {
  naParede: naPegada(0.8, 1, (o) => {
    o.sombra(elipse(0, 8, 18, 12), 40, 0.2, true)
    o.bloco(caixa(-9, -27, 9, -22.6, 1.4), 34, 52, GRAFITE, 1, { camada: 1, contorno: 0.42 })
    o.bloco(caixa(-2, -24, 2, -14, 1), 38, 42, LATAO_FUNDO, 2, { camada: 2, contorno: 0.42 })
    porCorneta(o, 42, { metal: LATAO, miolo: LATAO_FUNDO })
  }),
  gasta: naPegada(0.8, 1, (o) => {
    o.sombra(elipse(0, -4, 11, 11), 14)
    o.sombra(elipse(0, 8, 18, 12), 26, 0.2, true)
    o.bloco(elipse(0, -4, 11, 11), 0, 3, GRAFITE, 1, { bisel: 2, contorno: 0.42, pincel: enferrujado(0.7, 4) })
    o.bloco(elipse(0, -4, 3, 3), 3, 22, LATAO_BACO, 2, { camada: 2, contorno: 0.42 })
    porCorneta(o, 26, { metal: LATAO_BACO, miolo: [0x74, 0x66, 0x4e], pincel: enferrujado(0.75, 9) })
  }),
} as const satisfies VersoesDesenhadas
