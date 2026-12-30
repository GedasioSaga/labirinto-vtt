/**
 * O FORMATO 50 DO MAPA (30/12/2026): as bases no céu. A moldura da peça de Chão que flutua (`FloorPiece.flutua`), o telhado de cúpula da Sala
 * e o que o mestre mudou na água e na nuvem dos objetos do céu (`Prop.efeitos`). O app de antes leria o mapa e o gravaria por cima sem nada
 * disso, sem aviso. Com o 50 ele abre só para leitura e avisa. O 48 e o 49 são de recursos que entram por outros ramos.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato50 = Pick<MapData, 'floor' | 'props' | 'regions'>

export const usaCampoDoFormato50 = ({ floor, props, regions }: MapaDoFormato50): boolean =>
  floor.some((peca) => peca.flutua !== undefined) ||
  props.some(({ efeitos }) => efeitos?.agua !== undefined || efeitos?.nuvem !== undefined) ||
  regions.some(({ room }) => room?.modeloDoTeto === 'cupula')
