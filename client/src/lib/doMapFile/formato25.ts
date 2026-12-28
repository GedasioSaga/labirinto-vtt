/**
 * O FORMATO 25 DO MAPA (28/12/2026): a época da cena (`MapData.epoca`) e as paredes de hoje dos prédios (tijolo, concreto e
 * vidro, `MATERIAIS_MODERNOS`). O app de antes não conhece nenhuma das duas: gravaria por cima sem a época e devolveria o prédio
 * à parede do jeito, sem aviso. Com o 25 ele abre só para leitura e avisa. O 23 e o 24 são de outros recursos.
 */
import type { MapData } from '../../types/map'
import { MATERIAIS_MODERNOS } from '../../types/mapa/predios'

export type MapaDoFormato25 = Pick<MapData, 'epoca' | 'regions'>

export function usaCampoDoFormato25({ epoca, regions }: MapaDoFormato25): boolean {
  return epoca !== undefined || regions.some(({ room }) => room?.predio?.material !== undefined && MATERIAIS_MODERNOS.has(room.predio.material))
}
