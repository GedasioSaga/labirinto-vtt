/** AS FORMAS DA BASE: a terra que sai do mar, torta e sem canto reto, e o muro, com poucos lados retos e nenhum igual ao outro. Puro. */
import type { Ponto } from '../cidade/contas'
import type { Obra } from './obra'

const VOLTA = Math.PI * 2
const PONTOS_DA_TERRA = 72

/** Uma mancha de terra: um retângulo de cantos redondos com ondas. `quanto` = o quanto a costa entra e sai (0 a 1). */
export function terraTorta(o: Obra, [cx, cy]: Ponto, [rx, ry]: Ponto, quanto = 0.5, quadrada = 3): Ponto[] {
  const ondas = [2, 3, 5, 8].map((n, i) => ({ n, fase: o.entre(0, VOLTA), forca: [0.05, 0.05, 0.03, 0.018][i] * quanto * 2 }))
  return Array.from({ length: PONTOS_DA_TERRA }, (_, i): Ponto => {
    const a = (i / PONTOS_DA_TERRA) * VOLTA
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const ate = 1 / (Math.abs(c) ** quadrada + Math.abs(s) ** quadrada) ** (1 / quadrada)
    const onda = 1 - ondas.reduce((soma, { forca }) => soma + forca, 0) + ondas.reduce((soma, { n, fase, forca }) => soma + forca * Math.sin(a * n + fase), 0)
    return [Math.round((cx + c * ate * rx * onda) * 100) / 100, Math.round((cy + s * ate * ry * onda) * 100) / 100]
  })
}

/** A costa que passa pelos pontos dados, lisa (Catmull-Rom fechada). */
export function costaPelosPontos(pontos: readonly Ponto[], passos = 7): Ponto[] {
  const n = pontos.length
  return pontos.flatMap((b, i) => {
    const [a, c, d] = [pontos[(i + n - 1) % n], pontos[(i + 1) % n], pontos[(i + 2) % n]]
    return Array.from({ length: passos }, (_, k): Ponto => {
      const t = k / passos
      const em = (e: 0 | 1): number => 0.5 * (2 * b[e] + (c[e] - a[e]) * t + (2 * a[e] - 5 * b[e] + 4 * c[e] - d[e]) * t * t + (3 * b[e] - a[e] - 3 * c[e] + d[e]) * t * t * t)
      return [Math.round(em(0) * 100) / 100, Math.round(em(1) * 100) / 100]
    })
  })
}

/** O contorno encolhido ou crescido em volta do meio, em casas. */
export function comFolga(contorno: readonly Ponto[], folga: number): Ponto[] {
  const n = contorno.length
  return contorno.map(([x, y], i): Ponto => {
    const [a, b] = [contorno[(i + n - 1) % n], contorno[(i + 1) % n]]
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    // Os contornos daqui andam no sentido do relógio (o y desce): a normal de fora fica à esquerda de quem anda.
    return [Math.round((x + ((b[1] - a[1]) / l) * folga) * 100) / 100, Math.round((y - ((b[0] - a[0]) / l) * folga) * 100) / 100]
  })
}

/**
 * O polígono de um muro: `lados` cantos em volta do meio, no sentido do relógio, com o lado do portão reto e virado para o sul. O 1º lado da lista
 * (do canto 0 ao canto 1) é o do portão. `torto` = o quanto os cantos fogem do lugar (0 a 1).
 */
export function poligonoDoMuro(o: Obra, [cx, cy]: Ponto, [rx, ry]: Ponto, lados: number, ladoDoPortao: number, torto = 0.5, quadrada = 2.6): Ponto[] {
  const no = (a: number, r: number): Ponto => {
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const ate = r / (Math.abs(c) ** quadrada + Math.abs(s) ** quadrada) ** (1 / quadrada)
    return [cx + c * ate * rx, cy + s * ate * ry]
  }
  const desvio = o.entre(-0.18, 0.18) * torto * rx
  const base = cy + ry * 0.97
  const cantos: Ponto[] = [[cx + desvio + ladoDoPortao / 2, base], [cx + desvio - ladoDoPortao / 2, base]]
  // Os outros se espalham do canto esquerdo do portão ao direito, pela volta de cima.
  const [comeca, acaba] = [Math.atan2((base - cy) / ry, (cantos[1][0] - cx) / rx), Math.atan2((base - cy) / ry, (cantos[0][0] - cx) / rx) + VOLTA]
  const restam = lados - 2
  for (let i = 1; i <= restam; i += 1) {
    const passo = (acaba - comeca) / (restam + 1)
    cantos.push(no(comeca + passo * (i + o.entre(-0.22, 0.22) * torto), 1 - o.entre(0, 0.12) * torto))
  }
  return cantos.map(([x, y]) => [Math.round(x * 2) / 2, Math.round(y * 2) / 2])
}
