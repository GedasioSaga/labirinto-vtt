/**
 * OS MÓVEIS NA LEMBRANÇA (30/12/2026): o baú, a caixa e a mesa que ela viu continuam na planta apagada quando ela se afasta, no piso
 * dela e no visto de cima, pela mesma conta (`recallItems`, em `faseDosObjetosEPinos.ts`). A memória é a das construções
 * (`PlanMemory.construcoes`): zona oculta, borda do mapa e soma de duas lembranças já valem para os dois.
 *
 * Vão à parte dos objetos do recorte (`MapData.moveisLembrados`), só com a aparência: quem pergunta "ela vê este objeto agora?"
 * continua lendo `props`, e o móvel lembrado não abre, não soa e não acende.
 */
import type { MapData } from '../../types/map'
import { itemDoObjeto } from '../itemNoMapa'
import { ehConstrucao } from '../mobilia/construcoes'
import { aparenciaParaJogador } from './pecasParaJogador'

type Prop = MapData['props'][number]

/** O que a memória da planta guarda. O item do chão outro leva embora, e o fogo é só de agora: os dois ficam de fora. */
export const ficaNaLembranca = (p: Prop): boolean => ehConstrucao(p.mobilia) || (itemDoObjeto(p) === null && p.mobilia !== 'fogo' && p.mobilia !== 'muroDeFogo')

/** Em ordem de id: na ordem do mapa, o que já saiu dele iria para o fim da lista. */
export function moveisParaALembranca(lembrados: readonly Prop[]): Prop[] | undefined {
  if (lembrados.length === 0) return undefined
  return [...lembrados].sort((a, b) => (a.id < b.id ? -1 : 1)).map(aparenciaParaJogador)
}
