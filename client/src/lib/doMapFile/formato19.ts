/**
 * O FORMATO 19 DO MAPA (27/12/2026): o fundo que se mexe (`LadoDeFora.vida`) e a viagem do veículo (`TokenVehicle.viagem`). O
 * app de antes leria o mapa e o gravaria por cima sem os dois, sem aviso. Com o 19 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato19 = Pick<MapData, 'ladoDeFora' | 'tokens'>

export const usaCampoDoFormato19 = ({ ladoDeFora, tokens }: MapaDoFormato19): boolean =>
  ladoDeFora?.vida !== undefined || tokens.some(({ veiculo }) => veiculo?.viagem !== undefined)
