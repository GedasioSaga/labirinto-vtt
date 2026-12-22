/**
 * AS PEÇAS DAS BORDAS VIVAS (22/12/2026, itens 6 e 7): capim, pedra, folha e sujeira que nascem na beira dos chãos, na água
 * e no pé da parede. Pura. VAZIA até a frente B encher.
 */
import type { MapData } from '../../types/map'
import type { BlocoDeBordas } from '../../types/mapa/bordas'

/** O que a conta olha. Objetos e carimbos ficam de fora: arrastar móvel não pode refazer o mato. */
export type MapaDasBordas = Pick<MapData, 'id' | 'width' | 'height' | 'grid' | 'bordas' | 'floor' | 'texturas' | 'regions' | 'drawings' | 'walls' | 'aguas' | 'stairs' | 'penhascos'>

/** Os tipos de peça. A ORDEM é o número gravado no bloco: só acrescentar no fim, até 32. */
export const TIPOS_DE_PECA = ['capim', 'capim-seco', 'flor', 'junco', 'samambaia', 'folha', 'galho', 'seixo', 'pedra', 'pedra-com-neve', 'concha', 'musgo', 'poeira', 'entulho', 'palha', 'ferrugem', 'teia', 'neve'] as const
export type TipoDePeca = (typeof TIPOS_DE_PECA)[number]

export interface PecaDaBorda {
  tipo: TipoDePeca
  /** Centro, em px de mundo. */
  x: number
  y: number
  /** Radianos, em 16 passos. */
  giro: number
  /** Multiplica o tamanho do tipo: 0,6 a 1,4, em 8 passos. */
  escala: number
  /** 0 a 7: qual desenho do tipo. */
  variante: number
}

/** Lado do bloco, em casas. */
export const CASAS_DO_BLOCO = 8

/** As peças do piso, em blocos. Mesmas referências = o mesmo resultado, sem conta. */
export function pecasDasBordas(_map: MapaDasBordas): readonly BlocoDeBordas[] {
  return []
}

/** Lê um bloco. Torto = lista vazia. */
export function lerBloco(_bloco: BlocoDeBordas, _grid: number): readonly PecaDaBorda[] {
  return []
}
