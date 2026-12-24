import type { LigaCena } from '../../lib/preparo/tipos'
import { cenaDoLink, lerTodosOsMapas, type MapaNoCatalogo } from './catalogo'

/**
 * OS MAPAS LIGADOS QUE AINDA ABREM (24/12/2026): Jogar e Pôr no mapa conferem no
 * disco antes de ir. Ligação para mapa ou cena apagados, ou para um arquivo
 * danificado, não serve: os dois passam para a próxima e, sem nenhuma, perguntam
 * qual mapa e dizem por quê.
 */
export interface CenasQueAbrem {
  readonly cenas: readonly LigaCena[]
  /** Por que a pergunta "qual mapa?" aparece; `null` = há cena que abre. */
  readonly porQue: string | null
}

type Situacao = 'abre' | 'danificado' | 'sumiu'

function situacaoDe(cena: LigaCena, mapas: ReadonlyMap<string, MapaNoCatalogo>): Situacao {
  const mapa = mapas.get(cena.chave)
  if (mapa === undefined) return 'sumiu'
  if (!mapa.abriu) return 'danificado'
  return cenaDoLink(mapa.cenas, cena.sceneId) === undefined ? 'sumiu' : 'abre'
}

export async function cenasQueAbrem(ligadas: readonly LigaCena[]): Promise<CenasQueAbrem> {
  if (ligadas.length === 0) return { cenas: [], porQue: 'Esta sessão ainda não tem mapa.' }
  const mapas = await lerTodosOsMapas()
  const situacoes = ligadas.map((cena) => situacaoDe(cena, mapas))
  const cenas = ligadas.filter((_, indice) => situacoes[indice] === 'abre')
  if (cenas.length > 0) return { cenas, porQue: null }
  return { cenas, porQue: situacoes.includes('danificado') ? 'O arquivo do mapa ligado a esta sessão está danificado e não abre.' : 'O mapa ligado a esta sessão não existe mais.' }
}
