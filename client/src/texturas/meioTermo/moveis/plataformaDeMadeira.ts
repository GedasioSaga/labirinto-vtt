/**
 * PLATAFORMA DE MADEIRA vista de cima (29/12/2026): o mirante da caverna e o patamar da mina. O tabuado em cima de vigas e de seis postes, com
 * o corrimão em três lados e a escada de mão que desce para baixo. Sem a escada e a quebrada moram em `versoes/plataformaDeMadeiraVersoes.ts`.
 *
 * O piso fica a `ALTO` px do chão: é dele que sai a sombra comprida que diz que ela é alta. Material: `madeira`.
 */
import { naPegada } from './apoioDaCasaEDoHospital'
import type { Obra } from './apoioDaLoja'
import { porCorda, porCravo, porPoste, porTabua, porViga } from './apoioDoSubsolo'
import type { MateriaisDoMovel } from './contexto'
import { barra, caixa, capsula, elipse } from './formas'

const MEIA = 78
/** A altura do piso e a do corrimão, em px. */
const [ALTO, CORRIMAO] = [34, 58]
const TABUAS = 9
/** As tábuas que faltam na quebrada, e a que está partida. */
const [FALTAM, PARTIDAS]: readonly (readonly number[])[] = [[5], [4, 6]]

interface DaPlataforma {
  readonly escada: boolean
  readonly quebrada?: boolean
}

export function porPlataforma(o: Obra, m: MateriaisDoMovel, { escada, quebrada = false }: DaPlataforma): void {
  // Com a escada, o piso acaba antes: os últimos 34 px da pegada são dela.
  const fim = escada ? 46 : MEIA
  const larga = (fim + MEIA) / TABUAS
  o.sombra(caixa(-MEIA, -MEIA, MEIA, fim), ALTO, 0.3, true)
  for (const x of [-70, 0, 70]) {
    for (const y of [-70, fim - 8]) {
      o.sombra(elipse(x, y, 5, 5), ALTO, 0.2)
      porPoste(o, x, y, 5.4, [0, ALTO - 6], m.madeira, 2, 1)
    }
    porViga(o, [x, -MEIA + 2], [x, fim - 2], 9, [ALTO - 8, ALTO], m.madeira, 6 + x, { camada: 1, tom: -0.16 })
  }
  for (let i = 0; i < TABUAS; i += 1) {
    if (quebrada && FALTAM.includes(i)) continue
    const y = -MEIA + (i + 0.5) * larga
    const torto = ((i * 5) % 3) - 1
    if (quebrada && PARTIDAS.includes(i)) {
      porTabua(o, [-MEIA, y], [-14 + i * 3, y + 1], larga - 1.6, ALTO, m.madeira, 20 + i * 3, { camada: 2, partida: 'fim' })
      porTabua(o, [20 + i * 2, y - 1], [MEIA - 2, y], larga - 1.6, ALTO, m.madeira, 21 + i * 3, { camada: 2, partida: 'comeco' })
      continue
    }
    porTabua(o, [-MEIA + Math.max(0, torto) * 2, y + torto * 0.5], [MEIA - Math.max(0, -torto) * 3, y - torto * 0.4], larga - 1.4, ALTO, m.madeira, 20 + i * 3, { camada: 2 })
    porCravo(o, 0, y - larga * 0.2, ALTO + 3, 60, 3)
    porCravo(o, 0, y + larga * 0.2, ALTO + 3, 60, 3)
  }
  const cantos = [[-74, -74], [0, -74], [74, -74], [-74, fim - 4], [74, fim - 4]] as const
  for (const [i, [x, y]] of cantos.entries()) porPoste(o, x, y, 4.2, [ALTO + 3, CORRIMAO], m.madeira, 70 + i, 4)
  const ripas = [[[-78, -74], [78, -74]], [[-74, -78], [-74, fim]], [[74, -78], [74, fim]]] as const
  for (const [i, [a, b]] of ripas.entries()) {
    o.sombra(barra(a[0], a[1], b[0], b[1], 4), CORRIMAO, 0.16, true)
    porViga(o, a, b, 5, [CORRIMAO, CORRIMAO + 4], m.madeira, 80 + i, { camada: 5, tom: 0.08, ...(quebrada && i === 2 ? { partida: 'fim' as const } : {}) })
  }
  for (const [x, y] of cantos) porCorda(o, [[x - 5, y - 4], [x + 5, y + 4]], 1.3, CORRIMAO + 4, 90, 6)
  if (!escada) return
  // A escada: os dois banzos descem do piso ao chão, e os degraus vão ficando menores para baixo.
  const [topo, pe] = [fim - 4, 82]
  o.sombra(caixa(-15, topo, 15, pe), 12, 0.2)
  const degraus = 6
  for (let i = 0; i < degraus; i += 1) {
    const t = (i + 0.6) / degraus
    const z = (ALTO + 2) * (1 - t)
    const y = topo + (pe - topo) * t
    o.bloco(capsula(-12, y, 12, y, 2), z, z + 2.4, m.madeira, 100 + i, { camada: 6, bisel: 1.1, contorno: 0.46 })
  }
  for (const [i, x] of [-13, 13].entries()) {
    for (let k = 0; k < 14; k += 1) {
      const [t0, t1] = [k / 14, (k + 1) / 14]
      const y = (t: number): number => topo - 6 + (pe - topo + 6) * t
      o.chapa(capsula(x, y(t0), x, y(t1), 2.6), (ALTO + 7) * (1 - t0), m.madeira, 110 + i, { camada: 7, bisel: 1.2, contorno: 0.34, eixo: Math.PI / 2 })
    }
  }
}

export const montarPlataformaDeMadeira = naPegada(3, 3, (o, _a, _b, { m }) => porPlataforma(o, m, { escada: true }))
export const montarPlataformaSemEscada = naPegada(3, 3, (o, _a, _b, { m }) => porPlataforma(o, m, { escada: false }))
export const montarPlataformaQuebrada = naPegada(3, 3, (o, _a, _b, { m }) => porPlataforma(o, m, { escada: true, quebrada: true }))
