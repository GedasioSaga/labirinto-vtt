import type { MapData } from '../../../types/map'
import { SEM_APARENCIA, type AparenciaDasFichas } from '../../fichas/aparenciaDasFichas'

/**
 * A APARÊNCIA DAS FICHAS no editor (22/12/2026, itens 33 e 34): a moldura e a segunda barra de cada ficha da cena, lidas do
 * mapa e da ficha do sistema. NEUTRA até a frente F (itens 33 e 34) encher: aro liso e uma barra só.
 */
export function aparenciaDasFichas(_map: MapData): AparenciaDasFichas {
  return SEM_APARENCIA
}
