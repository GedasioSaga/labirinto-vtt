import type { FederatedPointerEvent } from 'pixi.js'
import type { Point } from '../world'

/** Os pontos que o navegador juntou neste movimento, no mapa: sem os do meio, a mão rápida cavaria em linha quebrada. */
export function pontosDoMovimento(ctx: { readonly toWorldPoint: (x: number, y: number) => Point }, event: FederatedPointerEvent): Point[] {
  const { x, y } = event.global
  const nativo = event.nativeEvent
  const juntos = typeof PointerEvent !== 'undefined' && nativo instanceof PointerEvent && typeof nativo.getCoalescedEvents === 'function' ? nativo.getCoalescedEvents() : []
  if (juntos.length < 2 || !(nativo instanceof MouseEvent)) return [ctx.toWorldPoint(x, y)]
  return juntos.map((m) => ctx.toWorldPoint(x + m.clientX - nativo.clientX, y + m.clientY - nativo.clientY))
}
