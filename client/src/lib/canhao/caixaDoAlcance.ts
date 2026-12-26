/**
 * A VISTA QUE MOSTRA O ALCANCE (26/12/2026, `tela.js:44` do protótipo): o retângulo do mapa em que ela pode mirar, com a peça
 * e a ficha dela inteiras, e a câmera que o põe no que os controles deixam livre. Só abre: nunca aproxima.
 */
import type { CanhaoResolvido, Ponto } from '../../regras/canhao'
import type { Prop, Token } from '../../types/map'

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

/** A folga até a beira da área livre, em casas. */
const FOLGA_CASAS = 0.4
const PASSOS = 24
/** A caixa que passa da área livre por até isto já cabe, em px. */
const SOBRA_PX = 2
/** O mapa mais longe que a página mostra (`MIN_SCALE`, `pixi/world.ts`). */
const ESCALA_MINIMA = 0.1
/** O vão entre a vista e o controle que a tapa, em px. */
const VAO_PX = 16
/** O anel de seleção em volta da ficha e o nome embaixo dela, em casas. */
const ANEL_CASAS = 0.15
/** Sobrou menos que isto de tela, em px: não há onde mostrar nada, e a câmera fica como está. */
const LIVRE_MINIMO_PX = 80
const NOME_CASAS = 0.6

const juntar = (pontos: readonly Ponto[]): CaixaDoAlcance => {
  const xs = pontos.map((p) => p.x)
  const ys = pontos.map((p) => p.y)
  return { minX: Math.min(...xs), minY: Math.min(...ys), maxX: Math.max(...xs), maxY: Math.max(...ys) }
}
const cantos = (c: CaixaDoAlcance): Ponto[] => [{ x: c.minX, y: c.minY }, { x: c.maxX, y: c.maxY }]

/** A peça no mapa, virada como está; `boca` = a ponta do cano no desenho, que na vista 3/4 sobe para fora dela. */
export function caixaDaPeca(p: Pick<Prop, 'x' | 'y' | 'width' | 'height' | 'rotation'>, boca: Ponto): CaixaDoAlcance {
  const giro = ((p.rotation ?? 0) * Math.PI) / 180
  const c = Math.abs(Math.cos(giro))
  const s = Math.abs(Math.sin(giro))
  const w = (p.width * c + p.height * s) / 2
  const h = (p.width * s + p.height * c) / 2
  return juntar([{ x: p.x - w, y: p.y - h }, { x: p.x + w, y: p.y + h }, boca])
}

/** A ficha com o anel e o nome. */
export function caixaDaFicha(t: Pick<Token, 'x' | 'y' | 'size'>, grid: number): CaixaDoAlcance {
  const meia = (t.size / 2 + ANEL_CASAS) * grid
  return { minX: t.x - meia, minY: t.y - meia, maxX: t.x + meia, maxY: t.y + meia + NOME_CASAS * grid }
}

/** O arco inteiro do alcance e o que está `junto` (a peça e a ficha dela). */
export function caixaDoAlcance(c: Pick<CanhaoResolvido, 'abertura' | 'max'>, origem: Ponto, frente: number, grid: number, junto: readonly CaixaDoAlcance[] = []): CaixaDoAlcance {
  const meia = (Math.min(c.abertura, 360) * Math.PI) / 360
  const arco = Array.from({ length: PASSOS + 1 }, (_, i) => {
    const a = frente - meia + (2 * meia * i) / PASSOS
    return { x: origem.x + Math.cos(a) * c.max * grid, y: origem.y + Math.sin(a) * c.max * grid }
  })
  const tudo = juntar([origem, ...arco, ...junto.flatMap(cantos)])
  const folga = FOLGA_CASAS * grid
  return { minX: tudo.minX - folga, minY: tudo.minY - folga, maxX: tudo.maxX + folga, maxY: tudo.maxY + folga }
}

const largura = (c: CaixaDoAlcance) => c.maxX - c.minX
const altura = (c: CaixaDoAlcance) => c.maxY - c.minY

/** O que sobra da tela com estes controles por cima: cada um tira o lado que custa menos área. */
export function tirarDaTela(tela: CaixaDoAlcance, tapam: readonly CaixaDoAlcance[]): CaixaDoAlcance {
  return tapam.reduce((livre, o) => {
    if (o.maxX <= livre.minX || o.minX >= livre.maxX || o.maxY <= livre.minY || o.minY >= livre.maxY) return livre
    const sobras: CaixaDoAlcance[] = [
      { ...livre, minX: Math.max(livre.minX, o.maxX + VAO_PX) }, { ...livre, maxX: Math.min(livre.maxX, o.minX - VAO_PX) },
      { ...livre, minY: Math.max(livre.minY, o.maxY + VAO_PX) }, { ...livre, maxY: Math.min(livre.maxY, o.minY - VAO_PX) },
    ]
    const area = (c: CaixaDoAlcance) => Math.max(largura(c), 0) * Math.max(altura(c), 0)
    return sobras.reduce((a, b) => (area(b) > area(a) ? b : a))
  }, tela)
}

/** A câmera que mostra a caixa inteira em `livre` (px da tela); `null` = já cabe. `forca` de 0 a 1 diz quanto do caminho ela anda. */
export function cameraQueMostra(caixa: CaixaDoAlcance, antes: CameraDoMapa, livre: CaixaDoAlcance, forca: number): CameraDoMapa | null {
  const cabe =
    antes.x + caixa.minX * antes.scale >= livre.minX - SOBRA_PX && antes.x + caixa.maxX * antes.scale <= livre.maxX + SOBRA_PX &&
    antes.y + caixa.minY * antes.scale >= livre.minY - SOBRA_PX && antes.y + caixa.maxY * antes.scale <= livre.maxY + SOBRA_PX
  if (cabe || forca <= 0 || Math.min(largura(livre), altura(livre)) < LIVRE_MINIMO_PX) return null
  const inteira = Math.max(ESCALA_MINIMA, Math.min(antes.scale, largura(livre) / largura(caixa), altura(livre) / altura(caixa)))
  const vai = { x: (livre.minX + livre.maxX) / 2 - ((caixa.minX + caixa.maxX) / 2) * inteira, y: (livre.minY + livre.maxY) / 2 - ((caixa.minY + caixa.maxY) / 2) * inteira }
  const entre = (a: number, b: number) => a + (b - a) * forca
  return { x: entre(antes.x, vai.x), y: entre(antes.y, vai.y), scale: entre(antes.scale, inteira) }
}
