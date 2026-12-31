/**
 * O FORMATO 78 DO MAPA (31/12/2026): as árvores e as pedras do relevo com a régua delas (`CaraDoRelevo.arvores` e `pedras`). O app de antes leria
 * sem elas, com tudo pelo mato, e gravaria por cima, sem aviso. Com o 78 ele abre só para leitura e avisa. Mapa sem nenhuma grava igual ao que era.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato78 = Pick<MapData, 'alturas'>

export const usaCampoDoFormato78 = ({ alturas = [] }: MapaDoFormato78): boolean => alturas.some(({ cara }) => cara.arvores !== undefined || cara.pedras !== undefined)
