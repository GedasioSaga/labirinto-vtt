/**
 * OS MÓVEIS NA LEMBRANÇA (30/12/2026): o baú, a caixa e a mesa que ela viu continuam na planta apagada quando ela se afasta, no piso
 * dela e no visto de cima, pela mesma conta (`recallItems`, em `faseDosObjetosEPinos.ts`). A memória é a das construções
 * (`PlanMemory.construcoes`): zona oculta, borda do mapa e soma de duas lembranças já valem para os dois.
 *
 * Vão à parte dos objetos do recorte (`MapData.moveisLembrados`), só com a aparência: quem pergunta "ela vê este objeto agora?"
 * continua lendo `props`, e o móvel lembrado não abre, não soa e não acende.
 *
 * NA MESA GUARDADA vão só o id e a cara de cada um (`moveisDaMesa`); ao reabrir volta o que segue igual no mapa (`moveisQueFicaram`).
 */
import type { MapData } from '../../types/map'
import { itemDoObjeto } from '../itemNoMapa'
import { hashEstavel } from '../itens/conversao/comum'
import { ehConstrucao } from '../mobilia/construcoes'
import { aparenciaParaJogador } from './pecasParaJogador'

type Prop = MapData['props'][number]

/** O fogo apaga e o que passa no céu já passou: lembrados, ficariam parados na planta. */
const SO_DE_AGORA: ReadonlySet<Prop['mobilia']> = new Set(['fogo', 'muroDeFogo', 'nuvemSolta', 'passarosLonge'])

/** O que a memória da planta guarda. O item do chão outro leva embora, e o fogo, a nuvem e os pássaros são só de agora: ficam de fora. */
export const ficaNaLembranca = (p: Prop): boolean => ehConstrucao(p.mobilia) || (itemDoObjeto(p) === null && !SO_DE_AGORA.has(p.mobilia))

/** Em ordem de id: na ordem do mapa, o que já saiu dele iria para o fim da lista. */
export function moveisParaALembranca(lembrados: readonly Prop[]): Prop[] | undefined {
  if (lembrados.length === 0) return undefined
  return [...lembrados].sort((a, b) => (a.id < b.id ? -1 : 1)).map(aparenciaParaJogador)
}

const caras = new WeakMap<Prop, string>()

/** O lugar e a aparência dele num texto curto. Qualquer diferença que ela notaria dá outro. */
function caraDoMovel(p: Prop): string {
  const pronta = caras.get(p)
  if (pronta !== undefined) return pronta
  const cara = hashEstavel(JSON.stringify(aparenciaParaJogador(p)))
  caras.set(p, cara)
  return cara
}

/** Os que ela lembra, como a mesa os guarda: o id e a cara. */
export const moveisDaMesa = (lembrados: Iterable<Prop>): [string, string][] => [...lembrados].map((p) => [p.id, caraDoMovel(p)])

/** Os da mesa guardada que o mapa ainda tem como ela os viu. O que mudou desde então não volta: ela não viu como ficou. */
export const moveisQueFicaram = (props: readonly Prop[], guardados: ReadonlyMap<string, string>): Map<string, Prop> =>
  new Map(props.flatMap((p): [string, Prop][] => (guardados.has(p.id) && ficaNaLembranca(p) && guardados.get(p.id) === caraDoMovel(p) ? [[p.id, p]] : [])))
