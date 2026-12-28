/**
 * Campos do formato 33 do `map.json` (28/12/2026): o metrô. O app de antes não conhece os carros dele: leria o trem como torto e gravaria
 * por cima sem ele.
 */
import type { MapData } from '../../types/map'
import { linhaDaFila } from '../../regras/ferrovia/fila'

export type MapaDoFormato33 = Pick<MapData, 'trens'>

export const usaCampoDoFormato33 = ({ trens = [] }: MapaDoFormato33): boolean => trens.some((t) => linhaDaFila(t.vagoes) === 'metro')
