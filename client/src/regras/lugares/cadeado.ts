/** O CADEADO dos lugares prontos: cada um mexe em quatro camadas, e a presa segura o gesto inteiro, venha ele do painel Objeto ou do cartão da cidade. */
import { isLayerLocked } from '../../lib/layers'
import type { MapData } from '../../types/map'

/** Além do Chão, que a store confere com o terreno. */
export const CAMADAS_DO_LUGAR = ['paredes', 'salas', 'objetos'] as const // as const: os ids das camadas são os do tipo delas

export const PRESO = 'Uma das camadas do lugar está presa pelo cadeado: Chão, Paredes, Salas ou Objetos.'

export const camadasPresas = (map: Pick<MapData, 'lockedLayers'>): (typeof CAMADAS_DO_LUGAR)[number][] => CAMADAS_DO_LUGAR.filter((c) => isLayerLocked(map.lockedLayers, c))

export const PONTOS_PRESOS = 'Os pontos turísticos da cidade estão em camada presa pelo cadeado: Paredes, Salas ou Objetos. Solte a camada e tente de novo.'

/** A cidade tem ponto turístico em camada presa? Ele sai junto com ela, e por isso ela também não sai. */
export const pontosPresos = (map: Pick<MapData, 'lockedLayers' | 'lugares'>): boolean => map.lugares?.some((l) => l.daCidade === true) === true && camadasPresas(map).length > 0
