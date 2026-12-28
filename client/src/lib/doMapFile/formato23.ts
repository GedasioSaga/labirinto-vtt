/**
 * O FORMATO 23 DO MAPA (28/12/2026): a gente na rua, as casas pintadas de uma área (`AreaDeGente.mancha`). O app de antes leria a
 * área sem a pintura, não acharia a sala dela e gravaria o mapa sem a rua, sem aviso. Com o 23 ele abre só para leitura e avisa.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato23 = Pick<MapData, 'gente'>

export function usaCampoDoFormato23({ gente }: MapaDoFormato23): boolean {
  return (gente ?? []).some((area) => area.mancha !== undefined)
}
