/** O RELEVO SEM TEXTURA: uma cor por célula em cada plano. É o que se vê antes de o primeiro azulejo chegar, e a miniatura. Puro. */
import { entre } from '../../regras/cidade/contas'
import type { RelevoParaPintar } from './cenaDaPintura'
import { materialDaTinta, NA_BASE, NO_CHAO, planoDaTinta, type Rgb } from './medidas'

/** Na ordem de `MATERIAIS`: o chão e a pedra em pé. */
const CHAO: readonly Rgb[] = [[92, 104, 54], [176, 150, 112], [166, 158, 144], [206, 182, 138], [214, 222, 230], [92, 84, 88], [172, 196, 210], [104, 98, 95]]
const FACE: readonly Rgb[] = [[70, 62, 57], [78, 55, 42], [68, 63, 61], [96, 72, 48], [74, 84, 98], [52, 45, 52], [68, 96, 120], [58, 53, 54]]
/** Quanto cada andar clareia o chão que não é deste pintor. */
const POR_ANDAR = 5

export interface PlanosLisos {
  readonly base: Uint8Array
  readonly chao: Uint8Array
  readonly pedra: Uint8Array
}

/** RGBA já vezes a opacidade, um pixel por célula. */
export function relevoLiso({ L, A, H, tinta, rocha, face }: RelevoParaPintar): PlanosLisos {
  const novo = (): Uint8Array => new Uint8Array(L * A * 4)
  const planos: PlanosLisos = { base: novo(), chao: novo(), pedra: novo() }
  const por = (px: Uint8Array, q: number, [r, g, b]: Rgb): void => {
    px[q * 4] = r
    px[q * 4 + 1] = g
    px[q * 4 + 2] = b
    px[q * 4 + 3] = 255
  }
  for (let q = 0; q < L * A; q += 1) {
    const plano = planoDaTinta(tinta[q])
    if (plano === NA_BASE) por(planos.base, q, CHAO[materialDaTinta(tinta[q]) - 1])
    else if (plano === NO_CHAO) por(planos.chao, q, CHAO[materialDaTinta(tinta[q]) - 1])
    if (face[q] === 1) por(planos.pedra, q, FACE[Math.max(1, rocha[q]) - 1])
    else if (H[q] !== 0) {
      // Sem opacidade, só luz: o alto clareia o que estiver embaixo. O fundo escurece.
      const luz = entre(H[q] * POR_ANDAR, 0, 60)
      planos.pedra.fill(luz, q * 4, q * 4 + 3)
      planos.pedra[q * 4 + 3] = entre(-H[q] * 14, 0, 90)
    }
  }
  return planos
}
