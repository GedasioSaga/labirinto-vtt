/**
 * O TETO DOS MONUMENTOS NO RECORTE (P57): cada corpo de um prédio da capital fecha o que está debaixo dele como o teto de uma sala, e todos
 * os do mesmo prédio abrem juntos quando um olho dela está lá dentro. Puro.
 */
import { dentroDoPredio, prediosDoMapa, type PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import type { MapData, RegionPoint } from '../../types/map'
import { NESTING_TOLERANCE } from '../roomNesting'
import { boxOf, type ClosedRoof } from './caixas'

const NENHUM: readonly ClosedRoof[] = []
const prontos = new WeakMap<readonly PredioDaObra[], readonly ClosedRoof[]>()

export function tetosDosMonumentos(map: Pick<MapData, 'grid' | 'cidade'>): readonly ClosedRoof[] {
  if (map.cidade === undefined) return NENHUM
  const predios = prediosDoMapa(map)
  if (predios.length === 0) return NENHUM
  const antes = prontos.get(predios)
  if (antes !== undefined) return antes
  const tetos = predios.flatMap((predio, i) => predio.contornos.flatMap((contorno, k): ClosedRoof[] => {
    const box = boxOf(contorno)
    if (box === null) return []
    const { minX, minY, maxX, maxY } = box
    return [{ id: `monumento:${i}:${k}`, points: [...contorno], broken: false, predio, minX: minX - NESTING_TOLERANCE, minY: minY - NESTING_TOLERANCE, maxX: maxX + NESTING_TOLERANCE, maxY: maxY + NESTING_TOLERANCE }]
  }))
  prontos.set(predios, tetos)
  return tetos
}

export const olhosDentroDe = (predio: PredioDaObra, olhos: readonly RegionPoint[]): boolean => olhos.some((o) => dentroDoPredio(predio, o))
