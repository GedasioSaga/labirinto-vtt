import { adiarAlarme, type AlarmeDaCena } from '../../regras/vida/alarme'
import type { FichaComVida } from './fichas'
import { adiarFicha } from './guarda'
import type { LutaDaCena } from './luta'
import type { Figurante } from './tipos'

/** O estado da vida que conta no relógio dos NPCs (o que a pausa empurra). */
export interface VidaQueAdia {
  gente: ReadonlyMap<string, readonly Figurante[]>
  fichas: ReadonlyMap<string, FichaComVida>
  alarmes: ReadonlyMap<string, AlarmeDaCena>
  lutas: ReadonlyMap<string, LutaDaCena>
}

/**
 * Ao retomar da pausa, as esperas andam junto com o tempo pausado (como as da rotina). R4.4, OS DOIS RELÓGIOS: o dos
 * NPCs parou (`agoraDosNpcs`), então tudo o que conta nele anda o tempo pausado: as fases do guarda, a folga, o
 * alarme tocando, o nível da cena e a luta. O relógio da mesa (o mestre, os jogadores, a batalha) nunca parou.
 */
export function adiarAVida(s: VidaQueAdia, ms: number): { gente: Map<string, readonly Figurante[]>; fichas: Map<string, FichaComVida>; alarmes: Map<string, AlarmeDaCena>; lutas: Map<string, LutaDaCena> } {
  const genteDepois = new Map<string, readonly Figurante[]>()
  for (const [sceneId, lista] of s.gente) genteDepois.set(sceneId, lista.map((f) => ({ ...f, esperaAte: f.esperaAte + ms, desisteEm: f.desisteEm + ms })))
  const fichasDepois = new Map<string, FichaComVida>()
  for (const [tokenId, f] of s.fichas) fichasDepois.set(tokenId, adiarFicha(f, ms))
  const alarmes = new Map<string, AlarmeDaCena>()
  for (const [sceneId, a] of s.alarmes) alarmes.set(sceneId, adiarAlarme(a, ms))
  const lutas = new Map<string, LutaDaCena>()
  for (const [sceneId, l] of s.lutas) lutas.set(sceneId, { ...l, desde: l.desde + ms })
  return { gente: genteDepois, fichas: fichasDepois, alarmes, lutas }
}
