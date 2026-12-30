/**
 * O FORMATO 50 DO MAPA (30/12/2026): as bases no céu. A moldura da peça de Chão que flutua (`FloorPiece.flutua`), o telhado de cúpula da Sala
 * e, nos objetos das bases, os efeitos mudados e a 3ª e a 4ª cor (`Prop.efeitos`, `Prop.mobiliaCorDoCobertor`). O app de antes leria o mapa e o gravaria por cima sem nada
 * disso, sem aviso. Com o 50 ele abre só para leitura e avisa. O 48 e o 49 são de recursos que entram por outros ramos.
 */
import type { MapData } from '../../types/map'
import { ehDaBaseNoCeu } from '../mobilia/doMovelDaArteNova/ids'

export type MapaDoFormato50 = Pick<MapData, 'floor' | 'props' | 'regions'>

export const usaCampoDoFormato50 = ({ floor, props, regions }: MapaDoFormato50): boolean =>
  floor.some((peca) => peca.flutua !== undefined) ||
  props.some((p) => ehDaBaseNoCeu(p.mobilia) && (p.efeitos !== undefined || p.mobiliaCorDoCobertor !== undefined || p.mobiliaCorDoTravesseiro !== undefined)) ||
  regions.some(({ room }) => room?.modeloDoTeto === 'cupula')
