/**
 * CAPACETE DE MINEIRO visto de cima (29/12/2026): a cuia de couro duro com a crista, a aba e a vela presa num torrão de barro na testa.
 * O de lampião e o largado com a picareta moram em `versoes/capaceteDeMineiroVersoes.ts`. Material: `couro`.
 */
import { misturar, type Rgb } from '../../ruido'
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { LATAO } from './apoioDaTransmissao'
import { BREU, CHAMA, FERRO, OSSO, porPoste, porViga } from './apoioDoSubsolo'
import type { MateriaisDoMovel } from './contexto'
import { capsula, elipse, poligono } from './formas'
import { ruido, type MaterialDaPeca } from './motor'
import { alturas } from './pilhaDeFatias'

const BARRO: Rgb = [0xa0, 0x84, 0x66]
const CABO: MaterialDaPeca = { classe: 'madeira', rgb: [0xa8, 0x82, 0x56] }

/** O capacete com o meio em (0, 0) e a testa para baixo. */
export function porCapacete(o: Obra, m: MateriaisDoMovel, frente: 'vela' | 'lampiao'): void {
  const { rgb } = m.couro
  o.sombra(elipse(0, 0, 14, 15), 7)
  o.bloco(elipse(0, 0.6, 14.4, 15.4), 0, 2, misturar(rgb, BREU, 0.16), 2, { camada: 1, bisel: 1, contorno: 0.48 })
  for (const z of alturas(2, 12, 0.9)) {
    const r = Math.sqrt(Math.max(0, 1 - ((z - 2) / 10.4) ** 2))
    o.chapa(elipse(0, 0, 11.4 * r, 12.6 * r), z, rgb, 4, { camada: 2, bisel: 0, contorno: z === 2 ? 0.4 : 0, pincel: (x, y, s) => { s[3] = 0.1 - (x * 0.5 + y * 0.42) * 0.028 + ruido(x * 0.4, y * 0.4) * 0.12 + (z - 7) * 0.012 } })
  }
  // A crista de couro costurada, de trás para a testa.
  o.bloco(capsula(0, -9.4, 0, 8, 1.7), 11, 13, misturar(rgb, BREU, 0.12), 6, { camada: 3, bisel: 1, contorno: 0.42 })
  if (frente === 'vela') {
    o.bloco(elipse(0, 9.6, 4.6, 3.8), 7, 11, BARRO, 8, { camada: 3, bisel: 1.6, contorno: 0.44 })
    o.bloco(elipse(0, 9.6, 2.3, 2.3), 11, 18, OSSO, 10, { camada: 4, bisel: 0.8, contorno: 0.42 })
    o.chapa(poligono([[0, 6.6], [1.7, 9.4], [0.9, 11.4], [-0.9, 11.4], [-1.7, 9.4]]), 20, CHAMA, 12, { camada: 5, contorno: 0.24 })
    return
  }
  o.bloco(elipse(0, 10, 5.2, 4.6), 6, 12, LATAO, 8, { camada: 4, bisel: 1.6, contorno: 0.48 })
  o.bloco(elipse(0, 12, 3.4, 2.6), 11, 13, CHAMA, 10, { camada: 5, bisel: 0.8, contorno: 0.36 })
}

export const montarCapaceteDeMineiro = naPegada(0.6, 0.6, (o, _a, _b, { m }) => porCapacete(o, m, 'vela'))
export const montarCapaceteComLampiao = naPegada(0.6, 0.6, (o, _a, _b, { m }) => porCapacete(o, m, 'lampiao'))

/** O capacete largado com a picareta por baixo. Pegada de 1,2 x 0,8 casa. */
export const montarCapaceteComPicareta = naPegada(1.2, 0.8, (o, _a, _b, { m }) => {
  const p = o.em(0, 3, -0.16)
  p.sombra(capsula(-30, 0, 26, 0, 2.4), 4)
  porViga(p, [-30, 0], [24, 0], 4.6, [1, 5], CABO, 20, { camada: 1 })
  p.sombra(capsula(22, -17, 22, 17, 2.4), 6)
  p.bloco(poligono([[20, -9], [24, -19], [26.4, -9], [27.4, 0], [26, 9], [22, 19], [20, 9], [19, 0]]), 4, 9, FERRO, 24, { camada: 2, bisel: 1.6, contorno: 0.48 })
  porPoste(p, 23, 0, 2, [9, 10.5], CABO, 26, 3)
  porCapacete(o.em(-9, -2, 0.5), m, 'vela')
})
