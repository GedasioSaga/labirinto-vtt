/**
 * O CLARO DA JANELA (22/12/2026, item 13): o pedaço de chão que o sol pinta atrás de cada janela. Pura: a mesma conta no
 * mestre e no jogador, cada um com as paredes que tem. VAZIA até a frente A2 encher.
 */
import type { MapData, Periodo, RegionPoint } from '../../types/map'
import type { SolDaCena } from '../sombra/sol'

export interface ClaroDaJanela {
  paredeId: string
  poligono: RegionPoint[]
  cor: number
  /** 0 a 1. */
  forca: number
}

const SEM_CLARO: readonly ClaroDaJanela[] = []

export function clarosDasJanelas(
  _map: Pick<MapData, 'walls' | 'regions' | 'grid' | 'luzViva'>,
  _periodo: Periodo,
  _sol: SolDaCena | null,
): readonly ClaroDaJanela[] {
  return SEM_CLARO
}
