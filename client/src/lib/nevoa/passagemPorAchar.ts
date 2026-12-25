/**
 * A PASSAGEM REVELADA QUE ELA AINDA NÃO VIU (24/12/2026).
 *
 * A alavanca abre a passagem secreta para a mesa inteira, mas quem está longe não viu nada. Enquanto a porta não aparece
 * na visão dela, o recorte segue o que ela conhece: a porta volta a secreta, e a sala que ela liga, a oculta. Sem isto, a
 * porta nasceria sozinha no mapa de quem só tinha explorado o lugar, e as paredes da sala no de quem passa por fora.
 *
 * A porta da parede do salão está na lembrança dela, ainda secreta. A da parede da própria SALA SECRETA (a sala desenhada
 * por último) nunca esteve: ali ela recebia a parede do salão, ou a da sala com a cara da do salão. Essa se acha pela
 * marca `secret: false` da sala, que só fica em quem já foi secreta.
 */
import type { DoorState, MapData, Region, RegionPoint, Wall } from '../../types/map'
import { caixaDosPontos } from '../conhecidoPorCaixa'
import { talvezExploradoNaCaixa, type Exploration } from '../exploration'
import { pisoDe } from '../pisoDaEntidade'
import { pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import type { GroupViewer, PlanMemory } from './tiposDaVista'

/** O que decide se ela já achou a passagem. */
export interface OQueElaConhece {
  lembranca: PlanMemory | undefined
  portasVistas: ReadonlyMap<string, DoorState> | undefined
  aVistaAgora: readonly string[]
  quemOlha: readonly GroupViewer[]
  /** O piso dela, o que já explorou dele e o recorte que ia sair: dizem se a sala tem algo a ver com ela. */
  piso: number
  explorado: Exploration | undefined
  recorte: Pick<MapData, 'walls' | 'regions'>
}

/** A sala que a porta liga: a dona da parede, ou a que tem a porta na borda. A mesma conta de `revealSecretPassage`. */
function liga(porta: Wall, sala: Region): boolean {
  const meio: RegionPoint = { x: (porta.x1 + porta.x2) / 2, y: (porta.y1 + porta.y2) / 2 }
  return pisoDe(sala) === pisoDe(porta) && (sala.id === porta.regionId || pointOnPolygonBorder(meio, sala.points))
}

/** As salas que já foram secretas e que ela ainda não conhece: não as lembra, não está dentro e não viu porta nenhuma delas. */
function salasPorAchar(map: MapData, { lembranca, portasVistas, aVistaAgora, quemOlha, piso }: OQueElaConhece): Region[] {
  const reveladas = map.regions.filter((r) => r.secret === false && pisoDe(r) === piso)
  if (reveladas.length === 0) return reveladas
  const dela = new Set(quemOlha.flatMap((v) => v.tokenIds))
  const fichas = map.tokens.filter((t) => dela.has(t.id))
  const achadas = map.walls.filter((w) => w.door !== null && w.door.secret !== true && (portasVistas?.has(w.id) === true || aVistaAgora.includes(w.id)))
  return reveladas.filter((r) => {
    const lembrada = lembranca?.regions.get(r.id)
    if (lembrada !== undefined && lembrada.secret !== true) return false
    return !fichas.some((t) => pisoDe(t) === pisoDe(r) && pointInPolygonInclusive(t, r.points)) && !achadas.some((w) => liga(w, r))
  })
}

/**
 * Se a sala aparece no que ela recebe ou encosta no que já explorou. A que fica longe de tudo não sai de jeito nenhum, e
 * refazer o recorte por ela dobraria a conta de cada passo da mesa.
 */
function chegaNela(sala: Region, grade: number, { explorado, recorte }: OQueElaConhece): boolean {
  if (recorte.regions.some((r) => r.id === sala.id) || recorte.walls.some((w) => w.regionId === sala.id)) return true
  if (explorado === undefined) return true
  const { minX, minY, maxX, maxY } = caixaDosPontos(sala.points, grade)
  return talvezExploradoNaCaixa(explorado, minX, minY, maxX, maxY)
}

/** As portas reveladas que ela não vê agora nem nunca viu como porta. */
export function passagensPorAchar(map: MapData, conhece: OQueElaConhece): Wall[] {
  const { lembranca, portasVistas, aVistaAgora } = conhece
  if (lembranca === undefined) return []
  const salas = salasPorAchar(map, conhece).filter((r) => chegaNela(r, map.grid, conhece))
  return map.walls.filter(
    (w) =>
      w.door !== null &&
      w.door.secret !== true &&
      portasVistas?.has(w.id) !== true &&
      !aVistaAgora.includes(w.id) &&
      (lembranca.walls.get(w.id)?.door?.secret === true || salas.some((r) => liga(w, r))),
  )
}

/** O mapa como ela o conhece: essas portas de volta a secretas e fechadas, e a sala que ligam também, se ela não a conhece. */
export function comPassagensPorAchar(map: MapData, portas: readonly Wall[], conhece: OQueElaConhece): MapData {
  const ids = new Set(portas.map((w) => w.id))
  const salas = new Set(salasPorAchar(map, conhece).filter((r) => portas.some((w) => liga(w, r))))
  return {
    ...map,
    walls: map.walls.map((w) => (ids.has(w.id) && w.door !== null ? { ...w, door: { ...w.door, open: false, secret: true } } : w)),
    regions: map.regions.map((r) => (salas.has(r) ? { ...r, secret: true } : r)),
  }
}
