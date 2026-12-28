/**
 * O FORMATO 22 DO MAPA (28/12/2026): a areia pintada no mar, a da água desenhada (`Agua.bancos`) e a do mar do fundo da cena
 * (`LadoDeFora.areia`). O app de antes leria o mapa e o gravaria por cima sem as ilhas, sem aviso. Com o 22 ele abre só para
 * leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato22 = Pick<MapData, 'aguas' | 'ladoDeFora'>

export const usaCampoDoFormato22 = (map: MapaDoFormato22): boolean => map.ladoDeFora?.areia !== undefined || (map.aguas ?? []).some((a) => a.bancos !== undefined)
