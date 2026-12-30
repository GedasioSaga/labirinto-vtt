import type { MapData } from '../../types/map'

/**
 * O FORMATO 52 DO MAPA (as ilhas e as luzes da cidade, 30/12/2026): as janelas e lanternas acesas (`cidade.luzes`), a mesma escolha na
 * cidade que nasceu do botão, e o que cada ilha é para o cartão dela (`cidade.mar.terras`). O app de antes gravaria por cima sem elas; com
 * o 52 ele abre só para leitura.
 */
export type MapaDoFormato52 = Pick<MapData, 'cidade'>

export const usaCampoDoFormato52 = ({ cidade }: MapaDoFormato52): boolean => cidade?.luzes !== undefined || cidade?.pronta?.escolhas.luzes !== undefined || cidade?.mar?.terras !== undefined
