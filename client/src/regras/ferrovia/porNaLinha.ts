/** PÔR O TREM NA LINHA (28/12/2026): onde ele fica com a frente perto do clique, ou por que não cabe. */
import type { MapData, RegionPoint } from '../../types/map'
import type { Trem, Vagao } from '../../types/mapa/trens'
import { cabeNaLinha, linhaQueOTremPede, posicionar, sDentroDaLinha } from './composicao'
import { maisPerto } from './linha'
import { tremDoMapa } from './naCena'
import { daquiDoPercurso, percursoDoTrem } from './percurso'

export type LugarParaOTrem =
  | { tipo: 'cabe'; onde: Pick<Trem, 'trilho' | 'pos' | 'sentido'> }
  /** `casas`: o tanto de linha que ele pede. */
  | { tipo: 'curta'; casas: number }
  | { tipo: 'ocupada' }
  /** Metrô, mina ou linha apagada. */
  | { tipo: 'outra-linha' }

const LINHA_DE_OUTRO: LugarParaOTrem = { tipo: 'outra-linha' }

/** `menos`: o próprio trem, quando ele muda de lugar. */
export function lugarParaOTrem(map: MapData, trilho: string, ponto: RegionPoint, vagoes: readonly Vagao[], menos?: string): LugarParaOTrem {
  const { trilhos, grid } = map
  const percurso = percursoDoTrem(trilhos, trilho, grid)
  if (trilhos === undefined || percurso === null) return LINHA_DE_OUTRO
  if (!cabeNaLinha(percurso, vagoes, grid)) return { tipo: 'curta', casas: Math.ceil(linhaQueOTremPede(vagoes, percurso.bitola, percurso.linha.fechada)) }
  const s = sDentroDaLinha(percurso, vagoes, maisPerto(percurso.linha, ponto)?.s ?? 0, 1, grid)
  const novos = posicionar(percurso, vagoes, s, 1, grid)
  const outros = (map.trens ?? []).filter((t) => t.id !== menos).flatMap((t) => tremDoMapa(map, t)?.carros ?? [])
  if (novos.some((a) => outros.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < (a.largura + b.largura) / 2))) return { tipo: 'ocupada' }
  const onde = daquiDoPercurso(percurso, trilhos, s, 1, grid)
  return onde === null ? LINHA_DE_OUTRO : { tipo: 'cabe', onde }
}
