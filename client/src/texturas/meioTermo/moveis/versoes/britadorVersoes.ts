/** Os outros BRITADORES: o parado, com o cone noutra posição, e o emperrado, enferrujado, com um bloco entalado na garganta. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { enferrujado } from '../apoioDaTransmissao'
import { porPedra, tonsDaPedra } from '../apoioDoSubsolo'
import { porCone, porCuba } from '../britador'
import { quartosDoGiro } from '../pipaDeitada'
import type { VersoesDesenhadas } from '.'

const ferrugem = enferrujado(0.85, 4)

export const versoesDoBritador = {
  parado: naPegada(2.2, 1.8, (o, _a, _b, c) => { porCuba(o, quartosDoGiro(c.giro), c.m); porCone(o.em(-10, 0, 1.4).em(10, 0), c.m) }),
  emperrado: naPegada(2.2, 1.8, (o, _a, _b, c) => {
    const q = quartosDoGiro(c.giro)
    porCuba(o, q, c.m, ferrugem)
    porCone(o, c.m, ferrugem)
    porPedra(o, q, -30, -14, 15, tonsDaPedra({ classe: 'pedra', rgb: [0x9a, 0x96, 0x8b] }), 71, { camada: 7, z0: 30 })
  }),
} as const satisfies VersoesDesenhadas
