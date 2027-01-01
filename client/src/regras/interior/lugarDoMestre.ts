/**
 * O MÓVEL QUE O MESTRE TIROU DO LUGAR (01/01/2027): arrastado ou girado depois do Mobiliar, ele fica no "Outro" e no "Trocar os móveis", e
 * os novos desviam dele. Onde o Mobiliar pôs cada um não vai no arquivo: é desta sessão (`stores/ondeOMobiliarPos.ts`), e chega por
 * `ListasDeFora`. O móvel da planta tem o lugar gravado, e a conta dele é `planta/oQueOMestreMudou.ts`. Pura.
 */
import type { Prop, Region, RegionPoint } from '../../types/map'
import { girar } from './gradeDaSala'

export interface LugarDoMovel {
  readonly x: number
  readonly y: number
  readonly giro: number
  /** A sala em que ele foi posto, com o contorno daquela hora. `null` = o cômodo entre paredes, que não é sala e não anda. */
  readonly sala: Pick<Region, 'id' | 'points'> | null
}
export type LugaresDoMobiliar = ReadonlyMap<string, LugarDoMovel>

/** Quanto um móvel anda (px) e gira (graus) sem contar como mexido: o mesmo da planta. */
const NO_LUGAR_PX = 1
const MESMO_GIRO = 0.5
const ORIGEM: RegionPoint = { x: 0, y: 0 }

interface Lugar extends RegionPoint {
  readonly giro: number
}

const anguloDe = (a: RegionPoint, b: RegionPoint): number => (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
const perto = (a: RegionPoint, b: RegionPoint): boolean => Math.abs(a.x - b.x) <= NO_LUGAR_PX && Math.abs(a.y - b.y) <= NO_LUGAR_PX

/** Onde ele estaria se a sala andou ou girou inteira, e ele com ela. `null` = ela não andou, sumiu ou mudou de forma. */
function levadoPelaSala({ x, y, giro, sala }: LugarDoMovel, regions: readonly Region[]): Lugar | null {
  const agora = sala === null ? undefined : regions.find((r) => r.id === sala.id)?.points
  if (sala === null || agora === undefined || agora === sala.points || agora.length !== sala.points.length || agora.length < 2) return null
  const virou = anguloDe(agora[0], agora[1]) - anguloDe(sala.points[0], sala.points[1])
  const canto = girar(sala.points[0], ORIGEM, virou)
  const [dx, dy] = [agora[0].x - canto.x, agora[0].y - canto.y]
  const levar = (p: RegionPoint): RegionPoint => {
    const g = girar(p, ORIGEM, virou)
    return { x: g.x + dx, y: g.y + dy }
  }
  return sala.points.every((p, k) => perto(levar(p), agora[k])) ? { ...levar({ x, y }), giro: giro + virou } : null
}

function estaEm(p: Prop, lugar: Lugar): boolean {
  const giro = ((((p.rotation ?? 0) - lugar.giro) % 360) + 360) % 360
  return perto(p, lugar) && Math.min(giro, 360 - giro) <= MESMO_GIRO
}

/** O mestre arrastou ou girou este móvel desde que o Mobiliar o pôs? O estado da sala (saqueada, queimada) também os tira do lugar, e não conta. */
export function foiTiradoDoLugar(p: Prop, lugares: LugaresDoMobiliar | undefined, regions: readonly Region[]): boolean {
  const posto = lugares?.get(p.id)
  if (posto === undefined || estaEm(p, posto)) return false
  if (posto.sala !== null && regions.some((r) => r.id === posto.sala?.id && r.estadoDoInterior !== undefined)) return false
  const comASala = levadoPelaSala(posto, regions)
  return comASala === null || !estaEm(p, comASala)
}
