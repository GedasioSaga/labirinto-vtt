/**
 * As versões da MANCHA DE LUMINOL (28/12/2026): a 1ª, a mancha, é o desenho de `../manchaDeLuminol.ts`.
 *
 * - RESPINGOS: as gotas que voaram de um canto, cada uma com a cauda para longe dele.
 * - PANO PASSADO: as voltas do pano que tentou limpar, com as falhas da trama e uma mão marcada na beira.
 */
import { acender, PEGADA_DO_LUMINOL, porRespingos, type Respingo } from '../manchaDeLuminol'
import { comBeira } from '../apoioDaPericia'
import type { MontarMovel } from '../contexto'
import { cadeia, elipse, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const escala = (c: Parameters<MontarMovel>[0]): number => Math.min(c.w / PEGADA_DO_LUMINOL[0], c.h / PEGADA_DO_LUMINOL[1])

/** De onde as gotas voaram, em frações da meia pegada: o canto de baixo, à esquerda. */
const ORIGEM: Ponto = [-0.92, 0.86]
/** As gotas: o rumo (radianos), a distância até a origem (frações) e o raio (px). */
const VOO: readonly (readonly [number, number, number])[] = [
  [-0.36, 0.34, 2.1], [-0.78, 0.4, 2.4], [-1.16, 0.36, 1.9], [-0.2, 0.66, 1.7], [-0.5, 0.68, 2.3], [-0.84, 0.74, 1.9], [-1.2, 0.76, 1.6],
  [-0.1, 1, 1.3], [-0.34, 1.06, 1.8], [-0.6, 1.02, 1.4], [-0.78, 1.16, 1.7], [-1.04, 1.12, 1.3], [-0.24, 1.4, 1.2], [-0.46, 1.42, 1.5],
  [-0.68, 1.5, 1.2], [-0.88, 1.52, 1], [-0.36, 1.74, 1], [-0.56, 1.82, 1.2], [-0.76, 1.9, 0.9], [-1.32, 1.3, 0.9],
]
const RESPINGOS: readonly Respingo[] = VOO.map(([rumo, longe, r]) => [ORIGEM[0] + Math.cos(rumo) * longe, ORIGEM[1] + Math.sin(rumo) * longe, r, r * longe * 1.5, rumo])

const respingos: MontarMovel = (c, cena) => porRespingos(c, cena, escala(c), RESPINGOS)

/** As voltas do pano, em frações da meia pegada: vai e vem, cada uma um pouco abaixo. */
const VOLTAS_DO_PANO: readonly (readonly Ponto[])[] = [
  [[-0.72, -0.34], [-0.36, -0.66], [0.12, -0.68], [0.56, -0.4]],
  [[0.66, -0.12], [0.24, -0.34], [-0.26, -0.28], [-0.7, 0.06]],
  [[-0.6, 0.42], [-0.16, 0.1], [0.32, 0.1], [0.74, 0.3]],
  [[0.6, 0.66], [0.16, 0.46], [-0.3, 0.54], [-0.56, 0.74]],
]

const panoPassado: MontarMovel = (c, cena) => {
  const k = escala(c)
  VOLTAS_DO_PANO.forEach((volta, i) => {
    const eixo = volta.map(([x, y]): Ponto => [x * c.hw, y * c.hh])
    // Quatro fios da trama por volta: lado a lado, cada um com a sua falha.
    for (let fio = 0; fio < 4; fio += 1) {
      const desvio = (fio - 1.5) * 2 * k
      acender(c, cena, comBeira(cadeia(eixo.map(([x, y], j): Ponto => [x + desvio * 0.35, y + desvio + (j % 2) * 0.5 * k]), 0.85 * k), 0.7 * k, 3.1 + i * 5 + fio, 0.24), 0.9 * k, 0.72 - i * 0.05, 10 + i * 4 + fio)
    }
  })
  // Os quatro dedos de quem se apoiou para esfregar.
  for (const [i, [x, y]] of ([[0.86, -0.42], [0.9, -0.24], [0.9, -0.06], [0.86, 0.1]] as const).entries()) acender(c, cena, elipse(x * c.hw, y * c.hh, 2 * k, 1.35 * k), 3 * k, 1, 40 + i)
}

export const versoesDaManchaDeLuminol = { respingos, panoPassado } as const satisfies VersoesDesenhadas
