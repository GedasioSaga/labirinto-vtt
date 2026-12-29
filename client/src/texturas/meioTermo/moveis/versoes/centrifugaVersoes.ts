/** As versões da CENTRÍFUGA (28/12/2026): a 1ª, girando, é o desenho de `../centrifuga.ts`. */
import { ESMALTE, naPegada, VIDRO } from '../apoioDaCasaEDoHospital'
import { ACO, entre } from '../apoioDaLoja'
import { GRAFITE } from '../apoioDaDelegacia'
import { acaso, tampa } from '../apoioDoLaboratorioEDaObra'
import { porCorpoDaCentrifuga, porCuba, RAIO_DA_CUBA, Y_DA_CUBA } from '../centrifuga'
import { anel, caixa, capsula, elipse } from '../formas'
import { alturas } from '../pilhaDeFatias'
import type { VersoesDesenhadas } from '.'

const FUROS = 8
/** A tampa aberta é um círculo em pé: o meio dele e o raio. */
const EM_PE = { z: 31, raio: 13 } as const

export const versoesDaCentrifuga = {
  // Parada e aberta: a tampa de pé na dobradiça e os tubos no rotor, com dois furos vazios.
  aberta: naPegada(0.7, 0.7, (o, a) => {
    porCorpoDaCentrifuga(o, a)
    porCuba(o)
    o.bloco(elipse(0, Y_DA_CUBA, 10, 10), 17.4, 18.6, GRAFITE, 13, { camada: 3, bisel: 1.4 })
    for (let i = 0; i < FUROS; i += 1) {
      const ang = (i * 2 * Math.PI) / FUROS + 0.2
      const [x, y] = [Math.cos(ang) * 7, Y_DA_CUBA + Math.sin(ang) * 7]
      if (i === 2 || i === 5) o.chapa(elipse(x, y, 1.7, 1.7), 19, [0x3e, 0x40, 0x42], 14 + i, { camada: 4 })
      else o.bloco(elipse(x, y, 1.9, 1.9), 18, 20.4 + acaso(i), tampa(i * 5), 14 + i, { camada: 4, contorno: 0.42 })
    }
    o.bloco(elipse(0, Y_DA_CUBA, 2.6, 2.6), 18.6, 21, ACO, 26, { camada: 4, bisel: 1.2 })
    for (const z of alturas(EM_PE.z - EM_PE.raio, EM_PE.z + EM_PE.raio, 1.2)) {
      const meia = Math.sqrt(Math.max(1.2, EM_PE.raio ** 2 - (z - EM_PE.z) ** 2))
      const y = -a + 3.6 - (z - 18) * 0.06
      o.chapa(caixa(-meia, y - 1.4, meia, y, 0.4), z, VIDRO, 30, { camada: 5, alfa: 0.5, bisel: 0, contorno: 0.05, pincel: (x, _y, s) => { if (entre(x + (z - EM_PE.z) * 0.6, -5, -1)) s[3] += 0.22 } })
      for (const lado of [-1, 1]) o.chapa(elipse(lado * meia, y - 0.7, 1.4, 1), z, ACO, 31, { camada: 5, contorno: 0.24 })
    }
  }),
  // A tampa cega de metal, com a alça.
  fechada: naPegada(0.7, 0.7, (o, a) => {
    porCorpoDaCentrifuga(o, a)
    const y = Y_DA_CUBA
    for (const [i, r] of [14.4, 13.8, 12.6, 10.6].entries()) o.bloco(elipse(0, y, r, r), 17 + i * 1.6, 18.6 + i * 1.6, ESMALTE, 20 + i, { camada: 2, bisel: 1.6, contorno: i === 0 ? 0.42 : 0.1 })
    o.chapa(anel(0, y, 9, 9, 8.4, 8.4), 24, ACO, 26, { camada: 3 })
    o.bloco(capsula(-5, y + 3, 5, y + 3, 1.6), 24, 27, GRAFITE, 27, { camada: 4, contorno: 0.4 })
    o.bloco(caixa(-4, -18.6, 4, -15.4, 0.8), 17, 21, GRAFITE, 28, { camada: 4 })
    o.bloco(elipse(0, y, RAIO_DA_CUBA * 0.12, RAIO_DA_CUBA * 0.12), 24, 25, ACO, 29, { camada: 3 })
  }),
} as const satisfies VersoesDesenhadas
