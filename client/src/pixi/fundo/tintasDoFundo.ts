/** Contas de cor dos fundos sem ladrilho. Puro. */
import { rgb } from '../../lib/vista/fundos/pincel'

/** Uma cor vista por cima de outra, como a luz tingindo a tinta. */
export function vezesACor(a: string, b: string): string {
  const tinta = rgb(b)
  return `#${rgb(a).map((c, i) => Math.round((c * (tinta[i] ?? 255)) / 255).toString(16).padStart(2, '0')).join('')}`
}

/** `#rrggbb` em frações, para o shader. */
export function fracoes(cor: string): [number, number, number] {
  const [r, g, b] = rgb(cor)
  return [r / 255, g / 255, b / 255]
}
