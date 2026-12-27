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
