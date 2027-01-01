/**
 * O CANHÃO QUE ESTÁ EM CIMA DA MURALHA: o telhado e o muro da cidade cobrem os móveis, e este se desenha por cima deles. Conta do mesmo jeito
 * para o mestre, pelas peças da muralha, e para a jogadora, só pelas que ela conhece. Puro.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData, Prop } from '../../types/map'
import type { PecaDoMuro } from '../../types/mapa/cidade'
import { TORRE } from './modelos'

export const PECA_DO_CANHAO = 'canhaoDeMuralha'
type Mapa = Pick<MapData, 'grid' | 'cidade' | 'casasVistas' | 'gradeDasCasas'>
const NENHUM: readonly Prop[] = []

function noMuro([tipo, x, y, giro, comprimento, largura]: PecaDoMuro, px: number, py: number): boolean {
  const [dx, dy] = [px - x, py - y]
  if (tipo === TORRE) return dx * dx + dy * dy <= (Math.max(comprimento, largura) / 2) ** 2
  const [cos, sen] = [Math.cos(giro), Math.sin(giro)]
  return Math.abs(dx * cos + dy * sen) <= comprimento / 2 && Math.abs(dy * cos - dx * sen) <= largura / 2
}

/** Os de `props` que estão em cima de uma muralha deste mapa. */
export function canhoesEmCimaDoMuro({ grid, cidade, casasVistas = [], gradeDasCasas }: Mapa, props: readonly Prop[]): readonly Prop[] {
  const canhoes = props.filter((p) => p.mobilia === PECA_DO_CANHAO && pisoDe(p) === 0)
  if (canhoes.length === 0) return NENHUM
  const pecas = cidade !== undefined ? (cidade.muralhas ?? []).flatMap((m) => m.pecas) : casasVistas.flatMap(({ c: [x, y, giro], m }): PecaDoMuro[] => (m === undefined ? [] : [[m[0], x, y, giro, m[1], m[2]]]))
  const grade = cidade?.grade ?? gradeDasCasas ?? grid
  return canhoes.filter((p) => pecas.some((peca) => noMuro(peca, p.x / grade, p.y / grade)))
}
