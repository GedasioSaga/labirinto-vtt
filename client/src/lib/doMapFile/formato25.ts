/**
 * O FORMATO 25 DO MAPA (28/12/2026): as falas do guarda (`Token.vida.falas`). O app de antes leria o mapa e o gravaria por cima
 * sem as frases do mestre, sem aviso. Com o 25 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato25 = Pick<MapData, 'tokens'>

export const usaCampoDoFormato25 = (map: MapaDoFormato25): boolean => map.tokens.some((t) => t.vida?.falas !== undefined)
