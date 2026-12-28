/**
 * A MESA DO PACHINKO PARADA, no canvas: o fundo, o trilho, a moldura dos números, as bocas e os pregos. Só se desenha ao abrir, ao
 * mudar de tamanho e quando o mestre muda o vão da boca do meio. O que se mexe é de `pintura.ts`.
 *
 * As cores são as do móvel do mapa (`maquinaDePachinko`): o azul, os pregos dourados, a tela clara de moldura rosa e as bocas. Sem contorno preto: cada peça se separa
 * do fundo por luz e sombra.
 */
import { ALTURA, AMORTECEDOR, ARCO, LARGURA, LUGAR_DA_BOCA, mesaCom, RAIO_DO_PREGO, TELA, TRILHOS, type Parede } from '../../../regras/cassino/pachinko/mesa'

/** Onde ficam os três números, dentro da moldura. */
export const JANELAS = { x: 163, y: 194, w: 48, h: 98, passo: 53 } as const
/** As luzes dos giros que esperam a vez. */
export const LUZ_DA_RESERVA = { x: 207, y: 311, passo: 22, r: 5 } as const

const ACO = ['#eef2f5', '#aab4bd', '#66717c'] as const
const OURO = ['#ffe7a3', '#d9a036', '#8a5c14'] as const
const FAIXAS_DO_SOL = 28

/** O vidro: o arco em cima, duas paredes retas embaixo. */
function vidro(c: CanvasRenderingContext2D): void {
  const { x, y, raio } = ARCO
  c.beginPath()
  c.moveTo(x - raio, ALTURA)
  c.lineTo(x - raio, y)
  c.arc(x, y, raio, Math.PI, 0)
  c.lineTo(x + raio, ALTURA)
  c.closePath()
}

function degrade(c: CanvasRenderingContext2D, y1: number, y2: number, cores: readonly string[]): CanvasGradient {
  const g = c.createLinearGradient(0, y1, 0, y2)
  cores.forEach((cor, i) => g.addColorStop(i / (cores.length - 1), cor))
  return g
}

/** Uma vareta de metal: a sombra no fundo, o corpo e o fio de luz em cima. */
function vareta(c: CanvasRenderingContext2D, { x1, y1, x2, y2 }: Parede, cores: readonly [string, string, string]): void {
  c.lineCap = 'round'
  for (const [cor, largura, dx, dy] of [['rgba(4, 8, 20, 0.45)', 6, 3, 5], [cores[2], 6, 0, 0.8], [cores[1], 4.4, 0, 0], [cores[0], 1.3, -0.4, -1.3]] as const) {
    c.strokeStyle = cor
    c.lineWidth = largura
    c.beginPath()
    c.moveTo(x1 + dx, y1 + dy)
    c.lineTo(x2 + dx, y2 + dy)
    c.stroke()
  }
}

function fundo(c: CanvasRenderingContext2D): void {
  const luz = c.createRadialGradient(240, 240, 20, 240, 250, 340)
  luz.addColorStop(0, '#3c67ad')
  luz.addColorStop(0.5, '#21407c')
  luz.addColorStop(1, '#121f45')
  c.fillStyle = luz
  c.fillRect(0, 0, LARGURA, ALTURA)
  // Os raios de sol das máquinas antigas, um fio mais claros que o fundo.
  c.fillStyle = 'rgba(150, 200, 255, 0.075)'
  for (let i = 0; i < FAIXAS_DO_SOL; i += 2) {
    const [a, b] = [(i / FAIXAS_DO_SOL) * 2 * Math.PI, ((i + 1) / FAIXAS_DO_SOL) * 2 * Math.PI]
    c.beginPath()
    c.moveTo(240, 250)
    c.lineTo(240 + 520 * Math.cos(a), 250 + 520 * Math.sin(a))
    c.lineTo(240 + 520 * Math.cos(b), 250 + 520 * Math.sin(b))
    c.fill()
  }
  // O ralo: a mesa escurece para onde a bola perdida vai.
  c.fillStyle = degrade(c, 490, ALTURA, ['rgba(6, 9, 22, 0)', 'rgba(6, 9, 22, 0.72)', '#05070f'])
  c.fillRect(0, 490, LARGURA, ALTURA - 490)
}

function trilhoRedondo(c: CanvasRenderingContext2D): void {
  const { x, y, raio } = ARCO
  const passar = (r: number): void => {
    c.beginPath()
    c.moveTo(x - r, ALTURA)
    c.lineTo(x - r, y)
    c.arc(x, y, r, Math.PI, 0)
    c.lineTo(x + r, ALTURA)
    c.stroke()
  }
  c.lineCap = 'butt'
  c.strokeStyle = 'rgba(4, 8, 20, 0.35)'
  c.lineWidth = 12
  passar(raio - 6)
  c.strokeStyle = degrade(c, 0, ALTURA, [OURO[0], OURO[1], OURO[2]])
  c.lineWidth = 5
  passar(raio + 0.5)
  c.strokeStyle = 'rgba(255, 246, 214, 0.75)'
  c.lineWidth = 1.2
  passar(raio - 1)
}

function moldura(c: CanvasRenderingContext2D): void {
  const passar = (): void => {
    c.beginPath()
    TELA.forEach(({ x, y }, i) => (i === 0 ? c.moveTo(x, y) : c.lineTo(x, y)))
    c.closePath()
  }
  c.save()
  c.translate(4, 7)
  c.fillStyle = 'rgba(4, 8, 20, 0.4)'
  passar()
  c.fill()
  c.restore()
  c.fillStyle = degrade(c, 146, 330, ['#f58fbb', '#d4568f', '#9c2f66'])
  passar()
  c.fill()
  c.lineJoin = 'round'
  c.strokeStyle = degrade(c, 146, 330, ['#ffd9e8', '#f29ac0', '#b8487f'])
  c.lineWidth = 4
  c.stroke()
  // O frontão: uma estrela de latão acima dos números.
  c.fillStyle = OURO[0]
  c.beginPath()
  for (let i = 0; i < 10; i++) {
    const [a, r] = [(i / 10) * 2 * Math.PI - Math.PI / 2, i % 2 === 0 ? 11 : 4.6]
    c.lineTo(240 + r * Math.cos(a), 173 + r * Math.sin(a))
  }
  c.fill()
  c.fillStyle = '#6d1f47'
  c.beginPath()
  c.roundRect(JANELAS.x - 5, JANELAS.y - 5, JANELAS.passo * 2 + JANELAS.w + 10, JANELAS.h + 10, 6)
  c.fill()
}

/** Uma boca em forma de tulipa, com a beira de latão. A bola some dentro dela. */
function tulipa(c: CanvasRenderingContext2D, { x, y, meia }: { x: number; y: number; meia: number }, cores: readonly [string, string]): void {
  const [aba, pe] = [meia + 5, meia * 0.72]
  const corpo = (): void => {
    c.beginPath()
    c.moveTo(x - aba, y - 4)
    c.bezierCurveTo(x - aba, y + 12, x - pe, y + 14, x - pe, y + 24)
    c.lineTo(x + pe, y + 24)
    c.bezierCurveTo(x + pe, y + 14, x + aba, y + 12, x + aba, y - 4)
    c.closePath()
  }
  c.save()
  c.translate(3, 5)
  c.fillStyle = 'rgba(4, 8, 20, 0.42)'
  corpo()
  c.fill()
  c.restore()
  c.fillStyle = degrade(c, y - 4, y + 24, cores)
  corpo()
  c.fill()
  c.fillStyle = 'rgba(6, 8, 18, 0.82)'
  c.beginPath()
  c.ellipse(x, y - 3, aba - 2, 4.4, 0, 0, 2 * Math.PI)
  c.fill()
  c.strokeStyle = OURO[1]
  c.lineWidth = 2.6
  c.beginPath()
  c.ellipse(x, y - 3, aba - 1, 4.8, 0, 0, Math.PI)
  c.stroke()
  c.fillStyle = 'rgba(255, 255, 255, 0.28)'
  c.beginPath()
  c.ellipse(x - aba * 0.5, y + 7, 1.8, 6, 0.25, 0, 2 * Math.PI)
  c.fill()
}

function prego(c: CanvasRenderingContext2D, x: number, y: number): void {
  c.fillStyle = 'rgba(4, 8, 20, 0.45)'
  c.beginPath()
  c.ellipse(x + 2.4, y + 3.8, 3, 2.4, 0.9, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = OURO[2]
  c.beginPath()
  c.arc(x, y, RAIO_DO_PREGO + 0.7, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = OURO[1]
  c.beginPath()
  c.arc(x - 0.3, y - 0.4, RAIO_DO_PREGO, 0, 2 * Math.PI)
  c.fill()
  c.fillStyle = OURO[0]
  c.beginPath()
  c.arc(x - 0.8, y - 1, 1, 0, 2 * Math.PI)
  c.fill()
}

/** A mesa inteira, sem nada que se mexa. `k` = pontos do canvas por unidade da mesa. */
export function pintarMesaParada(c: CanvasRenderingContext2D, k: number, folga: number): void {
  c.setTransform(1, 0, 0, 1, 0, 0)
  c.clearRect(0, 0, c.canvas.width, c.canvas.height)
  c.setTransform(k, 0, 0, k, 0, 0)
  c.save()
  vidro(c)
  c.clip()
  fundo(c)
  c.restore()
  trilhoRedondo(c)
  moldura(c)
  for (const trilho of TRILHOS) vareta(c, trilho, ACO)
  vareta(c, AMORTECEDOR, ['#ff9a8e', '#c8303a', '#6f121a'])
  tulipa(c, LUGAR_DA_BOCA.esquerda, ['#f58fbb', '#a3356b'])
  tulipa(c, LUGAR_DA_BOCA.direita, ['#f58fbb', '#a3356b'])
  tulipa(c, LUGAR_DA_BOCA.meio, ['#f0585f', '#8f1f2b'])
  for (const { x, y } of mesaCom(folga).pregos) prego(c, x, y)
}
