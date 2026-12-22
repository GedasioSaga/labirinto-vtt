/** PÔR UM CONJUNTO NO MAPA (22/12/2026, item 18): as peças dele em volta de cada ponto. Pura. A frente D preenche. */
import type { ConjuntoSalvo } from '../../conjuntos/conjuntosSalvos'
import type { MapData, RegionPoint } from '../../types/map'

export interface OpcoesDoPor {
  /** Graus, de 90 em 90. */
  readonly giro: number
  /** Cada cópia sai um pouco diferente da outra. */
  readonly variar: boolean
}

/** NEUTRO até a frente D ligar: o mesmo mapa, nenhuma peça. */
export function porNoMapa(map: MapData, _conjunto: ConjuntoSalvo, _pontos: readonly RegionPoint[], _opcoes: OpcoesDoPor, _novoId: () => string): { map: MapData; pecas: number } {
  return { map, pecas: 0 }
}
