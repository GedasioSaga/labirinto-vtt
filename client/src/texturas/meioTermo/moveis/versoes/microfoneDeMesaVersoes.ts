/** O outro MICROFONE DE MESA: o de haste curva, com a cabeça comprida na ponta. */
import { naPegada } from '../apoioDaCasaEDoHospital'
import { CHAPA_CLARA, furinhos, LATAO } from '../apoioDaTransmissao'
import { cadeia, elipse } from '../formas'
import { porPeDoMicrofone } from '../microfoneDeMesa'
import type { VersoesDesenhadas } from '.'

export const versoesDoMicrofoneDeMesa = {
  deHaste: naPegada(0.5, 0.5, (o) => {
    porPeDoMicrofone(o, -3)
    o.bloco(cadeia([[0, -3], [-3.6, 1.2], [-3, 5], [0, 7.6]], 1.2), 10, 12, LATAO, 6, { camada: 3, contorno: 0.42 })
    o.bloco(elipse(1.4, 8.6, 5.2, 3.8), 9, 14, CHAPA_CLARA, 8, { camada: 4, bisel: 1.6, contorno: 0.44, pincel: furinhos(2.3, 0.7) })
    o.bloco(elipse(-2.2, 7.6, 1.8, 2.8), 10, 14.4, LATAO, 10, { camada: 5, contorno: 0.42 })
  }),
} as const satisfies VersoesDesenhadas
