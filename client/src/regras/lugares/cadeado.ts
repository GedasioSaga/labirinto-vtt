/** O CADEADO dos lugares prontos: cada um mexe em quatro camadas, e a presa segura o gesto inteiro, venha ele do painel Objeto ou do cartão da cidade. */
import { isLayerLocked } from '../../lib/layers'
import type { MapData } from '../../types/map'

/** Além do Chão, que a store confere com o terreno. */
export const CAMADAS_DO_LUGAR = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

export const PRESO = 'Uma das camadas do lugar está presa pelo cadeado: Chão, Paredes, Salas ou Objetos.'

export const camadasPresas = (map: Pick<MapData, 'lockedLayers'>): (typeof CAMADAS_DO_LUGAR)[number][] => CAMADAS_DO_LUGAR.filter((c) => isLayerLocked(map.lockedLayers, c))
