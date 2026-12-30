/**
 * OLHAR PARA BAIXO, o desenho de uma abertura num canvas 2D (`aberturasNaCena.ts` o leva para o Pixi, entre o chão e
 * as fichas). Tudo em px do mapa dela, multiplicado por `k` (px do canvas por px do mapa) a partir de `(ox, oy)`.
 * Como a foto 6 do protótipo: o chão de baixo com as salas e as paredes, azulado e mais escuro quanto mais longe, a
 * sombra da fundura na beira e o parapeito claro em volta. No "Ao vivo", as fichas de lá ficam sob a tinta, apagadas.
 * A `lembrada` (à vista, longe da beira) leva por cima o escuro do que ela já viu, o mesmo da névoa.
 */
import type { BaixoNoFio } from '../../net/protocoloDaVista'
import { DEFAULT_PLAYER_SETTINGS } from '../painel/ajustes'
import { FUNDO_DO_ANDAR_DE_BAIXO, PAREDE_CLARA_DE_BAIXO, TINTA_AZUL_DE_BAIXO } from '../../lib/vista/coresDaVista'

const FUNDOS: Record<BaixoNoFio['fundo'], [string, string]> = {
  nada: ['#05060a', '#11131a'],
  brasa: ['#2a0804', '#c2461a'],
  verde: ['#04140c', '#2f7a4a'],
  andar: [FUNDO_DO_ANDAR_DE_BAIXO, '#1d3150'],
}
/** O escuro da distância, por altura: mais alto, mais longe e mais escuro. */
const ESCURO_DA_ALTURA: Record<BaixoNoFio['altura'], number> = { baixa: 0.12, media: 0.24, alta: 0.38 }
/** A sombra da fundura, em px do mapa, da beira para dentro. */
const SOMBRA_DA_BEIRA = 18
/** O parapeito: a borda escura de fora e a clara de dentro, em px do mapa. */
const BEIRA_ESCURA = { cor: 'rgb(34 24 14)', largura: 7 }
const BEIRA_CLARA = { cor: 'rgb(226 208 170)', largura: 3.5 }
/** As paredes de baixo: o traço escuro e a luz em cima, em px do mapa. */
const PAREDE_ESCURA = { cor: 'rgb(18 20 28 / 0.9)', largura: 5 }
const PAREDE_CLARA = { cor: PAREDE_CLARA_DE_BAIXO, largura: 2.2 }
/** O traço escuro em volta de cada sala de baixo, para o chão ter forma. */
const BORDA_DA_SALA = 'rgb(10 14 24 / 0.55)'
const RAIO_MINIMO_DA_FICHA = 4

export interface CaixaDaAbertura {
  x0: number
  y0: number
  x1: number
  y1: number
}

/** A caixa da abertura, com a folga do parapeito (o traço passa um pouco da beira). */
export function caixaDaAbertura(b: Pick<BaixoNoFio, 'pontos'>): CaixaDaAbertura {
  const xs = b.pontos.map((p) => p.x)
  const ys = b.pontos.map((p) => p.y)
  const folga = BEIRA_ESCURA.largura
  return { x0: Math.min(...xs) - folga, y0: Math.min(...ys) - folga, x1: Math.max(...xs) + folga, y1: Math.max(...ys) + folga }
}

type Ponto = { readonly x: number; readonly y: number }

function caminho(c: CanvasRenderingContext2D, pontos: readonly Ponto[], k: number, ox: number, oy: number): void {
  c.beginPath()
  pontos.forEach((p, i) => {
    const x = (p.x - ox) * k
    const y = (p.y - oy) * k
    if (i === 0) c.moveTo(x, y)
    else c.lineTo(x, y)
  })
  c.closePath()
}

function tracarParedes(c: CanvasRenderingContext2D, paredes: NonNullable<BaixoNoFio['paredes']>, k: number, ox: number, oy: number): void {
  c.lineCap = 'round'
  for (const traco of [PAREDE_ESCURA, PAREDE_CLARA]) {
    c.strokeStyle = traco.cor
    c.lineWidth = traco.largura * k
    c.beginPath()
    for (const [ax, ay, bx, by] of paredes) {
      c.moveTo((ax - ox) * k, (ay - oy) * k)
      c.lineTo((bx - ox) * k, (by - oy) * k)
    }
    c.stroke()
  }
}

function desenharFichas(c: CanvasRenderingContext2D, fichas: NonNullable<BaixoNoFio['fichas']>, k: number, ox: number, oy: number): void {
  for (const f of fichas) {
    const x = (f.x - ox) * k
    const y = (f.y - oy) * k
    const r = Math.max(RAIO_MINIMO_DA_FICHA, f.r * k)
    c.save()
    c.shadowColor = 'rgb(0 0 0 / 0.6)'
    c.shadowBlur = r * 0.5
    c.fillStyle = f.cor
    c.beginPath()
    c.arc(x, y, r, 0, Math.PI * 2)
    c.fill()
    c.restore()
    c.strokeStyle = '#fff'
    c.lineWidth = Math.max(1.5, r * 0.16)
    c.stroke()
    c.fillStyle = '#fff'
    c.font = `600 ${Math.round(r)}px system-ui, sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText(f.letra, x, y + r * 0.05)
  }
}

/** O andar de baixo dentro da abertura (já recortado): chão, salas, paredes, tinta azul e, no "Ao vivo", as fichas. */
function desenharAndarDeBaixo(c: CanvasRenderingContext2D, b: BaixoNoFio, k: number, ox: number, oy: number, largura: number, altura: number): void {
  for (const sala of b.salas ?? []) {
    caminho(c, sala.pontos, k, ox, oy)
    c.fillStyle = sala.cor
    c.fill()
    c.strokeStyle = BORDA_DA_SALA
    c.lineWidth = 2 * k
    c.stroke()
  }
  tracarParedes(c, b.paredes ?? [], k, ox, oy)
  // As fichas de lá antes da tinta: ficam apagadas e azuladas como o andar delas (o "G" da foto 6), nunca vivas.
  desenharFichas(c, b.fichas ?? [], k, ox, oy)
  c.fillStyle = TINTA_AZUL_DE_BAIXO
  c.fillRect(0, 0, largura, altura)
  c.fillStyle = `rgb(6 12 26 / ${ESCURO_DA_ALTURA[b.altura]})`
  c.fillRect(0, 0, largura, altura)
}

/** Uma abertura inteira no canvas `c` (do tamanho da caixa vezes `k`). */
export function desenharAbertura(c: CanvasRenderingContext2D, b: BaixoNoFio, k: number, ox: number, oy: number): void {
  const largura = c.canvas.width
  const altura = c.canvas.height
  c.save()
  caminho(c, b.pontos, k, ox, oy)
  c.clip()
  const [perto, longe] = FUNDOS[b.alcanca ? b.fundo : 'nada']
  const g = c.createRadialGradient(largura / 2, altura / 2, 0, largura / 2, altura / 2, Math.max(largura, altura) * 0.7)
  g.addColorStop(0, longe)
  g.addColorStop(1, perto)
  c.fillStyle = g
  c.fillRect(0, 0, largura, altura)
  if (b.alcanca && b.fundo === 'andar') desenharAndarDeBaixo(c, b, k, ox, oy, largura, altura)
  if (b.lembrada === true) {
    c.fillStyle = `rgb(0 0 0 / ${1 - DEFAULT_PLAYER_SETTINGS.exploredBrightness})`
    c.fillRect(0, 0, largura, altura)
  }
  // A fundura: uma sombra larga na beira, borrada para dentro (só a metade de dentro fica, pelo recorte).
  caminho(c, b.pontos, k, ox, oy)
  c.shadowColor = 'rgb(0 0 0 / 0.9)'
  c.shadowBlur = SOMBRA_DA_BEIRA * k
  c.strokeStyle = 'rgb(0 0 0 / 0.55)'
  c.lineWidth = SOMBRA_DA_BEIRA * k
  c.stroke()
  c.restore()
  // O parapeito em volta, por cima da beira.
  c.lineJoin = 'round'
  for (const traco of [BEIRA_ESCURA, BEIRA_CLARA]) {
    caminho(c, b.pontos, k, ox, oy)
    c.strokeStyle = traco.cor
    c.lineWidth = traco.largura * k
    c.stroke()
  }
}
