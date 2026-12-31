/** O RELEVO SEM TEXTURA: uma cor por célula em cada plano. É o que se vê antes de o primeiro azulejo chegar, e a miniatura. Puro. */
import { entre } from '../../regras/cidade/contas'
import type { RelevoParaPintar } from './cenaDaPintura'
import { materialDaTinta, NA_BASE, NO_CHAO, planoDaTinta, type Rgb } from './medidas'

/** Na ordem de `MATERIAIS`: o chão e a pedra em pé. */
const CHAO: readonly Rgb[] = [[92, 104, 54], [176, 150, 112], [166, 158, 144], [206, 182, 138], [214, 222, 230], [92, 84, 88], [172, 196, 210], [104, 98, 95]]
const FACE: readonly Rgb[] = [[70, 62, 57], [78, 55, 42], [68, 63, 61], [96, 72, 48], [74, 84, 98], [52, 45, 52], [68, 96, 120], [58, 53, 54]]
/** Quanto cada andar clareia o chão que não é deste pintor. */
const POR_ANDAR = 5

export type PlanoLiso = 'base' | 'chao' | 'pedra'

const TODA = 255
const emRgba = (r: number, g: number, b: number, a: number): number => (r | (g << 8) | (b << 16) | (a << 24)) >>> 0
const chapada = ([r, g, b]: Rgb): number => emRgba(r, g, b, TODA)

/** A cor de uma célula num plano, em RGBA já vezes a opacidade; 0 = nada. */
export function corLisa({ H, tinta, rocha, face }: RelevoParaPintar, plano: PlanoLiso): (q: number) => number {
  if (plano !== 'pedra') {
    const este = plano === 'base' ? NA_BASE : NO_CHAO
    return (q) => (planoDaTinta(tinta[q]) === este ? chapada(CHAO[materialDaTinta(tinta[q]) - 1]) : 0)
  }
  return (q) => {
    if (face[q] === 1) return chapada(FACE[Math.max(1, rocha[q]) - 1])
    if (H[q] === 0) return 0
    // Sem opacidade, só luz: o alto clareia o que estiver embaixo. O fundo escurece.
    const luz = entre(H[q] * POR_ANDAR, 0, 60)
    return emRgba(luz, luz, luz, entre(-H[q] * 14, 0, 90))
  }
}
