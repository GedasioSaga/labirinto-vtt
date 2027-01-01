/** O CADEADO dos lugares prontos: cada um mexe em várias camadas, e a presa segura o gesto inteiro, venha ele do painel Objeto ou do cartão da cidade. */
import { isLayerLocked, LAYER_LABELS } from '../../lib/layers'
import type { LayerId, MapData } from '../../types/map'
import { ehCena, temEstado, type TipoDeCena, type TipoDeLugar } from '../../types/mapa/lugares'

/** Além do Chão, que a store confere com o terreno. */
const CAMADAS_DO_LUGAR: readonly LayerId[] = ['paredes', 'salas', 'objetos']
/** Só o dieselpunk e o frostpunk têm escada: o cadeado das escadas não segura um lugar de passeio. */
const CAMADAS_COM_ESCADA: readonly LayerId[] = [...CAMADAS_DO_LUGAR, 'escadas']
/** Cada cena pronta, pelo que ela põe no mapa. A água da base de transmissão a store confere à parte. */
const CAMADAS_DA_CENA: Readonly<Record<TipoDeCena, readonly LayerId[]>> = {
  baseNoCeu: ['objetos'],
  baseDeTransmissao: ['paredes', 'portas', 'salas', 'objetos'],
  quadraDieselpunk: ['paredes', 'portas', 'salas', 'escadas', 'objetos'],
  bairroDoGerador: ['paredes', 'portas', 'salas', 'objetos'],
}
const comEscada = (tipo: TipoDeLugar | undefined): boolean => tipo !== undefined && temEstado(tipo)

/** O que a tela diz quando o cadeado segura. Sem `tipo`, os de passeio, que são os da cidade. */
export function oQuePrende(tipo?: TipoDeLugar): string {
  if (tipo === undefined || !ehCena(tipo)) return `Uma das camadas do lugar está presa pelo cadeado: Chão, Paredes, Salas${comEscada(tipo) ? ', Escadas' : ''} ou Objetos.`
  const nomes = CAMADAS_DA_CENA[tipo].map((camada) => LAYER_LABELS[camada])
  return `Uma das camadas da cena está presa pelo cadeado: ${[tipo === 'baseDeTransmissao' ? 'Chão, Água' : 'Chão', ...nomes.slice(0, -1)].join(', ')} ou ${nomes[nomes.length - 1]}.`
}

export const camadasPresas = (map: Pick<MapData, 'lockedLayers'>, tipo?: TipoDeLugar): LayerId[] => (tipo !== undefined && ehCena(tipo) ? CAMADAS_DA_CENA[tipo] : comEscada(tipo) ? CAMADAS_COM_ESCADA : CAMADAS_DO_LUGAR).filter((c) => isLayerLocked(map.lockedLayers, c))

export const PONTOS_PRESOS = 'Os pontos turísticos da cidade estão em camada presa pelo cadeado: Paredes, Salas ou Objetos. Solte a camada e tente de novo.'

/** A cidade tem ponto turístico em camada presa? Ele sai junto com ela, e por isso ela também não sai. */
export const pontosPresos = (map: Pick<MapData, 'lockedLayers' | 'lugares'>): boolean => map.lugares?.some((l) => l.daCidade === true) === true && camadasPresas(map).length > 0
