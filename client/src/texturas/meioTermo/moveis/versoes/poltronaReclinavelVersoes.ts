/** As versões da POLTRONA RECLINÁVEL (28/12/2026): a 1ª, fechada, é o desenho de `../poltronaReclinavel.ts`. */
import { amassado, naPegada, porAlmofada } from '../apoioDaCasaEDoHospital'
import { ACO } from '../apoioDaLoja'
import { caixa } from '../formas'
import { ASSENTO_DA_RECLINAVEL, porBracos, porGomosDoEncosto } from '../poltronaReclinavel'
import type { VersoesDesenhadas } from '.'

export const versoesDaPoltronaReclinavel = {
  // Aberta: o encosto deitado para trás e o apoio dos pés esticado na frente, preso pelas duas varetas.
  reclinada: naPegada(0.9, 1.4, (o, a, b, c) => {
    const pano = c.m.estofado
    const rugas = amassado(0.07)
    o.sombra(caixa(-a + 1, -b + 10, a - 1, b - 22, 6), 36)
    o.sombra(caixa(-a + 6, -b + 1, a - 6, -b + 28, 6), 30, 0.22, true)
    o.sombra(caixa(-a + 9, b - 16, a - 9, b - 1, 5), 18, 0.22, true)
    o.bloco(caixa(-a + 3, -b + 24, a - 3, b - 24, 3), 0, 12, pano, 1, { pincel: (_x, _y, s) => { s[3] -= 0.16 } })
    for (const x of [-9, 9]) o.bloco(caixa(x - 1, b - 25, x + 1, b - 12, 0.6), 12, 14, ACO, 3)
    porGomosDoEncosto(o, a, -b + 0.8, -b + 32, [31, 35], pano, 10)
    porAlmofada(o, caixa(-a + 11.4, -b + 29, a - 11.4, b - 21.4, 5), 12, ASSENTO_DA_RECLINAVEL, pano, 5, { camada: 3, bisel: 4, contorno: 0.36, pincel: rugas })
    porAlmofada(o, caixa(-a + 8.4, b - 18.6, a - 8.4, b - 1, 5.4), 14, 23, pano, 16, { camada: 3, bisel: 4.4, contorno: 0.36, pincel: rugas })
    porBracos(o, a, -b + 24, b - 21, pano, 20)
  }),
} as const satisfies VersoesDesenhadas
