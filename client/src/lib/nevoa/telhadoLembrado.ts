/**
 * O TELHADO COMO ELA O VIU (30/12/2026). A casa que o mestre apaga ou destelha longe dela continua a silhueta fechada que ela viu, sem
 * o nome nem o que há lá dentro. A sala que ela conhece e ganha telhado fecha na hora, porque ali é o mestre que esconde. E a casa que
 * ela nunca viu não apaga nada do que ela explorou: o chão dali, e o que havia nele (`tetosQueElaConhece.ts`), continuam como estavam
 * até o olhar dela chegar à casa.
 */
import type { Region, RegionPoint, Wall } from '../../types/map'
import { segmentsIntersect } from '../collision'
import { dentroOuNaBorda } from '../faixasDoPoligono'
import { roomHasRoof } from '../roomOps'
import { mostly } from './amostras'
import { type ClosedRoof, boxOf } from './caixas'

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
   *
   * São também o "debaixo de telhado" do que ela vê agora (a gente, o trem, o sinal). Por isso perguntam pela `visao` que vai para
   * ela: o telhado em que ela encosta conta sempre, também o da casa comprida de que ela só vê um pedaço.
   */
  readonly contornos: (visao: readonly (readonly RegionPoint[])[]) => RegionPoint[][]
}

const lados = (anel: readonly RegionPoint[]): (readonly [RegionPoint, RegionPoint])[] => anel.map((p, i) => [p, anel[(i + 1) % anel.length]])

/** O anel de visão tem algum pedaço deste telhado. */
function encosta(roof: ClosedRoof, anel: readonly RegionPoint[]): boolean {
  const caixa = boxOf(anel)
  if (caixa === null || caixa.minX > roof.maxX || caixa.maxX < roof.minX || caixa.minY > roof.maxY || caixa.maxY < roof.minY) return false
  if (roof.broken || roof.points.some((p) => dentroOuNaBorda(p, anel)) || anel.some((p) => dentroOuNaBorda(p, roof.points))) return true
  const doTeto = lados(roof.points)
  return lados(anel).some(([a, b]) => doTeto.some(([c, d]) => segmentsIntersect(a, b, c, d)))
}

/**
 * `aVista`: os jogadores veem o telhado desta sala (a camada dele não está escondida). `naSecreta`: o ponto está numa sala secreta
 * fechada, que para ela é chão aberto: a casa que mora lá não apaga nada do explorado. `naoVistos`: os dos monumentos que ela não viu
 * como estão (`tetosDosMonumentos.ts`), que também não apagam.
 */
export function telhadosComoElaViu(closedRoofs: readonly ClosedRoof[], salas: Lembradas<Region>, paredes: Lembradas<Wall>, memoryMode: boolean, aVista: (sala: Region) => boolean, naSecreta: (p: RegionPoint) => boolean, naoVistos: ReadonlySet<ClosedRoof>): TelhadosDela {
  const apagam = (tetos: readonly { readonly points: RegionPoint[] }[]): RegionPoint[][] => tetos.map(({ points }) => points).filter((points) => !mostly(points, naSecreta))
  const todos = apagam(closedRoofs.filter((roof) => !naoVistos.has(roof)))
  const deAgora: TelhadosDela = { fechados: new Set(closedRoofs.map((roof) => roof.id)), contornos: () => todos }
  if (!memoryMode) return deAgora
  // A que ela vê só de um lado, e que o mestre mexeu do outro, também segue com o contorno de antes.
  const deHoje = new Map(closedRoofs.map(({ id, points }) => [id, points]))
  const lembradas = new Map(salas.items.filter(({ item, source }) => source === 'lembrado' || (deHoje.get(item.id) ?? item.points) !== item.points).map(({ item }) => [item.id, item]))
  // Quem só viu uma parede da casa já sabe que há uma casa ali.
  let casasDasParedes: ReadonlySet<string | undefined> | null = null
  const conhece = (roof: ClosedRoof): boolean =>
    roof.predio !== undefined ? !naoVistos.has(roof) : salas.plan.has(roof.id) || (casasDasParedes ??= new Set([...paredes.plan.values()].map((w) => w.regionId))).has(roof.id)
  if (lembradas.size === 0 && closedRoofs.every(conhece)) return deAgora
  const fechadas = [...lembradas.values()].filter((r) => roomHasRoof(r.room) && aVista(r))
  // O teto que fechou sobre a sala que ela viu aberta vale já: o de dentro deixa de ser dela.
  const semLembranca = closedRoofs.filter(({ id }) => !roomHasRoof(lembradas.get(id)?.room))
  return {
    fechados: new Set([...semLembranca, ...fechadas].map(({ id }) => id)),
    contornos: (visao) => apagam([...semLembranca.filter((roof) => conhece(roof) || (roof.predio === undefined && visao.some((anel) => encosta(roof, anel)))), ...fechadas]),
  }
}
