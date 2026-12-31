/**
 * O CAMPO DAS PEDRAS MAGNÉTICAS. A linha de campo de um ímã é conta conhecida: r = R · sen²(ângulo com o eixo). É ela que
 * põe os espinhos em arco de um polo ao outro, e é a função de corrente que curva as ondas da areia em volta da pedra.
 */
import { comprimento, entre } from '../contas'

export interface Ima {
  readonly x: number
  readonly y: number
  /** O rumo do eixo, de um polo ao outro. */
  readonly giro: number
}

export interface PontoDoArco extends Ima {
  /** 0 no polo, 1 no meio do arco. */
  readonly meio: number
  readonly k: number
}

/** Raio da pedra, em quadrados: dentro dele não há arco. */
export const RAIO_DO_IMA = 1.6
/** Até onde a areia sente a pedra. */
export const ALCANCE_DO_IMA = 17

/** Os pontos do arco que vai longe `R`, a cada `passo` quadrados, dos dois lados do eixo `giro`. */
export function arcoDoIma({ x, y, giro }: Ima, R: number, passo: number): PontoDoArco[] {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const pontos: PontoDoArco[] = []
  const comeca = Math.asin(Math.sqrt(Math.min(1, (RAIO_DO_IMA + 0.6) / R)))
  for (const lado of [1, -1]) {
    for (let a = comeca, k = 0; a < Math.PI - comeca; k += 1) {
      const [s, c] = [Math.sin(a), Math.cos(a)]
      const r = R * s * s
      const [u, v] = [r * c, r * s * lado]
      // A tangente do arco: por onde a limalha aponta.
      const [du, dv] = [2 * R * s * c * c - r * s, (2 * R * s * c * s + r * c) * lado]
      pontos.push({ x: x + u * co - v * si, y: y + u * si + v * co, giro: Math.atan2(du * si + dv * co, du * co - dv * si), meio: s, k: lado * (k + 1) })
      a += passo / Math.max(0.3, comprimento(du, dv))
    }
  }
  return pontos
}

/** Quanto a areia de um ponto obedece ao ímã (0 a 1) e em que arco dele ela está (o logaritmo do R). */
export function arcoNoPonto({ x, y, giro }: Ima, px: number, py: number): { readonly forca: number; readonly aberto: number; readonly arco: number } | null {
  const [dx, dy] = [px - x, py - y]
  const r = comprimento(dx, dy)
  if (r >= ALCANCE_DO_IMA || r < 0.01) return null
  const seno = Math.abs(dy * Math.cos(giro) - dx * Math.sin(giro)) / r
  const f = 1 - r / ALCANCE_DO_IMA
  // Junto do eixo os arcos se apertam sem fim: ali a onda some antes de virar chuvisco.
  const aberto = entre((seno - 0.16) / 0.4, 0, 1)
  return { forca: f * f * (3 - 2 * f), aberto: aberto * aberto, arco: Math.log(r / (seno * seno + 0.02)) }
}
