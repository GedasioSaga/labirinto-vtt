/**
 * A VISTA QUE MOSTRA O ALCANCE (26/12/2026, `tela.js:44` do protótipo): o retângulo do mapa em que ela pode mirar, com a peça
 * e a ficha dela, e a câmera que o põe inteiro no que os controles deixam livre. Só abre: nunca aproxima.
 */
import type { CanhaoResolvido, Ponto } from '../../regras/canhao'

/** A câmera da página (`pixi/world.ts`). */
export interface CameraDoMapa {
  readonly x: number
  readonly y: number
  readonly scale: number
}

export interface CaixaDoAlcance {
  readonly minX: number
  readonly minY: number
  readonly maxX: number
  readonly maxY: number
}

/** A peça e quem está nela, em volta da boca, e a folga até a beira da área livre, em casas. */
const PECA_CASAS = 2.4
const FOLGA_CASAS = 0.4
const PASSOS = 24
/** A caixa que passa da área livre por até isto já cabe, em px. */
const SOBRA_PX = 8
/** O mapa mais longe que a página mostra (`MIN_SCALE`, `pixi/world.ts`). */
const ESCALA_MINIMA = 0.1

export function caixaDoAlcance(c: Pick<CanhaoResolvido, 'abertura' | 'max'>, origem: Ponto, frente: number, grid: number): CaixaDoAlcance {
  const meia = (Math.min(c.abertura, 360) * Math.PI) / 360
  const pontos = Array.from({ length: PASSOS + 1 }, (_, i) => {
    const a = frente - meia + (2 * meia * i) / PASSOS
    return { x: origem.x + Math.cos(a) * c.max * grid, y: origem.y + Math.sin(a) * c.max * grid }
  })
  const peca = PECA_CASAS * grid
  const xs = [...pontos.map((p) => p.x), origem.x - peca, origem.x + peca]
  const ys = [...pontos.map((p) => p.y), origem.y - peca, origem.y + peca]
  const folga = FOLGA_CASAS * grid
  return { minX: Math.min(...xs) - folga, minY: Math.min(...ys) - folga, maxX: Math.max(...xs) + folga, maxY: Math.max(...ys) + folga }
}

/** A câmera que mostra a caixa inteira em `livre` (px da tela); `null` = já cabe. `forca` de 0 a 1 diz quanto do caminho ela anda. */
export function cameraQueMostra(caixa: CaixaDoAlcance, antes: CameraDoMapa, livre: CaixaDoAlcance, forca: number): CameraDoMapa | null {
  const cabe =
    antes.x + caixa.minX * antes.scale >= livre.minX - SOBRA_PX && antes.x + caixa.maxX * antes.scale <= livre.maxX + SOBRA_PX &&
    antes.y + caixa.minY * antes.scale >= livre.minY - SOBRA_PX && antes.y + caixa.maxY * antes.scale <= livre.maxY + SOBRA_PX
  if (cabe || forca <= 0) return null
  const inteira = Math.max(ESCALA_MINIMA, Math.min(antes.scale, (livre.maxX - livre.minX) / (caixa.maxX - caixa.minX), (livre.maxY - livre.minY) / (caixa.maxY - caixa.minY)))
  const vai = { x: (livre.minX + livre.maxX) / 2 - ((caixa.minX + caixa.maxX) / 2) * inteira, y: (livre.minY + livre.maxY) / 2 - ((caixa.minY + caixa.maxY) / 2) * inteira }
  const entre = (a: number, b: number) => a + (b - a) * forca
  return { x: entre(antes.x, vai.x), y: entre(antes.y, vai.y), scale: entre(antes.scale, inteira) }
}
