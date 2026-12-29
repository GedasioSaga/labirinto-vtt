/** Os outros FEIXES DE CABOS: o que desce junto de três canos de cobre e o partido, com as pontas cortadas e os cabos soltos no chão. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { GRAFITE } from '../apoioDaDelegacia'
import { COBRE, LATAO } from '../apoioDaTransmissao'
import { porCabosNoChao, porFeixe, porPeDoFeixe } from '../feixeDeCabos'
import { cadeia, elipse } from '../formas'
import type { VersoesDesenhadas } from '.'

export const versoesDoFeixeDeCabos = {
  comCanos: naPegada(1, 1, (o) => {
    porCabosNoChao(o, [2, 3, 4])
    porPeDoFeixe(o)
    // Os canos de cobre: cada um com o cotovelo que sai rente ao chão e o anel de união.
    for (const [i, [x, y, tx, ty]] of ([[-17, -13, -27, -13], [0, -19.6, 0, -27], [17, -13, 27, -13]] as const).entries()) {
      o.sombra(elipse(x, y, 5, 5), 60, 0.18)
      o.bloco(cadeia([[x, y], [tx, ty]], 3.4), 0, 7, COBRE, 70 + i, { camada: 2, bisel: 2, contorno: 0.46 })
      o.bloco(elipse(x, y, 5, 5), 0, 76, { classe: 'metal', rgb: COBRE }, 74 + i, { camada: 3, bisel: 2, contorno: 0.46 })
      o.bloco(elipse(x, y, 6.4, 6.4), 60, 65, LATAO, 78 + i, { camada: 3, contorno: 0.46 })
    }
    porFeixe(o, 76, [0, 1, 2, 3, 4, 5, 6])
  }),
  partido: naPegada(1, 1, (o) => {
    porCabosNoChao(o, [0, 1, 2, 3, 4, 6, 7, 8])
    porPeDoFeixe(o)
    porFeixe(o, 26, [0, 1, 2, 3, 4, 5, 6], true)
    // O pedaço que caiu do teto, com a ponta de cobre desfiada.
    o.bloco(cadeia([[-25, 17], [-16, 22.4], [-4, 20], [7, 24]], 2.6), 0, 5, GRAFITE, 80, { camada: 5, bisel: 1.4, contorno: 0.46 })
    for (const [i, dy] of [-2.4, 0.2, 2.6].entries()) o.chapa(cadeia([[7, 24], [11.4, 24 + dy * 0.8], [14, 23.4 + dy]], 0.6), 3, COBRE, 84 + i, { camada: 6, contorno: 0.24 })
  }),
} as const satisfies VersoesDesenhadas
