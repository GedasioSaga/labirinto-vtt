import { ALCAS_MAX } from '../regras/paredeCurva/conta'
import { alcasDaParede, curvasDoContorno, linhaDaParede, pedacosDaParede } from '../regras/paredeCurva/noMapa'
import type { Point } from '../pixi/world'
import type { MapData, Region, Wall } from '../types/map'
import { findNearestVertexHandleAt, findVertexHandleAt, screenToWorldTolerance } from './handleHitArea'
import { canInteract } from './itemTransform'
import { regionEdgeMidpoints } from './roomLink'

/**
 * AS ALÇAS DA PAREDE CURVA (31/12/2026) na tela: onde elas ficam e qual está sob o ponteiro. O desenho (`pixi/drawEditHandles.ts`), o cursor
 * (`lib/hoverHitTest.ts`) e o aperto (`pixi/paredeCurvaGesture.ts`) passam todos por aqui: o que se vê é o que se pega.
 */

/** Parede menor que isto na tela não mostra a alça do meio: ela cairia em cima das pontas. */
const PAREDE_MINIMA_PX_DE_TELA = 44

/** As alças de curvar da parede escolhida. A porta, a parede travada (ou da Sala travada) e a presa a um desenho não têm. */
export function alcasDeCurvar(map: Pick<MapData, 'walls' | 'regions'>, parede: Wall, escala: number): readonly Point[] {
  if (parede.door !== null || parede.desenhoId !== undefined || !canInteract(parede)) return []
  // Curvar o lado da Sala muda o contorno dela: com o cadeado na Sala, não.
  if (map.regions.some((r) => r.id === parede.regionId && !canInteract(r))) return []
  const pedacos = pedacosDaParede(map.walls, parede.id)
  const linha = linhaDaParede(pedacos)
  const a = linha[0]
  const b = linha[linha.length - 1]
  if (pedacos.length === 1 && Math.hypot(b.x - a.x, b.y - a.y) < screenToWorldTolerance(PAREDE_MINIMA_PX_DE_TELA, escala)) return []
  return alcasDaParede(pedacos).pontos
}

/** A alça de curvar sob o ponteiro, ou `null`. */
export function alcaDeCurvarEm(map: Pick<MapData, 'walls' | 'regions'>, parede: Wall, ponto: Point, escala: number): number | null {
  return findNearestVertexHandleAt(alcasDeCurvar(map, parede, escala), ponto, escala)
}

/** Cabe mais um ponto de curva? */
export function cabeMaisUmPonto(walls: readonly Wall[], parede: Wall): boolean {
  return alcasDaParede(pedacosDaParede(walls, parede.id)).pontos.length < ALCAS_MAX
}

/** As duas pontas da parede inteira: na curva, a do 1º pedaço e a do último. */
export function pontasDaParedeInteira(walls: readonly Wall[], parede: Wall): readonly [Point, Point] {
  const linha = linhaDaParede(pedacosDaParede(walls, parede.id))
  return [linha[0], linha[linha.length - 1]]
}

/** O vértice do contorno sob o ponteiro. O miolo de um lado curvo não tem alça de canto: quem o muda é a alça de curvar. */
export function verticeDoContornoEm(map: Pick<MapData, 'walls'>, sala: Region, ponto: Point, escala: number): number | null {
  const { vertices } = curvasDoContorno(map.walls, sala)
  if (vertices.size === 0) return findVertexHandleAt(sala.points, ponto, escala)
  const cantos = sala.points.flatMap((p, i) => (vertices.has(i) ? [] : [{ p, i }]))
  const achado = findVertexHandleAt(cantos.map(({ p }) => p), ponto, escala)
  return achado === null ? null : cantos[achado].i
}

/** Os meios de lado que ganham alça de "mais um canto": o pedaço de curva não, nem o lado `semEle` (o da parede escolhida, que tem a de curvar ali). */
export function meiosDoContorno(map: Pick<MapData, 'walls'>, sala: Region, semEle: number | undefined): { readonly p: Point; readonly i: number }[] {
  const { lados } = curvasDoContorno(map.walls, sala)
  return regionEdgeMidpoints(sala.points).flatMap((p, i) => (lados.has(i) || i === semEle ? [] : [{ p, i }]))
}
