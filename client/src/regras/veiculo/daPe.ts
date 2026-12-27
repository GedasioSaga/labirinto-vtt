import { abismoNoPonto } from '../../lib/abismo'
import { aguaQueBarraNoPonto } from '../../lib/agua/regra'
import type { MapData, RegionPoint, Token } from '../../types/map'
import { atravessaAAgua, atravessaOBuraco } from '../movimento/jeito'

/**
 * ONDE A FICHA DÁ PÉ no piso `piso` (26/12/2026): fora da água e da lava que barram e fora do abismo. Quem nada não liga para a
 * água, e quem voa, para nada. A mesma conta de quem sai do veículo pela porta (`saida.ts`) e de quem desce dele
 * (`disembarkSpot`, `lib/gatherParty.ts`).
 */
export function ondeDaPe(map: Pick<MapData, 'aguas' | 'abismos' | 'grid' | 'props'>, piso: number, ficha: Pick<Token, 'movimento'>): (p: RegionPoint) => boolean {
  const aguaEm = aguaQueBarraNoPonto(map, piso)
  return (p) => {
    const agua = aguaEm(p)
    if (agua !== null && !atravessaAAgua(ficha, agua)) return false
    return atravessaOBuraco(ficha) || abismoNoPonto(map.abismos, piso, p) === null
  }
}
