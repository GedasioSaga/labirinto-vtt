/**
 * MICROFONE DE MESA visto de cima (29/12/2026): o de aro, com a cápsula presa por molas no meio do círculo de latão, inclinado para quem
 * fala, em cima de um pé redondo pesado.
 *
 * Mora em cima da mesa. Material: nenhum. O de haste comprida mora em `versoes/microfoneDeMesaVersoes.ts`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import type { Obra } from './apoioDaLoja'
import { aro, CHAPA_CLARA, furinhos, LATAO, porHaste } from './apoioDaTransmissao'
import { cadeia, elipse } from './formas'

/** O pé redondo, com o fio que sai por trás. */
export function porPeDoMicrofone(o: Obra, y: number): void {
  o.sombra(elipse(0, y, 9.4, 9.4), 12)
  o.chapa(cadeia([[3, y - 6], [8, y - 13], [11.6, y - 15.4]], 0.9), 0.6, GRAFITE, 1, { camada: 1, contorno: 0.2 })
  o.bloco(elipse(0, y, 9.4, 9.4), 0, 3, LATAO, 2, { bisel: 2, contorno: 0.42 })
  o.bloco(elipse(0, y, 5.2, 5.2), 3, 4.6, [0xa8, 0x86, 0x52], 3, { camada: 2, bisel: 1.4, contorno: 0.4 })
}

export const montarMicrofoneDeMesa = naPegada(0.5, 0.5, (o) => {
  porPeDoMicrofone(o, 3)
  o.bloco(aro(0, -1.4, 10.6, 2), 15, 18, LATAO, 6, { camada: 3, bisel: 0.9, contorno: 0.44 })
  for (const [i, ang] of [0.78, 2.36, 3.92, 5.5].entries()) {
    const [x, y] = [Math.cos(ang), Math.sin(ang)]
    porHaste(o, [x * 5.4, y * 5.4 - 1.4], [x * 9.2, y * 9.2 - 1.4], 0.55, 16, 10 + i, CHAPA_CLARA, 4)
  }
  o.bloco(elipse(0, -1.4, 6.2, 6.2), 14, 19, CHAPA_CLARA, 16, { camada: 5, bisel: 1.6, contorno: 0.44, pincel: furinhos(2.5, 0.72) })
  o.chapa(aro(0, -1.4, 6.2, 1.1), 19.2, LATAO, 18, { camada: 5, contorno: 0.24 })
})
