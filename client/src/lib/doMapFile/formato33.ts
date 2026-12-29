/**
 * Campos do formato 33 do `map.json` (28/12/2026): o metrô, com o mapa de dentro dele, as estações e o trem que passa direto por elas. O app de antes não conhece os
 * carros do metrô: leria o trem como torto e gravaria por cima sem ele, e sem as estações.
 */
import type { MapData } from '../../types/map'
import { linhaDaFila } from '../../regras/ferrovia/fila'

export type MapaDoFormato33 = Pick<MapData, 'trens' | 'estacoes'>

export const usaCampoDoFormato33 = ({ trens = [], estacoes }: MapaDoFormato33): boolean =>
  estacoes !== undefined || trens.some((t) => t.passaDireto !== undefined || linhaDaFila(t.vagoes) === 'metro')
