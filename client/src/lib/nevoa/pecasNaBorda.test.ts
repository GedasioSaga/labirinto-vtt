import { describe, expect, it } from 'vitest'
import type { BordaDoMapa } from '../../regras/bordaDoMapa'
import type { Drawing, RegionPoint } from '../../types/map'
import { catmullRomToBezierSegments } from '../curveMath'
import { desenhosNaBorda } from './pecasNaBorda'

/*
 * O DESENHO CORTADO PELA BORDA DO MAPA: do lado de dentro, o traçado é o da peça inteira, até meio pixel.
 */

const BORDA: BordaDoMapa = { largura: 1000, altura: 800 }
const FOLGA = 0.5
const estilo = { color: '#886644', width: 4 }
const redondo = { ...estilo, filled: true, fillAlpha: 0.4 }

/** A curva como a tela a desenha (`pixi/drawDrawings.ts`: os Bézier dos pontos), em passos miúdos. */
function comoDesenha(pontos: readonly RegionPoint[], passos = 40): RegionPoint[] {
  const traco: RegionPoint[] = [pontos[0]]
  let a = pontos[0]
  for (const { c1, c2, end } of catmullRomToBezierSegments([...pontos])) {
    for (let i = 1; i <= passos; i += 1) {
      const t = i / passos
      const u = 1 - t
      const em = (eixo: 'x' | 'y'): number => u * u * u * a[eixo] + 3 * u * u * t * c1[eixo] + 3 * u * t * t * c2[eixo] + t * t * t * end[eixo]
      traco.push({ x: em('x'), y: em('y') })
    }
    a = end
  }
  return traco
}

/** A distância do ponto ao traço mais perto. */
function longeDoTraco(p: RegionPoint, tracos: readonly (readonly RegionPoint[])[]): number {
  let menor = Infinity
  for (const traco of tracos) {
    for (let i = 1; i < traco.length; i += 1) {
      const [a, b] = [traco[i - 1], traco[i]]
      const [dx, dy] = [b.x - a.x, b.y - a.y]
      const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
      menor = Math.min(menor, Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y))
    }
  }
  return menor
}

/** Os pontos do lado de dentro, longe da borda o bastante para o corte não contar. */
const deDentro = (pontos: readonly RegionPoint[]): RegionPoint[] => pontos.filter((p) => p.x > 1 && p.y > 1 && p.x < BORDA.largura - 1 && p.y < BORDA.altura - 1)
const pontosDe = (d: Drawing): RegionPoint[] => {
  if (!('points' in d)) throw new Error(`esperava pontos, veio ${d.kind}`)
  return d.points
}
const maior = (distancias: readonly number[]): number => distancias.reduce((a, b) => Math.max(a, b), 0)

describe('o desenho cortado pela borda do mapa', () => {
  it('a curva mantém o traçado de dentro, também a que sai e volta', () => {
    for (const points of [
      [{ x: 300, y: 200 }, { x: 700, y: 650 }, { x: 1300, y: 300 }],
      [{ x: 500, y: 100 }, { x: 900, y: 150 }, { x: 1250, y: 400 }, { x: 850, y: 600 }, { x: 400, y: 700 }],
      // Pontos a milhares de px um do outro, com a dobra do lado de dentro.
      [{ x: 200, y: 6300 }, { x: 600, y: 300 }, { x: 6600, y: 500 }],
    ]) {
      const curva: Drawing = { id: 'rio', kind: 'curve', points, ...estilo }
      const inteira = comoDesenha(points, 400)
      const cortadas = desenhosNaBorda([curva], BORDA)
      expect(cortadas.length).toBeGreaterThan(0)
      expect(cortadas.every((d) => d.kind === 'curve')).toBe(true)
      const desenhadas = cortadas.map((d) => comoDesenha(pontosDe(d)))
      expect(deDentro(inteira).length).toBeGreaterThan(10)
      expect(maior(deDentro(inteira).map((p) => longeDoTraco(p, desenhadas)))).toBeLessThanOrEqual(FOLGA)
      expect(maior(desenhadas.flatMap(deDentro).map((p) => longeDoTraco(p, [inteira])))).toBeLessThanOrEqual(FOLGA)
      // Nada do lado de fora vai junto.
      expect(cortadas.flatMap(pontosDe).every((p) => p.x <= BORDA.largura && p.y <= BORDA.altura)).toBe(true)
    }
    // A que cabe inteira continua a mesma peça.
    const cabe: Drawing[] = [{ id: 'cabe', kind: 'curve', points: [{ x: 100, y: 100 }, { x: 300, y: 200 }, { x: 500, y: 100 }], ...estilo }]
    expect(desenhosNaBorda(cabe, BORDA)).toBe(cabe)
  })

  it('o círculo e a elipse grandes continuam redondos do lado de dentro', () => {
    const redondas: { peca: Drawing; rx: number; ry: number }[] = [
      { peca: { id: 'lago', kind: 'circle', cx: 1000, cy: 400, radius: 900, ...redondo }, rx: 900, ry: 900 },
      { peca: { id: 'ilha', kind: 'ellipse', cx: 1000, cy: 400, rx: 700, ry: 350, ...redondo }, rx: 700, ry: 350 },
    ]
    for (const { peca, rx, ry } of redondas) {
      const inteira = Array.from({ length: 2000 }, (_, i) => ({ x: 1000 + Math.cos((i * Math.PI) / 1000) * rx, y: 400 + Math.sin((i * Math.PI) / 1000) * ry }))
      const [cortada] = desenhosNaBorda([peca], BORDA)
      if (cortada === undefined) throw new Error('a peça sumiu')
      const contorno = pontosDe(cortada)
      expect(maior(deDentro(inteira).map((p) => longeDoTraco(p, [[...contorno, contorno[0]]])))).toBeLessThanOrEqual(FOLGA)
    }
  })
})
