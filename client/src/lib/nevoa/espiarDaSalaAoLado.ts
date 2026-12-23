/**
 * O TELHADO DO VIZINHO (22/12/2026, item 20): com o telhado por visão ligado, quem está DENTRO de uma casa vê, pela porta
 * aberta, a Sala ao lado que tem telhado próprio, no cone que a visão alcança e sem encostar na porta: a mesma fresta que
 * abre entre dois cômodos de uma Sala só. A porta tem de ligar os telhados (de um para o vizinho, dele para o seguinte):
 * da rua, ou para a casa do outro lado dela, continua valendo só o alcance da porta. Pura.
 */
import { pointOnPolygonBorder } from '../roomNesting'
import type { RegionPoint, Wall } from '../../types/map'
import { DOOR_VISION_PROBE, wallLineSamples } from './amostras'
import type { ClosedRoof } from './caixas'

/** Os dois lados do vão, ao longo dele todo: de viés, a ficha pode ver só uma ponta da passagem. */
function ladosDoVao(porta: Wall): RegionPoint[] {
  const len = Math.hypot(porta.x2 - porta.x1, porta.y2 - porta.y1)
  if (len === 0) return []
  const nx = (-(porta.y2 - porta.y1) / len) * DOOR_VISION_PROBE
  const ny = ((porta.x2 - porta.x1) / len) * DOOR_VISION_PROBE
  return wallLineSamples(porta).flatMap((p) => [{ x: p.x + nx, y: p.y + ny }, { x: p.x - nx, y: p.y - ny }])
}

/** Quais telhados FECHADOS esta ficha vê de dentro da casa em que está. */
export function tetosVistosDeDentro(e: {
  /** Os telhados das Salas em que a ficha está. */
  readonly dentroDe: readonly ClosedRoof[]
  readonly fechados: readonly ClosedRoof[]
  /** As portas abertas que o jogador conhece. */
  readonly portas: readonly Wall[]
  readonly inRoof: (roof: ClosedRoof, p: RegionPoint) => boolean
  /** O que ESTA ficha enxerga, com as paredes e o escuro. */
  readonly ve: (p: RegionPoint) => boolean
}): ClosedRoof[] {
  const { dentroDe, fechados, portas, inRoof, ve } = e
  const vistos: ClosedRoof[] = []
  const alcancados = [...dentroDe]
  // `alcancados` cresce no caminho: a porta do vizinho pode dar para o telhado seguinte, na mesma linha do olhar.
  for (let i = 0; i < alcancados.length; i += 1) {
    const daqui = portas.filter((w) => wallLineSamples(w).every((p) => inRoof(alcancados[i], p)))
    if (daqui.length === 0) continue
    for (const teto of fechados) {
      if (teto.broken || alcancados.includes(teto)) continue
      const abre = daqui.some(
        (w) =>
          wallLineSamples(w).every((p) => pointOnPolygonBorder(p, teto.points)) &&
          ladosDoVao(w).some((p) => inRoof(teto, p) && !pointOnPolygonBorder(p, teto.points) && ve(p)),
      )
      if (!abre) continue
      vistos.push(teto)
      alcancados.push(teto)
    }
  }
  return vistos
}
