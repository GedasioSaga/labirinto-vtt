/** O CONE DE LUZ (22/12/2026, item 11): o pedaço que a luz com forma acende. Pura. NEUTRO até a frente A2 encher. */
import type { RegionPoint } from '../../types/map'
import type { FormaDaLuz } from '../../types/mapa/luzViva'

export interface LuzComForma {
  x: number
  y: number
  radius: number
  forma?: FormaDaLuz
}

/** O pedaço de `poligono` (a visibilidade da luz) que o cone acende. Sem cone, a MESMA referência. */
export function areaDaLuz(_luz: LuzComForma, poligono: RegionPoint[]): RegionPoint[] {
  return poligono
}

/** O ponto está dentro do cone? Sem cone, `true`. Não olha parede nem raio. */
export function dentroDoCone(_luz: LuzComForma, _ponto: RegionPoint): boolean {
  return true
}
