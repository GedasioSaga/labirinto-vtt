/**
 * O FORMATO 56 DO MAPA (30/12/2026): a forma do telhado da Sala (`RoomMeta.telhado`, `types/mapa/telhados.ts`), com os
 * enfeites dela. O app de antes leria o mapa e o gravaria por cima sem a forma, sem aviso. Com o 56 ele abre só para
 * leitura e avisa. Mapa em que nenhuma sala usa o campo segue com o número de antes.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato56 = Pick<MapData, 'regions'>

export const usaCampoDoFormato56 = ({ regions }: MapaDoFormato56): boolean => regions.some(({ room }) => room?.telhado !== undefined)
