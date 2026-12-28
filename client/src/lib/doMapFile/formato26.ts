/**
 * O FORMATO 26 DO MAPA (28/12/2026): a época da cena (`MapData.epoca`) e as paredes de hoje dos prédios (tijolo, concreto e
 * vidro, `MATERIAIS_MODERNOS`). O app de antes não conhece nenhuma das duas: gravaria por cima sem a época e devolveria o prédio
 * à parede do jeito, sem aviso. Com o 26 ele abre só para leitura e avisa. O 24 e o 25 são de outros recursos.
 */
import type { MapData } from '../../types/map'
import { MATERIAIS_MODERNOS } from '../../types/mapa/predios'

export type MapaDoFormato26 = Pick<MapData, 'epoca' | 'regions'>

export function usaCampoDoFormato26({ epoca, regions }: MapaDoFormato26): boolean {
  return epoca !== undefined || regions.some(({ room }) => room?.predio?.material !== undefined && MATERIAIS_MODERNOS.has(room.predio.material))
}
