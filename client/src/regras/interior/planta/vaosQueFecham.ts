import { papelDaParede } from '../../../lib/caminhamento/malha'
import type { RegionPoint, Wall } from '../../../types/map'
import { distanciaAoSegmento } from '../gradeDaSala'

/*
 * A PASSAGEM SEM PORTA (27/12/2026, a casa com as paredes do dono): o "vão" da ferramenta Porta e a boca do cômodo não
 * têm parede nenhuma, e a enchente dos cômodos passava por eles. A ponta solta de uma parede olha para a frente: se
 * outra parede está logo ali, o trecho que falta vira uma divisa de mentira com a porta aberta, que só existe na conta
 * de `comodosAchados.ts`. Pura; nada daqui vai ao mapa.
 */

/** Outra parede a até isto da ponta, em casas: a ponta não está solta, e a fresta não é passagem. */
const ENCOSTA = 0.15
/** A passagem mais larga que separa dois cômodos, em casas. */
const MAIOR_PASSAGEM = 2.5
/** Paredes a até isto uma da outra (seno de 2 graus) correm na mesma direção. */
const SENO_PARALELO = 0.035
/** De frente: a parede atingida cruza o raio a 45 graus ou mais. */
const SENO_DE_FRENTE = 0.7

/** O começo do id das divisas de mentira. */
const PREFIXO_DO_VAO = 'vao:'

export const ehVao = (id: string): boolean => id.startsWith(PREFIXO_DO_VAO)

interface Raio {
  readonly de: RegionPoint
  readonly ux: number
  readonly uy: number
}

/** A que distância o raio bate na parede; infinito = não bate. `soDeFrente`: a parede que corre junto não conta. */
function distanciaDoRaio(r: Raio, w: Wall, folga: number, soDeFrente: boolean): number {
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
  if (comprimento === 0) return Number.POSITIVE_INFINITY
  const vx = (w.x2 - w.x1) / comprimento
  const vy = (w.y2 - w.y1) / comprimento
  const cruz = r.ux * vy - r.uy * vx
  const [dx, dy] = [w.x1 - r.de.x, w.y1 - r.de.y]
  if (Math.abs(cruz) <= SENO_PARALELO) {
    if (soDeFrente || Math.abs(dx * r.uy - dy * r.ux) > folga) return Number.POSITIVE_INFINITY
    const pontas = [dx * r.ux + dy * r.uy, (w.x2 - r.de.x) * r.ux + (w.y2 - r.de.y) * r.uy]
    const perto = Math.min(...pontas)
    return perto > 0 ? perto : Number.POSITIVE_INFINITY
  }
  if (Math.abs(cruz) < SENO_DE_FRENTE) return Number.POSITIVE_INFINITY
  const t = (dx * vy - dy * vx) / cruz
  const aoLongo = (dx * r.uy - dy * r.ux) / cruz
  return t >= 0 && aoLongo >= -folga && aoLongo <= comprimento + folga ? t : Number.POSITIVE_INFINITY
}

/**
 * As divisas de mentira das passagens sem porta entre as `paredes` (as do piso, no quadro da conta). `contorno`: a borda
 * da Sala, que para o raio de frente mas não conta como parede encostada.
 */
export function vaosQueFecham(paredes: readonly Wall[], contorno: readonly Wall[], grid: number): Wall[] {
  const cercam = paredes.filter((w) => papelDaParede(w) !== 'ignora')
  const folga = ENCOSTA * grid
  const vaos = new Map<string, Wall>()
  for (const w of cercam) {
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    if (comprimento === 0) continue
    const [ux, uy] = [(w.x2 - w.x1) / comprimento, (w.y2 - w.y1) / comprimento]
    const raios: readonly Raio[] = [
      { de: { x: w.x2, y: w.y2 }, ux, uy },
      { de: { x: w.x1, y: w.y1 }, ux: -ux, uy: -uy },
    ]
    for (const raio of raios) {
      const outras = cercam.filter((o) => o !== w)
      if (outras.some((o) => distanciaAoSegmento(raio.de, { x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }) <= folga)) continue
      const alcance = Math.min(
        ...outras.map((o) => distanciaDoRaio(raio, o, folga, false)),
        ...contorno.map((o) => distanciaDoRaio(raio, o, folga, true)),
      )
      if (alcance <= folga || alcance > MAIOR_PASSAGEM * grid) continue
      const ate = { x: raio.de.x + raio.ux * alcance, y: raio.de.y + raio.uy * alcance }
      // As duas pontas frente a frente dão a mesma passagem: o meio dela é o nome.
      const id = `${PREFIXO_DO_VAO}${Math.round((raio.de.x + ate.x) / 2)},${Math.round((raio.de.y + ate.y) / 2)}`
      vaos.set(id, {
        id, x1: raio.de.x, y1: raio.de.y, x2: ate.x, y2: ate.y,
        blocksLight: false, blocksMove: true, door: { open: true, locked: false, kind: 'normal' },
        ...(w.piso === undefined ? {} : { piso: w.piso }),
      })
    }
  }
  return [...vaos.values()]
}
