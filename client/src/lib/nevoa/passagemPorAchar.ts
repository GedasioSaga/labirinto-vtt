/**
 * A PASSAGEM REVELADA QUE ELA AINDA NÃO VIU (24/12/2026).
 *
 * A alavanca abre a passagem secreta para a mesa inteira, mas quem está longe não viu nada. A memória da planta guarda
 * a parede como ela a viu, com a porta ainda secreta: enquanto a porta não aparece na visão dela, vale essa lembrança.
 * Sem isto, a porta nasceria sozinha no mapa de quem só tinha explorado o lugar, antes de ela voltar lá.
 */
import type { DoorState, MapData, Region, RegionPoint, Wall } from '../../types/map'
import { pisoDe } from '../pisoDaEntidade'
import { pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import type { GroupViewer, PlanMemory } from './tiposDaVista'

/** As portas que a memória dela ainda tem como secretas, e que ela não vê agora nem nunca viu como porta. */
export function passagensPorAchar(
  map: MapData,
  lembranca: PlanMemory | undefined,
  portasVistas: ReadonlyMap<string, DoorState> | undefined,
  aVistaAgora: readonly string[],
): Wall[] {
  if (lembranca === undefined) return []
  return map.walls.filter(
    (w) =>
      w.door !== null &&
      w.door.secret !== true &&
      lembranca.walls.get(w.id)?.door?.secret === true &&
      portasVistas?.has(w.id) !== true &&
      !aVistaAgora.includes(w.id),
  )
}

/**
 * O mapa como ela o conhece: essas portas de volta a secretas e fechadas, e a sala ligada também, se ela não a conhece nem
 * está dentro. `secret: false` é a marca de sala que já foi secreta: a de sempre pública nunca some daqui.
 */
export function comPassagensPorAchar(map: MapData, portas: readonly Wall[], lembranca: PlanMemory | undefined, quemOlha: readonly GroupViewer[]): MapData {
  const ids = new Set(portas.map((w) => w.id))
  const liga = (r: Region): boolean =>
    portas.some((w) => {
      const meio: RegionPoint = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
      return pisoDe(r) === pisoDe(w) && (r.id === w.regionId || pointOnPolygonBorder(meio, r.points))
    })
  const dela = new Set(quemOlha.flatMap((v) => v.tokenIds))
  const fichas = map.tokens.filter((t) => dela.has(t.id))
  const conhece = (r: Region): boolean => {
    const lembrada = lembranca?.regions.get(r.id)
    return (lembrada !== undefined && lembrada.secret !== true) || fichas.some((t) => pisoDe(t) === pisoDe(r) && pointInPolygonInclusive(t, r.points))
  }
  return {
    ...map,
    walls: map.walls.map((w) => (ids.has(w.id) && w.door !== null ? { ...w, door: { ...w.door, open: false, secret: true } } : w)),
    regions: map.regions.map((r) => (r.secret === false && !conhece(r) && liga(r) ? { ...r, secret: true } : r)),
  }
}
