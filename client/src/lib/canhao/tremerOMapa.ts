import { desvioDoTremor, type Tremor } from './pesoDoCanhao'

const QUADROS_POR_S = 60

/**
 * Treme o pai do mapa: o mapa e o que está por cima dele, juntos. Vai pronto para o navegador, um quadro a cada 1/60 s; dois
 * tremores ao mesmo tempo (o coice e a queda do canhão, o eco de um mecanismo) se somam.
 */
export function tremerOMapa(el: HTMLElement, tremor: Tremor): void {
  if (typeof el.animate !== 'function' || tremor.px <= 0 || tremor.s <= 0) return
  const n = Math.max(2, Math.ceil(tremor.s * QUADROS_POR_S))
  const quadros = Array.from({ length: n + 1 }, (_, i) => {
    const { x, y } = desvioDoTremor(tremor, (i / n) * tremor.s)
    return { transform: `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px)` }
  })
  el.animate(quadros, { duration: tremor.s * 1000, easing: 'linear', composite: 'add' })
}
