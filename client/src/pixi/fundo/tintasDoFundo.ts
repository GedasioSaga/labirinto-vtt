/** Contas de cor dos fundos sem ladrilho. Puro. */
import { mistura, rgb } from '../../lib/vista/fundos/pincel'
import type { Periodo } from '../../types/map'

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

/** As cores do chão e da água na hora do fundo. As de `claras` (a crista, a espuma, o sol na areia) recebem a luz da hora, e não a sombra. */
export function pelaHora(cores: readonly string[], hora: Periodo, claras: readonly number[]): readonly string[] {
  if (hora === 'dia') return cores
  const [corpo, luz, tinta, forca] = hora === 'tarde' ? ['#ecc6b6', '#ffd6aa', '#8f6a84', 0.20] as const : ['#6f7fae', '#93a4d0', '#111c3e', 0.34] as const
  return cores.map((c, i) => (claras.includes(i) ? mistura(vezesACor(c, luz), tinta, forca * 0.5) : mistura(vezesACor(c, corpo), tinta, forca)))
}
