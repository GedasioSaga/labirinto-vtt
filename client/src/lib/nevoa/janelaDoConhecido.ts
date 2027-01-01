/**
 * A JANELA DO QUE ELA CONHECE (01/01/2027): até onde vai a peça comprida no que a jogadora recebe. O corte cai a `FOLGA` casas do
 * conhecido, debaixo da névoa, e só no lado comprido: o curto fica como é. Uma conta só para o chão (`chaoAteOndeConhece.ts`) e para as
 * outras formas (`ateOndeConhece.ts`). Pura.
 */
import type { RegionPoint } from '../../types/map'
import type { Box } from './caixas'
import type { CaixaDoConhecido } from './ondeConhece'

/** De quantas casas em diante, num dos lados, a peça é comprida. */
export const COMPRIDA = 24
/** Quantas casas além do conhecido a peça ainda vai. */
export const FOLGA = 8

/** Até onde vai a peça desta caixa; `null` = inteira. `folga`: em px, para a forma que pede mais que a de sempre. */
export function janelaDoConhecido(caixa: Box, grid: number, conhecido: CaixaDoConhecido, folga = 0): Box | null {
  const [largura, altura] = [caixa.maxX - caixa.minX, caixa.maxY - caixa.minY]
  if (!(Math.max(largura, altura) > COMPRIDA * grid)) return null
  // A peça fina corre entre duas quadras: o que ela conhece dela pode estar na do lado.
  const [emX, emY] = [largura < grid ? grid : 0, altura < grid ? grid : 0]
  const dela = conhecido({ minX: caixa.minX - emX, maxX: caixa.maxX + emX, minY: caixa.minY - emY, maxY: caixa.maxY + emY })
  if (dela === null) return null
  return naFolga(caixa, dela, grid, folga)
}

/** A mesma conta, já com a caixa do que ela conhece: para a peça girada, as duas no eixo dela. */
export function naFolga(caixa: Box, dela: Box, grid: number, folga = 0): Box | null {
  const [naLargura, naAltura] = [caixa.maxX - caixa.minX > COMPRIDA * grid, caixa.maxY - caixa.minY > COMPRIDA * grid]
  const sobra = Math.max(FOLGA * grid, folga)
  const janela: Box = {
    minX: naLargura ? Math.max(caixa.minX, dela.minX - sobra) : caixa.minX,
    maxX: naLargura ? Math.min(caixa.maxX, dela.maxX + sobra) : caixa.maxX,
    minY: naAltura ? Math.max(caixa.minY, dela.minY - sobra) : caixa.minY,
    maxY: naAltura ? Math.min(caixa.maxY, dela.maxY + sobra) : caixa.maxY,
  }
  return janela.minX === caixa.minX && janela.maxX === caixa.maxX && janela.minY === caixa.minY && janela.maxY === caixa.maxY ? null : janela
}

export const cantosDaJanela = ({ minX, maxX, minY, maxY }: Box): RegionPoint[] => [{ x: minX, y: minY }, { x: maxX, y: minY }, { x: maxX, y: maxY }, { x: minX, y: maxY }]

export const chaveDaJanela = ({ minX, maxX, minY, maxY }: Box): string => `${minX},${minY},${maxX},${maxY}`

/** Folga de conta, em px. */
const EPS = 1e-6

/** A conta do corte erra no último dígito: em cima do lado da janela, vale o lado. */
export function naBeira({ x, y }: RegionPoint, { minX, maxX, minY, maxY }: Box): RegionPoint {
  const preso = (v: number, min: number, max: number): number => (Math.abs(v - min) < EPS ? min : Math.abs(v - max) < EPS ? max : v)
  return { x: preso(x, minX, maxX), y: preso(y, minY, maxY) }
}

/** A peça pode ser um pedaço cortado na janela: num dos lados ela tem pelo menos a folga. */
export const podeSerPedaco = ({ minX, maxX, minY, maxY }: Box, grid: number): boolean => Math.max(maxX - minX, maxY - minY) >= FOLGA * grid - EPS
