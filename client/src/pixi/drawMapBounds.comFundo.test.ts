import { Graphics } from 'pixi.js'
import { expect, it } from 'vitest'
import { drawMapBounds } from './drawMapBounds'

const MAPA = { width: 20, height: 10, grid: 50 }
const VISTA = { left: -2000, top: -2000, right: 3000, bottom: 2500 }
const tracos = (g: Graphics) => g.context.instructions.filter((i) => i.action === 'stroke').map((i) => i.data.path.instructions.map((p) => p.action))

/** O retângulo claro em volta do mapa cortava o fundo da cena. Com fundo, só os quatro cantos; sem fundo, tudo como antes. */
it('com um fundo da cena à vista, o retângulo do mapa some e ficam os quatro cantos', () => {
  const g = new Graphics()
  drawMapBounds(g, MAPA, VISTA, undefined, false)
  // O Pixi abre o traço com um `moveTo` dele antes do retângulo.
  expect(tracos(g).map((t) => t.filter((a) => a !== 'moveTo'))).toEqual([['rect']])
  drawMapBounds(g, MAPA, VISTA, undefined, true)
  const comFundo = tracos(g)
  expect(comFundo.length).toBeGreaterThan(0)
  for (const linhas of comFundo) {
    expect(linhas).not.toContain('rect')
    expect(linhas.filter((a) => a === 'moveTo')).toHaveLength(4)
  }
})

/** O escuro somava dezenas de misturas fracas no mesmo ponto, e o arredondamento da placa virava mancha de cor na margem. */
it('cada ponto da margem recebe um escuro só, que nunca clareia para longe; dentro do mapa, nenhum', () => {
  const g = new Graphics()
  drawMapBounds(g, MAPA, { left: -3000, top: -2500, right: 4200, bottom: 3100 }, undefined, true)
  const escuros = g.context.instructions.flatMap((i) => {
    if (i.action !== 'fill') return []
    const { alpha } = i.data.style
    return i.data.path.instructions.filter((p) => p.action === 'rect').map((p) => {
      const [x, y, w, h] = p.data as readonly [number, number, number, number]
      return { x, y, w, h, alpha }
    })
  })
  // Pontos espalhados sem cair em nenhuma emenda, do mais perto ao mais longe da beira.
  const pontos = Array.from({ length: 600 }, (_, n) => {
    const x = -3000 + ((n * 0.61803399 + 0.013) % 1) * 7200
    const y = -2500 + ((n * 0.75487767 + 0.029) % 1) * 5600
    const ali = escuros.filter((r) => x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h)
    return { longe: Math.max(-x, x - MAPA.width * MAPA.grid, -y, y - MAPA.height * MAPA.grid), quantos: ali.length, alpha: ali.reduce((s, r) => s + r.alpha, 0) }
  }).sort((a, b) => a.longe - b.longe)
  const dentro = pontos.filter((p) => p.longe < 0)
  const fora = pontos.filter((p) => p.longe > MAPA.grid)
  expect(dentro.length).toBeGreaterThan(3)
  expect(dentro.every((p) => p.quantos === 0)).toBe(true)
  expect(new Set(fora.map((p) => p.quantos))).toEqual(new Set([1]))
  expect(fora.every((p, n) => n === 0 || p.alpha >= fora[n - 1].alpha)).toBe(true)
  expect(fora.at(-1)?.alpha).toBeCloseTo(0.12, 5)
})
