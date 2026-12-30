/**
 * Campos do formato 48 do `map.json` (30/12/2026): a cidade com mar. O app de antes leria o mar sem a terra (`Agua.ilhas`), a ponte
 * como rua por cima da água (`FloorPiece.obra`), jogaria fora o armazém (o telhado que ele não conhece) e gravaria por cima. O estilo
 * das casas e os moinhos, idem.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato48 = Pick<MapData, 'cidade' | 'floor' | 'aguas'>

/** Os telhados do formato 44 para trás. */
const TELHADOS_DE_ANTES = 12

export const usaCampoDoFormato48 = ({ cidade, floor, aguas }: MapaDoFormato48): boolean =>
  (aguas ?? []).some((agua) => agua.ilhas !== undefined)
  || floor.some((peca) => peca.obra !== undefined)
  || cidade?.mar !== undefined
  || cidade?.pronta?.escolhas.tipo !== undefined
  || cidade?.estilo !== undefined
  || cidade?.moinhos !== undefined
  || cidade?.pronta?.escolhas.estilo !== undefined
  || cidade?.pronta?.escolhas.moinhos !== undefined
  || (cidade?.casas ?? []).some((casa) => casa[4] >= TELHADOS_DE_ANTES)
  || (cidade?.abertas ?? []).some((aberta) => aberta.c[4] >= TELHADOS_DE_ANTES)
