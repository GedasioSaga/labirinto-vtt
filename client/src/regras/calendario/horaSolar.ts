/** O CÉU DE UMA CENA (22/12/2026, item 44): a hora solar, os pesos do período e a lua. Pura. NEUTRO até a frente H2 encher. */
import type { MapData } from '../../types/map'
import type { CeuDaHora, HoraDoSol } from './tipos'

/** `null` = a hora não manda nesta cena (interior, período fixo, sem calendário), e vale o período, como antes. */
export function ceuDaCena(_map: Pick<MapData, 'externa' | 'periodoFixo'>, _hora: HoraDoSol | null): CeuDaHora | null {
  return null
}
