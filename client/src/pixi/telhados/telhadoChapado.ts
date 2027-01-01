/**
 * O TELHADO CHAPADO: o que aparece enquanto a textura da telha não fica pronta. Saiu de `pixi/telhadosRenderer.ts`.
 */
import { Graphics, type Container } from 'pixi.js'
import { CREME_DA_LONA, gomosDaLona } from '../../texturas/telhadoLona'
import type { RegionPoint } from '../../types/map'

export function corNumerica(hex: string): number {
  return Number.parseInt(hex.slice(1), 16)
}

export function semEvento<T extends Container>(c: T): T {
  c.eventMode = 'none'
  c.interactiveChildren = false
  return c
}

/** O telhado chapado (sem textura ainda): o polígono na cor base. */
export function chapado(points: readonly RegionPoint[], cor: number): Graphics {
  const g = semEvento(new Graphics())
  g.poly(points.map((p) => ({ x: p.x, y: p.y })), true).fill({ color: cor, alpha: 1 })
  return g
}

/** Os pedaços da beira de cada listra da lona chapada, em px: curtos, para a sala redonda não ganhar bicos. */
const PEDACO_DA_LONA_PX = 10

/** A lona chapada já tem as listras: sem elas a tenda abria lisa e as ganhava de repente quando a textura chegava. */
export function lonaChapada(points: readonly RegionPoint[], cor: number): Graphics {
  const g = chapado(points, CREME_DA_LONA)
  const { cx, cy, gomos } = gomosDaLona(points)
  points.forEach((a, k) => {
    const b = points[(k + 1) % points.length]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / PEDACO_DA_LONA_PX))
    for (let i = 0; i < n; i += 1) {
      const [p, q] = [i / n, (i + 1) / n].map((t) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }))
      const ang = Math.atan2((p.y + q.y) / 2 - cy, (p.x + q.x) / 2 - cx)
      if (Math.floor((ang / (Math.PI * 2)) * gomos + gomos) % 2 === 0) g.poly([{ x: cx, y: cy }, p, q], true)
    }
  })
  g.fill({ color: cor, alpha: 1 })
  return g
}
