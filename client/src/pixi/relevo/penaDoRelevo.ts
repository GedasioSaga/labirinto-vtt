/** A PENA DOS RISCOS DO RELEVO: o risco claro com beira escura, a linha e o tracejado que os desenhos de criar e de editar dividem. */
import type { Graphics } from 'pixi.js'
import { computeDashSegments } from '../../lib/dashPattern'
import type { Ponto } from '../../regras/cidade/contas'

const TINTA = 0x0c0a08

export interface PenaDoRelevo {
  readonly g: Graphics
  /** Um px da tela, em px do mundo. */
  readonly z: number
  /** O lado de um quadrado do relevo, em px do mundo. */
  readonly grade: number
}

/** Risco claro com beira escura: aparece em cima de grama, pedra e neve. */
export function riscar({ g, z }: PenaDoRelevo, por: () => void, cor: number, grossura: number): void {
  por()
  g.stroke({ width: (grossura + 2) * z, color: TINTA, alpha: 0.65, cap: 'round', join: 'round' })
  por()
  g.stroke({ width: grossura * z, color: cor, cap: 'round', join: 'round' })
}

export const naTela = (pontos: readonly Ponto[], grade: number): { x: number; y: number }[] => pontos.map(([x, y]) => ({ x: x * grade, y: y * grade }))

export function linha({ g, grade }: PenaDoRelevo, pontos: readonly Ponto[]): void {
  pontos.forEach(([x, y], i) => (i === 0 ? g.moveTo(x * grade, y * grade) : g.lineTo(x * grade, y * grade)))
}

export function tracejado({ g, z, grade }: PenaDoRelevo, pontos: readonly Ponto[], traco: number, periodo: number): void {
  for (const { from, to } of computeDashSegments(naTela(pontos, grade), { length: traco * z, period: periodo * z })) g.moveTo(from.x, from.y).lineTo(to.x, to.y)
}

/** A volta que termina onde começou. */
export const fechada = (volta: readonly Ponto[]): readonly Ponto[] => (volta.length === 0 ? volta : [...volta, volta[0]])
