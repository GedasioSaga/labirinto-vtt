/**
 * OS TRECHOS DE PAREDE DA ESPIADA (`espiadaPeloPino`, em `lib/fogFilter.ts`): o olho posto em cima do pino par e o pedaço de cada parede
 * que ele alcança. Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { EspiadaParede } from '../espiar'

/**
 * ESPIAR — o "olho" posto em cima do pino par: uma ficha de mentira, dona de
 * um dono de mentira. Os ids começam com um caractere de controle que nenhum
 * id do app (uuid, texto do mestre) tem, então não colidem com nada do mapa.
 */
export const OLHO_ID = '\u0000olho-espiar'
export const OLHO_DONO = '\u0000espiar'
/** Parede a até esta distância da borda do que se vê conta como vista: é ela que faz a borda. */
export const ESPIADA_BORDA_PX = 2
/** Passo das amostras ao longo da parede, em frações de casa. */
export const ESPIADA_PASSOS_POR_CASA = 10

/**
 * Os trechos da parede (já relativa ao olho e cortada no raio) que tocam o que
 * se vê. Uma parede que atravessa o raio atrás de outra só sai no pedaço que o
 * olho alcança — senão o recorte desenharia a planta do que está escondido.
 */
export function wallRunsSeen(seg: EspiadaParede, seen: (p: RegionPoint) => boolean, step: number): EspiadaParede[] {
  const len = Math.hypot(seg.x2 - seg.x1, seg.y2 - seg.y1)
  const n = Math.max(1, Math.ceil(len / step))
  const runs: EspiadaParede[] = []
  let start: RegionPoint | null = null
  let last: RegionPoint | null = null
  for (let i = 0; i <= n; i += 1) {
    const t = i / n
    const p = { x: seg.x1 + t * (seg.x2 - seg.x1), y: seg.y1 + t * (seg.y2 - seg.y1) }
    if (seen(p)) {
      if (start === null) start = p
      last = p
      continue
    }
    if (start !== null && last !== null && last !== start) runs.push({ x1: start.x, y1: start.y, x2: last.x, y2: last.y })
    start = null
    last = null
  }
  if (start !== null && last !== null && last !== start) runs.push({ x1: start.x, y1: start.y, x2: last.x, y2: last.y })
  return runs
}
