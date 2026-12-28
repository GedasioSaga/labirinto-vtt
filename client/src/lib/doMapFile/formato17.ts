/**
 * O FORMATO 17 DO MAPA (27/12/2026): o eco do mecanismo na alavanca ou no objeto que se aciona (`Prop.eco`, `Pin.eco`). O app de
 * antes leria o mapa e o gravaria por cima sem o eco, sem aviso. Com o 17 ele abre só para leitura e avisa.
 */
import { usaEco } from '../../regras/ecoDoMecanismo'
import type { MapData } from '../../types/map'

export type MapaDoFormato17 = Pick<MapData, 'props' | 'pins'>

export const usaCampoDoFormato17 = (map: MapaDoFormato17): boolean => usaEco(map)
