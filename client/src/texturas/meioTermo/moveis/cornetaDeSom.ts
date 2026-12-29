/**
 * CORNETA DE SOM vista de cima (29/12/2026): a boca larga de latão virada para a frente, o tubo que afina para trás e a caixinha do som na
 * ponta, em cima de um pé. A da parede e a gasta moram em `versoes/cornetaDeSomVersoes.ts`.
 *
 * Material: nenhum.
 */
import type { Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import { GRAFITE } from './apoioDaDelegacia'
import type { Obra, Pincel } from './apoioDaLoja'
import { CHAPA, LATAO, LATAO_FUNDO, porHaste } from './apoioDaTransmissao'
import { caixa, capsula, elipse, poligono, uniao } from './formas'

/** A curva da corneta: afinada atrás, abre depressa na boca. */
const CORPO = uniao(poligono([[-3, -17], [3, -17], [4.4, -6], [8.6, 4], [19.6, 13.4], [-19.6, 13.4], [-8.6, 4], [-4.4, -6]]), capsula(0, -18, 0, -8, 3))

interface DaCorneta {
  readonly metal: Rgb
  readonly miolo: Rgb
  readonly pincel?: Pincel
}

/** A corneta sem o pé, com o meio dela em `z`. */
export function porCorneta(o: Obra, z: number, { metal, miolo, pincel }: DaCorneta): void {
  o.bloco(caixa(-6.6, -25.6, 6.6, -15.4, 1.6), z - 3, z + 5, CHAPA, 4, { camada: 3, bisel: 1.2, contorno: 0.42, pincel: (_x, y, s, _z, topo) => { if (topo && Math.abs(y + 20.4) < 0.5) s[3] -= 0.2 } })
  o.bloco(CORPO, z, z + 4, metal, 6, {
    camada: 4, bisel: 2.2, contorno: 0.44,
    pincel: (x, y, s, h, topo) => {
      const largo = 3 + Math.max(0, y + 8) * 0.62
      s[3] += 0.16 - 0.34 * Math.min(1, Math.abs(x + largo * 0.3) / largo)
      pincel?.(x, y, s, h, topo)
    },
  })
  // A boca: o aro grosso e o fundo escuro que se vê de cima, inclinado.
  o.bloco(elipse(0, 15, 21, 8.4), z + 1, z + 6, metal, 10, { camada: 5, bisel: 1.6, contorno: 0.46, pincel })
  o.chapa(elipse(0, 15.6, 17.4, 5.8), z + 6.2, miolo, 12, { camada: 5, contorno: 0.3, pincel: (x, y, s) => { s[3] += (y - 15.6) * 0.05 - Math.exp(-(x * x) / 40 - (y - 13.4) ** 2 / 8) * 0.3 } })
}

export const montarCornetaDeSom = naPegada(0.8, 1, (o) => {
  o.sombra(elipse(0, -4, 11, 11), 14)
  o.sombra(CORPO, 26, 0.2, true)
  o.bloco(elipse(0, -4, 11, 11), 0, 3, GRAFITE, 1, { bisel: 2, contorno: 0.42 })
  o.bloco(elipse(0, -4, 3, 3), 3, 22, LATAO_FUNDO, 2, { camada: 2, contorno: 0.42 })
  porHaste(o, [-7, -4], [7, -4], 1.5, 20, 3, LATAO, 3)
  porCorneta(o, 26, { metal: LATAO, miolo: LATAO_FUNDO })
})
