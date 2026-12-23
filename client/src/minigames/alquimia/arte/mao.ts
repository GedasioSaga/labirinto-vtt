import { type Entrada } from '../sim'
import { roda, elipse, linear, type Pincel } from './pincel'

/** A AMPULHETA e A MÃO do "Ver como é". */

/** Ampulheta: areia de cima é o tempo que falta. */
export function ampulheta(c: Pincel, x: number, y: number, resta: number): void {
  c.save()
  c.translate(x, y)
  c.fillStyle = 'rgba(14,10,7,.58)'
  roda(c, 0, 0, 30)
  c.fill()
  const cor = resta < 0.2 ? '#e2645a' : '#e0b872'
  c.save()
  c.beginPath()
  c.moveTo(-11, -17)
  c.lineTo(11, -17)
  c.lineTo(1.6, 0)
  c.lineTo(11, 17)
  c.lineTo(-11, 17)
  c.lineTo(-1.6, 0)
  c.closePath()
  c.fillStyle = 'rgba(230,238,232,.14)'
  c.fill()
  c.clip()
  c.fillStyle = cor
  c.fillRect(-12, -17 * resta, 24, 17 * resta)
  c.fillRect(-12, 17 - 15 * (1 - resta), 24, 17)
  if (resta > 0.01) c.fillRect(-0.7, 0, 1.4, 17)
  c.restore()
  c.strokeStyle = '#b98a45'
  c.lineWidth = 3
  c.lineCap = 'round'
  for (const h of [-18, 18]) {
    c.beginPath()
    c.moveTo(-13, h)
    c.lineTo(13, h)
    c.stroke()
  }
  c.restore()
}

function silhueta(c: Pincel): void {
  c.beginPath()
  c.arc(0, 9, 9.5, Math.PI, 0)
  c.lineTo(10, 47)
  c.quadraticCurveTo(20, 38, 26, 50)
  c.quadraticCurveTo(37, 43, 41, 56)
  c.quadraticCurveTo(52, 52, 53, 67)
  c.bezierCurveTo(54, 88, 47, 98, 44, 118)
  c.lineTo(4, 118)
  c.bezierCurveTo(0, 102, -18, 92, -31, 72)
  c.bezierCurveTo(-37, 62, -28, 55, -20, 61)
  c.quadraticCurveTo(-13, 66, -9.5, 73)
  c.closePath()
}

/** A ponta do dedo é o ponteiro. Anel cheio = botão apertado. O rastro mostra o gesto; o aro mostra a coisa de que se fala. */
export function mostra(c: Pincel, m: Entrada, rastro: readonly { x: number; y: number }[], alvo: { x: number; y: number; r: number } | null, t: number, calmo: boolean): void {
  if (alvo) {
    const r = alvo.r * (calmo ? 1 : 1 + Math.sin(t * 5) * 0.05)
    const aro: readonly (readonly [cor: string, largura: number])[] = [['rgba(20,12,6,.6)', 9], ['#ffd48a', 4.5]]
    for (const [cor, w] of aro) {
      c.strokeStyle = cor
      c.lineWidth = w
      roda(c, alvo.x, alvo.y, r)
      c.stroke()
    }
  }
  c.lineCap = 'round'
  for (let i = 1; i < rastro.length; i += 1) {
    const a = i / rastro.length
    c.strokeStyle = `rgba(255,214,140,${0.6 * a * a})`
    c.lineWidth = 2 + 5 * a
    c.beginPath()
    c.moveTo(rastro[i - 1].x, rastro[i - 1].y)
    c.lineTo(rastro[i].x, rastro[i].y)
    c.stroke()
  }
  c.save()
  c.translate(m.x, m.y)
  if (m.aperta) {
    c.fillStyle = 'rgba(255,220,150,.32)'
    roda(c, 0, 0, 22)
    c.fill()
    c.strokeStyle = '#ffe2ab'
    c.lineWidth = 3.5
    roda(c, 0, 0, 22)
    c.stroke()
  }
  const alto = m.aperta ? 0 : 9
  c.save()
  c.translate(5 + alto, 8 + alto * 1.5)
  c.rotate(-0.45)
  silhueta(c)
  c.fillStyle = `rgba(8,5,3,${m.aperta ? 0.42 : 0.28})`
  c.fill()
  c.restore()
  c.translate(alto * 0.35, alto * 0.5)
  c.rotate(-0.45)
  if (!m.aperta) c.scale(1.05, 1.05)
  c.fillStyle = '#6b3b2c'
  c.beginPath()
  c.roundRect(-1, 110, 50, 34, 7)
  c.fill()
  c.fillStyle = '#d29a4e'
  c.beginPath()
  c.roundRect(-3, 107, 54, 9, 4)
  c.fill()
  silhueta(c)
  c.fillStyle = linear(c, -30, 0, 56, 110, '#fbe0bd', '#e9b98a', '#bd8159')
  c.fill()
  c.strokeStyle = 'rgba(92,50,26,.55)'
  c.lineWidth = 1.6
  c.lineJoin = 'round'
  c.stroke()
  c.lineWidth = 1.8
  c.strokeStyle = 'rgba(122,68,38,.5)'
  for (const [x, y, h] of [[10, 48, 22], [26, 53, 19], [41, 59, 15]]) {
    c.beginPath()
    c.moveTo(x, y)
    c.quadraticCurveTo(x + 2.5, y + h * 0.5, x, y + h)
    c.stroke()
  }
  c.fillStyle = 'rgba(255,244,228,.75)'
  elipse(c, 0, 8, 4.6, 5.6)
  c.fill()
  c.restore()
}
