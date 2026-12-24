import type { RegionPoint, Wall } from '../../../types/map'
import { doQuadroAoMundo, type GradeDaSala } from '../gradeDaSala'

/*
 * ONDE A PAREDE DA PLANTA TERMINA (24/12/2026; o dono: "as paredes elas não fecham, fica sempre aberto"). A planta é
 * desenhada em casas inteiras, e a casa do mapa quase nunca tem um número inteiro de casas: a parede de dentro parava na
 * última casa inteira, e o resto da largura e da altura virava uma fresta à direita e embaixo, por onde passavam o olho,
 * a luz e a ficha. Aqui a ponta anda pela reta da parede até a parede de fora, no MUNDO: vale para a casa fora da grade,
 * girada, de parede grossa (termina no eixo dela, debaixo do corpo) e para a sala sem parede (termina no contorno).
 */

/** O que basta de uma parede para a conta: as duas pontas. */
export type Reta = Pick<Wall, 'x1' | 'y1' | 'x2' | 'y2'>

/** A parede de fora pode estar a até tantas casas do contorno da sala. */
export const PAREDE_DO_CONTORNO = 0.75
/** A ponta já passou um pouco da parede de fora: procura também isto para trás, em casas. */
export const PASSOU_DA_PAREDE = 0.5
/** Duas paredes coladas pela ponta não deixam um buraco na conta, em px. */
const EMENDA = 0.5

/**
 * A que distância de `p`, andando na direção `d` (de tamanho 1), a reta corta o trecho; `null` se não corta ou corre
 * junto dele.
 */
export function cruzaEm(p: RegionPoint, d: RegionPoint, r: Reta): number | null {
  const ex = r.x2 - r.x1
  const ey = r.y2 - r.y1
  const comprimento = Math.hypot(ex, ey)
  const det = d.x * ey - d.y * ex
  if (comprimento === 0 || Math.abs(det) < comprimento * 1e-6) return null
  const ax = r.x1 - p.x
  const ay = r.y1 - p.y
  const u = (ax * d.y - ay * d.x) / det
  const folga = EMENDA / comprimento
  return u < -folga || u > 1 + folga ? null : (ax * ey - ay * ex) / det
}

/** O contorno da sala como trechos. */
export const ladosDoContorno = (pontos: readonly RegionPoint[]): Reta[] =>
  pontos.map((a, i) => {
    const b = pontos[(i + 1) % pontos.length]
    return { x1: a.x, y1: a.y, x2: b.x, y2: b.y }
  })

/**
 * Quanto a ponta `p` anda na direção `d` até a parede de fora: a parede mais perto do contorno, ou o contorno sem
 * parede. Só olha de `desde` casas em diante (negativo = um pouco para trás). `null` = a reta não sai da sala por ali.
 */
export function ateAParedeDeFora(p: RegionPoint, d: RegionPoint, contorno: readonly Reta[], paredes: readonly Reta[], casa: number, desde = -PASSOU_DA_PAREDE): number | null {
  let saida: number | null = null
  for (const lado of contorno) {
    const t = cruzaEm(p, d, lado)
    if (t !== null && t >= desde * casa && (saida === null || t < saida)) saida = t
  }
  if (saida === null) return null
  let naParede: number | null = null
  for (const w of paredes) {
    const t = cruzaEm(p, d, w)
    if (t === null || t < desde * casa || Math.abs(t - saida) > PAREDE_DO_CONTORNO * casa) continue
    if (naParede === null || Math.abs(t - saida) < Math.abs(naParede - saida)) naParede = t
  }
  return naParede ?? saida
}

/** A ponta `p` da grade (no quadro), que corre para fora na direção `d` do quadro, levada até a parede de fora, no mundo. */
export function pontaNaParedeDeFora(g: GradeDaSala, p: RegionPoint, d: RegionPoint): RegionPoint {
  const noMundo = doQuadroAoMundo(g.quadro, p)
  if (g.poligono === undefined) return noMundo
  const adiante = doQuadroAoMundo(g.quadro, { x: p.x + d.x, y: p.y + d.y })
  const rumo = { x: adiante.x - noMundo.x, y: adiante.y - noMundo.y }
  const contorno = ladosDoContorno(g.poligono.map((q) => doQuadroAoMundo(g.quadro, q)))
  const anda = ateAParedeDeFora(noMundo, rumo, contorno, g.paredes ?? [], g.lado)
  // A casa de medida inteira fica com a conta de sempre, sem erro de arredondamento a mais.
  if (anda === null || Math.abs(anda) < 0.01) return noMundo
  return { x: noMundo.x + rumo.x * anda, y: noMundo.y + rumo.y * anda }
}
