/**
 * A PLANTA DAS ILHAS por cima do mapa, enquanto a alça anda: só a terra, as casas em pontos e as ligações, em traço cheio
 * (ponte) ou tracejado (barco). O mapa novo pode ser maior: a planta inteira cabe no lugar do mapa que está na tela.
 */
import { comprimento, sorte } from '../contas.js'

const [MAR, AREIA, MATO, CASA, LIGA] = ['rgba(30, 88, 108, 0.94)', '#e2cf9f', '#93b172', '#b5654a', '#f3e6c8']
/** Mais mar que isto entre duas ilhas e a ligação de fábrica é uma balsa. */
const PONTE_ATE = 26
const VOLTA_DE_OURO = 2.4

export function desenharPlanta(ctx, vista, mapa, planta) {
  const cabe = Math.min(mapa.largura / planta.largura, mapa.altura / planta.altura)
  const s = vista.escala * cabe
  const px = (mapa.largura - planta.largura * cabe) / 2 - vista.x
  const py = (mapa.altura - planta.altura * cabe) / 2 - vista.y
  const em = ([x, y]) => [px * vista.escala + x * s, py * vista.escala + y * s]
  const mancha = (pontos, cor) => {
    ctx.beginPath()
    for (const p of pontos) ctx.lineTo(...em(p))
    ctx.closePath()
    ctx.fillStyle = cor
    ctx.fill()
  }
  ctx.save()
  ctx.fillStyle = MAR
  ctx.fillRect(-vista.x * vista.escala, -vista.y * vista.escala, mapa.largura * vista.escala, mapa.altura * vista.escala)
  Object.assign(ctx, { lineCap: 'round', lineJoin: 'round', strokeStyle: LIGA, lineWidth: Math.max(2, 2.4 * s) })
  for (const [a, b] of planta.ligas) {
    const vao = comprimento(a.x - b.x, a.y - b.y) - a.r - b.r
    const deBarco = planta.ligacao === 'barco' || (planta.ligacao === 'algumas' && vao > PONTE_ATE)
    ctx.setLineDash(deBarco ? [2 * s, 5 * s] : [])
    ctx.beginPath()
    ctx.moveTo(...em([a.x, a.y]))
    ctx.lineTo(...em([b.x, b.y]))
    ctx.stroke()
  }
  ctx.setLineDash([])
  for (const ilha of planta.ilhas) {
    mancha(ilha.contorno(40, 1), AREIA)
    mancha(ilha.contorno(40, 0.88), MATO)
    ctx.strokeStyle = MAR
    for (const { p, jeito, tamanho } of ilha.aguas) {
      if (jeito !== 'pincel') mancha(p, MAR)
      else {
        ctx.lineWidth = tamanho * s
        ctx.beginPath()
        for (const q of p) ctx.lineTo(...em(q))
        ctx.stroke()
      }
    }
    if (planta.semCasa.has(ilha.k) || ilha.oca) continue
    const quantas = Math.round(ilha.r * (ilha.k ? 0.8 : 1.2))
    ctx.fillStyle = CASA
    for (let n = 0; n < quantas; n += 1) {
      const a = n * VOLTA_DE_OURO
      const [x, y] = em(ilha.beira(a, 0.66 * Math.sqrt((n + 0.5) / quantas)))
      const l = (3 + sorte(ilha.k, n, 71) * 2.4) * s
      ctx.fillRect(x - l / 2, y - l / 2, l, l * 0.8)
    }
  }
  ctx.restore()
}
