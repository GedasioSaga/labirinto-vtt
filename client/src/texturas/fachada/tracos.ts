/** O PINCEL DA FACHADA: a cor em CSS e os dois traços que a parede, os vãos e a placa dividem. */
import type { Rgb } from '../ruido'

export function css(c: Rgb, alfa = 1): string {
  const canal = (v: number): number => Math.round(Math.min(255, Math.max(0, v)))
  return `rgba(${canal(c[0])},${canal(c[1])},${canal(c[2])},${alfa})`
}

export function retangulo(g: CanvasRenderingContext2D, x: number, y: number, l: number, a: number, raio = 0): void {
  g.beginPath()
  if (raio > 0) g.roundRect(x, y, l, a, raio)
  else g.rect(x, y, l, a)
  g.fill()
}

export function linha(g: CanvasRenderingContext2D, x1: number, y1: number, x2: number, y2: number): void {
  g.beginPath()
  g.moveTo(x1, y1)
  g.lineTo(x2, y2)
  g.stroke()
}
