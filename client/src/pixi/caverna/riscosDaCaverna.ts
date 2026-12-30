/** OS RISCOS DA CAVERNA por cima do mapa do mestre: o anel do pincel e a prévia do salão, do túnel e da ponte. */
import type { Graphics } from 'pixi.js'
import { computeDashSegments } from '../../lib/dashPattern'
import { comprimento, type Ponto } from '../../regras/cidade/contas'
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

/** O retângulo da ponte, em px do mundo. */
export function cantosDaLigacao({ a, b, largura }: { readonly a: Ponto; readonly b: Ponto; readonly largura: number }, grade: number): RegionPoint[] {
  const total = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const [nx, ny] = [(-(b[1] - a[1]) / total) * (largura / 2), ((b[0] - a[0]) / total) * (largura / 2)]
  return [[a[0] + nx, a[1] + ny], [b[0] + nx, b[1] + ny], [b[0] - nx, b[1] - ny], [a[0] - nx, a[1] - ny]].map(([x, y]) => ({ x: x * grade, y: y * grade }))
}

/** A ponte que vai nascer: dourada e no lugar em que ela encaixa, ou só o risco da mão em brasa quando não dá. */
export function riscarLigacao({ g, z }: PenaDaCaverna, de: RegionPoint, ate: RegionPoint, cantos: readonly RegionPoint[] | null): void {
  const cor = cantos === null ? BRASA : LATAO
  if (cantos !== null) {
    g.poly([...cantos], true).fill({ color: LATAO, alpha: 0.3 })
    g.poly([...cantos], true).stroke({ width: 3.5 * z, color: TINTA, alpha: 0.55, join: 'round' })
    g.poly([...cantos], true).stroke({ width: 1.75 * z, color: LATAO, join: 'round' })
  } else {
    for (const { from, to } of computeDashSegments([de, ate], { length: 7 * z, period: 13 * z })) g.moveTo(from.x, from.y).lineTo(to.x, to.y)
    g.stroke({ width: 2.5 * z, color: BRASA, cap: 'round' })
  }
  for (const { x, y } of [de, ate]) g.circle(x, y, 4 * z).fill(cor).stroke({ width: 1.5 * z, color: TINTA, alpha: 0.8 })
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
