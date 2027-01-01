/** O QUE O CADEADO SEGURA NA TROCA DA CAVERNA: o lugar de cada parte trancada, com as colunas de rocha dela, e a água e as peças que estão ali dentro. Pura. */
import type { MapData } from '../../../types/map'
import type { CavernaDoMapa } from '../../../types/mapa/caverna'
import type { CelulasNaCaixa } from '../../formaDoTraco/voltas'
import { ROCHA, celulaEm, lerBlocos } from '../malha'
import { cavernaDoPiso } from '../noMapa'
import { celulasDe, cercadas } from '../partes/celulas'
import { dentroDe, oQueVaiJunto } from '../partes/dentro'

export interface Seguro {
  readonly aguas: ReadonlySet<string>
  readonly pecas: ReadonlySet<string>
}
export const NADA_SEGURO: Seguro = { aguas: new Set(), pecas: new Set() }

/** O lugar de cada parte trancada: o que ela abriu e a rocha que ela cerca. */
export function lugaresSeguros({ partes = [], blocos }: Pick<CavernaDoMapa, 'partes' | 'blocos'>): CelulasNaCaixa[] {
  const leitura = lerBlocos(blocos)
  return partes.filter((p) => p.trancada === true).map((p) => {
    const [c, meio] = [celulasDe(p), cercadas(celulasDe(p))]
    return { ...c, dentro: c.dentro.map((v, q) => (v === 1 || (meio.dentro[q] === 1 && celulaEm(leitura, c.i0 + (q % c.L), c.j0 + Math.floor(q / c.L)) === ROCHA) ? 1 : 0)) }
  })
}

export function oQueOCadeadoSegura(map: MapData, piso: number): Seguro {
  const caverna = cavernaDoPiso(map, piso)
  const lugares = caverna === undefined ? [] : lugaresSeguros(caverna)
  if (caverna === undefined || lugares.length === 0) return NADA_SEGURO
  const { grade, pronta } = caverna
  const [aqui, daPronta] = [dentroDe(lugares), new Set(pronta?.pecas)]
  return {
    aguas: oQueVaiJunto(map, piso, grade, lugares).aguas,
    pecas: new Set(map.props.filter((p) => daPronta.has(p.id) && aqui([p.x / grade, p.y / grade])).map((p) => p.id)),
  }
}
