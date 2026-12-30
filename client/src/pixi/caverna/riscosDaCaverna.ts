/** OS RISCOS DA CAVERNA por cima do mapa do mestre: o anel do pincel e a prévia do salão e do túnel. */
import type { Graphics } from 'pixi.js'
import { computeDashSegments } from '../../lib/dashPattern'
import type { Ponto } from '../../regras/cidade/contas'
import type { RegionPoint } from '../../types/map'
import { BRASA, LATAO } from '../bairro/riscos'

const CLARO = 0xfffaee
const TINTA = 0x0c0a08

export interface PenaDaCaverna {
  readonly g: Graphics
  /** Um px da tela, em px do mundo. */
  readonly z: number
}

/** O anel do tamanho do pincel: dourado cavando ou molhando, em brasa enchendo ou tirando a água. */
export function riscarPincel({ g, z }: PenaDaCaverna, em: RegionPoint, raio: number, desfaz: boolean): void {
  g.circle(em.x, em.y, raio).stroke({ width: 3.5 * z, color: TINTA, alpha: 0.55 })
  g.circle(em.x, em.y, raio).stroke({ width: 1.75 * z, color: desfaz ? BRASA : LATAO })
}

export interface PreviaDaCaverna {
  /** Em volta do que vai abrir, em quadrados. */
  readonly voltas: readonly (readonly Ponto[])[]
  /** O caminho da mão, em px do mundo. */
  readonly pontos: readonly RegionPoint[]
  readonly fechado: boolean
  /** Ponto a ponto: cada ponto ganha uma bolinha. `fecha` = o próximo clique fecha no primeiro. */
  readonly quinas: readonly RegionPoint[]
  readonly fecha: boolean
}

/** O que vai sair, com a mesma conta do gesto: a beira torta, as colunas e tudo. */
export function riscarPrevia({ g, z }: PenaDaCaverna, { voltas, pontos, fechado, quinas, fecha }: PreviaDaCaverna, grade: number): void {
  for (const volta of voltas) {
    const naTela = volta.map(([x, y]) => ({ x: x * grade, y: y * grade }))
    g.poly(naTela, true).fill({ color: LATAO, alpha: 0.13 })
    g.poly(naTela, true).stroke({ width: 1.75 * z, color: LATAO, join: 'round' })
  }
  const caminho = fechado && pontos.length > 2 ? [...pontos, pontos[0]] : [...pontos]
  if (caminho.length > 1) {
    for (const { from, to } of computeDashSegments(caminho, { length: 3 * z, period: 9 * z })) g.moveTo(from.x, from.y).lineTo(to.x, to.y)
    g.stroke({ width: 1.25 * z, color: CLARO, cap: 'round' })
  }
  for (const [i, { x, y }] of quinas.entries()) g.circle(x, y, (i === 0 && fecha ? 8 : 4) * z).fill(LATAO).stroke({ width: 1.5 * z, color: TINTA, alpha: 0.8 })
}
