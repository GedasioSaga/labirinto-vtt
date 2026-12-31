/** O CADEADO dos lugares prontos: cada um mexe em várias camadas, e a presa segura o gesto inteiro, venha ele do painel Objeto ou do cartão da cidade. */
import { isLayerLocked } from '../../lib/layers'
import type { LayerId, MapData } from '../../types/map'
import { ehDoDieselpunk, type TipoDeLugar } from '../../types/mapa/lugares'

/** Além do Chão, que a store confere com o terreno. */
const CAMADAS_DO_LUGAR: readonly LayerId[] = ['paredes', 'salas', 'objetos']
/** Só a indústria tem escada: o cadeado das escadas não segura um lugar de passeio. */
const CAMADAS_DA_INDUSTRIA: readonly LayerId[] = [...CAMADAS_DO_LUGAR, 'escadas']
const daIndustria = (tipo: TipoDeLugar | undefined): boolean => tipo !== undefined && ehDoDieselpunk(tipo)

/** O que a tela diz quando o cadeado segura. Sem `tipo`, os de passeio, que são os da cidade. */
export const oQuePrende = (tipo?: TipoDeLugar): string => `Uma das camadas do lugar está presa pelo cadeado: Chão, Paredes, Salas${daIndustria(tipo) ? ', Escadas' : ''} ou Objetos.`

export const camadasPresas = (map: Pick<MapData, 'lockedLayers'>, tipo?: TipoDeLugar): LayerId[] => (daIndustria(tipo) ? CAMADAS_DA_INDUSTRIA : CAMADAS_DO_LUGAR).filter((c) => isLayerLocked(map.lockedLayers, c))

export const PONTOS_PRESOS = 'Os pontos turísticos da cidade estão em camada presa pelo cadeado: Paredes, Salas ou Objetos. Solte a camada e tente de novo.'

/** A cidade tem ponto turístico em camada presa? Ele sai junto com ela, e por isso ela também não sai. */
export const pontosPresos = (map: Pick<MapData, 'lockedLayers' | 'lugares'>): boolean => map.lugares?.some((l) => l.daCidade === true) === true && camadasPresas(map).length > 0
