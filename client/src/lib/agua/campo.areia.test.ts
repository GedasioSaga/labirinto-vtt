import { describe, expect, it } from 'vitest'
import type { Agua } from '../../types/map'
import { marDaAreia } from './areiaDoFundo'
import { bancosComPincel } from './bancos'
import type { CampoComposto } from './campo'
import { campoDasAguas } from './corpos'
import { recorteDaArea } from './recorteDaArea'

/**
 * A AREIA PINTADA no campo do desenho (28/12/2026, `bancos.ts`): o meio da ilha é terra, com a água rasa e a espuma contadas
 * da beira nova, e longe dela o mar fica igual ao de antes. A jogadora, que recebe a beira em pedaços, vê água e areia nos
 * mesmos lugares. Grade de 40: 1 px de mundo = 1 u.
 */
const GRID = 40
const MAR: Agua = { id: 'mar', tipo: 'mar', cor: '#2f6f9f', reto: true, pontos: [{ x: 0, y: 0 }, { x: 1600, y: 0 }, { x: 1600, y: 800 }, { x: 0, y: 800 }] }

/** O texel do ponto (px de mundo): a distância da beira (positiva na água) e a areia pintada (0 = longe dela). */
function em(c: CampoComposto, x: number, y: number): { d: number; areia: number } {
  const i = ((Math.floor(y / c.texel) - c.y0) * c.w + (Math.floor(x / c.texel) - c.x0)) * 4
  return { d: c.f1[i], areia: c.f5[i + 3] }
}

/** Quantos texels, a mais de 4 u da beira, são água num campo e terra no outro. */
function trocados(a: CampoComposto, b: CampoComposto): number {
  let quantos = 0
  for (let y = 0; y < a.h; y += 1) {
    for (let x = 0; x < a.w; x += 1) {
      const [mundoX, mundoY] = [(a.x0 + x + 0.5) * a.texel, (a.y0 + y + 0.5) * a.texel]
      const [bx, by] = [a.x0 + x - b.x0, a.y0 + y - b.y0]
      if (bx < 0 || by < 0 || bx >= b.w || by >= b.h) continue
      const [p, q] = [em(a, mundoX, mundoY), em(b, mundoX, mundoY)]
      if (Math.abs(p.d) > 4 && Math.abs(q.d) > 4 && p.d > 0 !== q.d > 0) quantos += 1
    }
  }
  return quantos
}

describe('a areia pintada no campo da água', () => {
  it('a ilha é terra, a beira dela é a beira do mar, e longe nada muda', () => {
    const { bancos } = bancosComPincel(undefined, [{ x: 500, y: 400 }, { x: 600, y: 400 }], 100, true, GRID)
    const antes = campoDasAguas([MAR], GRID)
    const depois = campoDasAguas([{ ...MAR, bancos }], GRID)
    if (antes === null || depois === null) throw new Error('sem campo')
    expect(em(antes, 550, 400).d).toBeGreaterThan(0)
    expect(em(depois, 550, 400).d).toBeLessThan(0)
    expect(em(depois, 550, 400).areia).toBeGreaterThan(200)
    // A 20 px da ilha (ela acaba em y = 500), a água é rasa: a distância da beira nova, e não a da beira do mar.
    expect(em(depois, 550, 520).d).toBeGreaterThan(8)
    expect(em(depois, 550, 520).d).toBeLessThan(32)
    expect(em(depois, 1300, 400)).toEqual(em(antes, 1300, 400))
    expect(em(depois, 1300, 400).areia).toBe(0)
    // A jogadora que já conhece tudo, na praia alargada (quinas agudas) e no mar do fundo: nem farelo de areia, nem pingo de água.
    const praia = bancosComPincel(bancos, [{ x: 0, y: 300 }, { x: 70, y: 420 }, { x: 10, y: 560 }], 90, true, GRID).bancos
    for (const mar of [{ ...MAR, bancos: praia }, marDaAreia({ paisagem: 'marAberto', altura: 'rente' }, bancos, GRID)]) {
      if (mar === null) throw new Error('sem mar')
      const recorte = recorteDaArea(mar, GRID, () => true, () => true)
      if (recorte === null) throw new Error('sem recorte')
      const [dele, dela] = [campoDasAguas([mar], GRID), campoDasAguas([{ ...mar, pontos: [], bancos: undefined, recorte }], GRID)]
      if (dele === null || dela === null) throw new Error('sem campo')
      expect(trocados(dele, dela)).toBe(0)
    }
  })
})
