import type { MapData, Token } from '../../types/map'
import { ALARME, alarmeLigado, alcanceDoAlarme } from '../../regras/vida/alarme'
import { pisoDe } from '../pisos'
import type { Ponto } from './tipos'

/**
 * OS ALARMES DO MAPA (R4.3): as peças com "Este é um alarme" ligado, onde fica o meio de cada uma (`Prop.x`/`y` é o
 * meio, como na comporta) e qual o guarda escolhe. A regra do alarme e do nível é `regras/vida/alarme.ts`.
 */
export interface AlarmeNoMapa {
  readonly id: string
  readonly centro: Ponto
  readonly piso: number
  /** Até onde o toque se ouve, em casas. */
  readonly alcance: number
}

export function alarmesDoMapa(map: MapData): AlarmeNoMapa[] {
  const lista: AlarmeNoMapa[] = []
  for (const p of map.props) {
    if (!alarmeLigado(p) || !Number.isFinite(p.x) || !Number.isFinite(p.y)) continue
    lista.push({ id: p.id, centro: { x: p.x, y: p.y }, piso: pisoDe(p), alcance: alcanceDoAlarme(p) })
  }
  return lista
}

export function alarmeDoMapa(map: MapData, id: string): AlarmeNoMapa | null {
  return alarmesDoMapa(map).find((a) => a.id === id) ?? null
}

/**
 * O alarme a que o guarda corre: o mais perto em linha reta, no piso dele, a até `longeCasas`, fora dos que ele já sabe
 * que estão de corda cortada (`evitar`). O caminho de verdade é do motor de passo: sem caminho, ele desiste e corre atrás.
 */
export function alarmeMaisPerto(map: MapData, de: Token, evitar: readonly string[], longeCasas: number = ALARME.longeCasas): AlarmeNoMapa | null {
  const piso = pisoDe(de)
  let melhor: AlarmeNoMapa | null = null
  let md = longeCasas * map.grid
  for (const a of alarmesDoMapa(map)) {
    if (a.piso !== piso || evitar.includes(a.id)) continue
    const d = Math.hypot(a.centro.x - de.x, a.centro.y - de.y)
    if (d <= md) {
      md = d
      melhor = a
    }
  }
  return melhor
}
