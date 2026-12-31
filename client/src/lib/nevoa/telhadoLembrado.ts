/**
 * O TELHADO COMO ELA O VIU (30/12/2026). A casa que o mestre apaga ou destelha longe dela continua a silhueta fechada que ela viu, sem
 * o nome nem o que há lá dentro. A sala que ela conhece e ganha telhado fecha na hora, porque ali é o mestre que esconde. E a casa que
 * ela nunca viu não apaga nada do que ela explorou: o chão dali, e o que havia nele (`tetosQueElaConhece.ts`), continuam como estavam
 * até ela chegar perto.
 */
import type { Region, RegionPoint, Wall } from '../../types/map'
import { roomHasRoof } from '../roomOps'
import { mostly } from './amostras'
import type { ClosedRoof } from './caixas'

interface Lembradas<T> {
  readonly items: readonly { readonly item: T; readonly source: string }[]
  readonly plan: ReadonlyMap<string, T>
}

export interface TelhadosDela {
  /** As salas que, para ela, têm o telhado fechado. */
  readonly fechados: ReadonlySet<string>
  /**
   * Os contornos em que a memória do explorado se apaga (`PlayerMapView.roofs`). Vão SEPARADOS de `blocked`, que alimenta
   * `rememberRing` (`lib/exploration.ts`): lá, o anel de visão que ENCOSTA em área proibida não é guardado, e um prédio no campo de
   * visão apagaria a borda da memória no resto do mapa. O veto do teto é só sobre a grade de células, e quem o aplica é
   * `forgetInside` (`net/hostSession.ts`).
   */
  readonly contornos: RegionPoint[][]
}

/**
 * `aVista`: os jogadores veem o telhado desta sala (a camada dele não está escondida). `naSecreta`: o ponto está numa sala secreta
 * fechada, que para ela é chão aberto: a casa que mora lá não apaga nada do explorado.
 */
export function telhadosComoElaViu(closedRoofs: readonly ClosedRoof[], salas: Lembradas<Region>, paredes: Lembradas<Wall>, memoryMode: boolean, aVista: (sala: Region) => boolean, naSecreta: (p: RegionPoint) => boolean): TelhadosDela {
  const apagam = (tetos: readonly { readonly points: RegionPoint[] }[]): RegionPoint[][] => tetos.map(({ points }) => points).filter((points) => !mostly(points, naSecreta))
  const deAgora: TelhadosDela = { fechados: new Set(closedRoofs.map((roof) => roof.id)), contornos: apagam(closedRoofs) }
  if (!memoryMode) return deAgora
  const lembradas = new Map(salas.items.filter(({ source }) => source === 'lembrado').map(({ item }) => [item.id, item]))
  // Quem só viu uma parede da casa já sabe que há uma casa ali.
  let casasDasParedes: ReadonlySet<string | undefined> | null = null
  const conhece = (id: string): boolean => salas.plan.has(id) || (casasDasParedes ??= new Set([...paredes.plan.values()].map((w) => w.regionId))).has(id)
  if (lembradas.size === 0 && closedRoofs.every(({ id }) => conhece(id))) return deAgora
  const fechadas = [...lembradas.values()].filter((r) => roomHasRoof(r.room) && aVista(r))
  // O teto que fechou sobre a sala que ela viu aberta vale já: o de dentro deixa de ser dela.
  const semLembranca = closedRoofs.filter(({ id }) => !roomHasRoof(lembradas.get(id)?.room))
  return {
    fechados: new Set([...semLembranca, ...fechadas].map(({ id }) => id)),
    contornos: apagam([...semLembranca.filter(({ id }) => conhece(id)), ...fechadas]),
  }
}
