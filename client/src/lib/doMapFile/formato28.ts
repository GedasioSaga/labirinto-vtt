/**
 * O FORMATO 28 DO MAPA (28/12/2026): o tempo aceso, a força da luz e o volume que o mestre escolheu no pórtico detector
 * (`Prop.detector`). O app de antes leria o mapa e o gravaria por cima sem as escolhas, sem aviso. Com o 28 ele abre só para leitura
 * e avisa. O pórtico sem escolha, ligado ou não, é só um móvel com versão e não sobe o número. O 27 é de outro recurso.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato28 = Pick<MapData, 'props'>

export const usaCampoDoFormato28 = ({ props }: MapaDoFormato28): boolean => props.some((prop) => prop.detector !== undefined)
