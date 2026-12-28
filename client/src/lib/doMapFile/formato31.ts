/**
 * O FORMATO 31 DO MAPA (28/12/2026): o trem que avisa quem está no trilho (`Trem.aviso`). O app de antes leria o mapa e o gravaria por
 * cima sem o aviso. Com o 31 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato31 = Pick<MapData, 'trens'>

export const usaCampoDoFormato31 = ({ trens }: MapaDoFormato31): boolean => (trens ?? []).some((t) => t.aviso !== undefined)
