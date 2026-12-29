/** As versões da MESA DE LUZ (28/12/2026): a 1ª, com negativos, é o desenho de `../mesaDeLuz.ts`. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { ALTO_DA_MESA_DE_LUZ, porCromo, porFilme, porLupa, porMesaDeLuz } from '../mesaDeLuz'
import { capsula } from '../formas'
import { GRAFITE } from '../apoioDaDelegacia'
import type { VersoesDesenhadas } from '.'

export const versoesDaMesaDeLuz = {
  // Só a caneta de marcar, no canto.
  limpa: naPegada(1.2, 0.8, (o, a, b) => {
    porMesaDeLuz(o, a, b)
    o.em(18, 11, -0.5).bloco(capsula(-5, 0, 5, 0, 0.9), ALTO_DA_MESA_DE_LUZ, ALTO_DA_MESA_DE_LUZ + 1.8, GRAFITE, 20, { camada: 3, contorno: 0.4 })
  }),
  // A lâmpada queimada: o tampo cinza, sem luz nenhuma na ficha.
  apagada: naPegada(1.2, 0.8, (o, a, b) => {
    porMesaDeLuz(o, a, b, [0x9a, 0x9e, 0x9c])
    porFilme(o.em(-6, -8, 0.12), 18, 20)
    porCromo(o.em(-16, 8, -0.2), 40)
    porCromo(o.em(-4, 9.4, 0.3), 42)
    porLupa(o.em(12, 6, -0.4), 50)
  }),
} as const satisfies VersoesDesenhadas
