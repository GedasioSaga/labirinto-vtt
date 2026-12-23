/**
 * O BRILHO DO AVISO DE USO: a luz que morre macia em volta do contorno e a bolinha de luz atrás da seta. São imagens
 * pequenas e brancas, pintadas uma vez (o borrão é o da sombra do canvas 2D) e tingidas da cor do aviso: nada de filtro por
 * quadro, e canto fechado ou pé fino não dobra a luz sobre si mesma, como dobraria uma faixa de geometria.
 */
import { Sprite, Texture } from 'pixi.js'
import type { RegionPoint } from '../../types/map'

/** Quanto a luz anda para fora do contorno, em casas (ou em espessuras da linha, de longe). */
const ALCANCE_EM_CASAS = 0.2
const ALCANCE_EM_LINHAS = 5
/** A luz é macia: poucos pontos por casa bastam. A peça grande não passa do teto. */
const PONTOS_POR_CASA = 40
const LADO_MAXIMO_PX = 320
/** As duas demãos, em fração do alcance: a de perto da linha, forte, e a de longe, fraca. */
const DEMAOS: readonly { traco: number; borrao: number; alfa: number }[] = [
  { traco: 0.5, borrao: 0.95, alfa: 0.62 },
  { traco: 0.34, borrao: 0.36, alfa: 0.6 },
]
const LADO_DA_BOLA = 64
const FORCA_DA_BOLA = 0.42

function novaTela(largura: number, altura: number): CanvasRenderingContext2D | null {
  const tela = document.createElement('canvas')
  tela.width = largura
  tela.height = altura
  return tela.getContext('2d')
}

/** O brilho dos anéis, no lugar deles no mundo; a textura é só dele (`destroy({ texture: true, textureSource: true })`). */
export function spriteDoBrilho(aneis: readonly (readonly RegionPoint[])[], caixa: { x0: number; y0: number; x1: number; y1: number }, grid: number, espessura: number): Sprite | null {
  const alcance = Math.max(ALCANCE_EM_CASAS * grid, ALCANCE_EM_LINHAS * espessura)
  const margem = alcance * 1.6
  const [largura, altura] = [caixa.x1 - caixa.x0 + margem * 2, caixa.y1 - caixa.y0 + margem * 2]
  const k = Math.min(PONTOS_POR_CASA / grid, LADO_MAXIMO_PX / Math.max(largura, altura))
  const g = novaTela(Math.max(1, Math.ceil(largura * k)), Math.max(1, Math.ceil(altura * k)))
  if (g === null) return null
  const forma = new Path2D()
  // Desenhado fora da tela, à esquerda: só a sombra, que é o borrão, cai dentro dela.
  const fora = g.canvas.width + 8
  for (const anel of aneis) {
    anel.forEach((p, i) => {
      const [x, y] = [(p.x - caixa.x0 + margem) * k - fora, (p.y - caixa.y0 + margem) * k]
      if (i === 0) forma.moveTo(x, y)
      else forma.lineTo(x, y)
    })
    forma.closePath()
  }
  g.lineJoin = 'round'
  g.strokeStyle = '#fff'
  g.shadowOffsetX = fora
  for (const { traco, borrao, alfa } of DEMAOS) {
    g.lineWidth = traco * alcance * k
    g.shadowBlur = borrao * alcance * k
    g.shadowColor = `rgba(255, 255, 255, ${alfa})`
    g.stroke(forma)
  }
  const sprite = new Sprite({ texture: Texture.from(g.canvas, true), x: caixa.x0 - margem, y: caixa.y0 - margem })
  sprite.scale.set(1 / k)
  return sprite
}

let bola: Texture | null = null

/** A bolinha de luz atrás da seta: uma textura só, de todas as setas. */
export function texturaDaBola(): Texture {
  if (bola !== null) return bola
  const g = novaTela(LADO_DA_BOLA, LADO_DA_BOLA)
  if (g === null) return Texture.WHITE
  const meio = LADO_DA_BOLA / 2
  const luz = g.createRadialGradient(meio, meio, 0, meio, meio, meio)
  for (const d of [0, 0.25, 0.5, 0.75, 1]) luz.addColorStop(d, `rgba(255, 255, 255, ${FORCA_DA_BOLA * (1 - d) ** 2})`)
  g.fillStyle = luz
  g.fillRect(0, 0, LADO_DA_BOLA, LADO_DA_BOLA)
  bola = Texture.from(g.canvas)
  return bola
}
