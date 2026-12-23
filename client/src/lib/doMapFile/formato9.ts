/**
 * O FORMATO 9 DO MAPA (23/12/2026): o som do YouTube na sala e no objeto (`som.fonte` = `youtube:<id>`). A 0.6.59, que
 * conhece até o 8, leria a fonte como torta e gravaria por cima sem o som; com o 9 ela abre o mapa só para leitura.
 * Mapa sem som do YouTube grava como antes.
 */
import type { MapData } from '../../types/map'
import { videoDaFonte } from '../sons/youtube/refDoYoutube'

export type MapaDoFormato9 = Pick<MapData, 'props' | 'regions'>

/** O mapa usa algum campo que o app do formato 8 perderia ao gravar? */
export function usaCampoDoFormato9({ props, regions }: MapaDoFormato9): boolean {
  return [...props, ...regions].some((lugar) => videoDaFonte(lugar.som?.fonte) !== null)
}
