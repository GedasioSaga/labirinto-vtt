import { luzAcesaNoPeriodo, type PeriodoLido } from '../../../lib/periodo'
import type { Light, MapData } from '../../../types/map'

/** A cópia apagada de cada luz. A mesma enquanto a luz não muda: referência nova refaria o halo, e isto roda em todo passo do zoom. */
const foraDaHora = new WeakMap<Light, Light>()

/**
 * AS LUZES NA HORA DA CENA ("Acesa em", 28/12/2026): a que não acende neste período sai como a apagada na mão, sem halo e com
 * o marcador vazado, para o mestre ainda a achar no mapa. Antes, de dia, a luz só da noite seguia com o halo aceso, e o
 * painel dizia o contrário. A regra é a mesma do mapa de luz e da tela da jogadora (`luzAcesaNoPeriodo`).
 */
export function luzesDaHora(luzes: readonly Light[], cena: Pick<MapData, 'externa' | 'periodoFixo'>, sessao: PeriodoLido | null | undefined): Light[] {
  return luzes.map((luz) => {
    if (luz.apagada === true || luzAcesaNoPeriodo(luz, cena, sessao)) return luz
    const guardada = foraDaHora.get(luz)
    if (guardada !== undefined) return guardada
    const apagada: Light = { ...luz, apagada: true }
    foraDaHora.set(luz, apagada)
    return apagada
  })
}
