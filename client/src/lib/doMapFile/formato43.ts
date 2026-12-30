/**
 * O FORMATO 43 DO MAPA (29/12/2026): o que o mestre escolheu nos efeitos da máquina (`Prop.efeitos`: o giro e o sentido dele, o vapor, a
 * fumaça, a faísca, a fornalha e a luz). O app de antes leria o mapa e o gravaria por cima sem as escolhas, sem aviso. Com o 43 ele abre só
 * para leitura e avisa. A máquina como nasce não tem o campo e não sobe o número. Do 39 ao 42 são de outros recursos.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato43 = Pick<MapData, 'props'>

export const usaCampoDoFormato43 = ({ props }: MapaDoFormato43): boolean => props.some((prop) => prop.efeitos !== undefined)
