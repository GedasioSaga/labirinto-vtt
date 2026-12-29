/**
 * O FORMATO 34 DO MAPA (28/12/2026): a fechadura que chama o minigame quando a ficha encosta na porta (`Fechadura.chamaAoEncostar`). O
 * app de antes leria o mapa e o gravaria por cima sem a opção. Com o 34 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato34 = Pick<MapData, 'walls'>

export const usaCampoDoFormato34 = ({ walls }: MapaDoFormato34): boolean => walls.some(({ door }) => door?.fechadura?.chamaAoEncostar !== undefined)
