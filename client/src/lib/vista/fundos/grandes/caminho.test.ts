import { expect, it } from 'vitest'
import { criarCaminho } from './caminho'
import { folgaDoPlano } from './plano'

const TRACO = { semente: 3.1, reto: 14, curvas: [[0.95, 78], [0.3, 27]] } as const

it('a linha passa reta pelo meio, cruza o desenho de ponta a ponta e se mede por ela, até num mapa gigante', async () => {
  for (const [lado, tamanho] of [[200, 100], [3750, 40]] as const) {
    const folga = folgaDoPlano(lado, tamanho)
    const c = await criarCaminho(lado, folga, TRACO)
    const [meio, ponta, fim] = [c.em(0), c.pontos[0], c.pontos[c.pontos.length - 1]]
    expect(Math.hypot(meio.x - lado / 2, meio.y - lado / 2)).toBeLessThan(0.01)
    for (let s = -14; s <= 14; s += 2) expect(Math.abs(c.em(s).rumo), `reta em ${s}`).toBeLessThan(0.15)
    for (const p of [ponta, fim]) expect(Math.max(-p.x, -p.y, p.x - lado, p.y - lado), `a ponta passa da folga num mapa de ${lado}`).toBeGreaterThan(folga)
    for (const [s, d] of [[0, 3], [40, -6], [-70, 9], [c.ate - 60, 4]] as const) {
      const achado = { ...c.perto(...c.aoLado(s, d)) }
      expect(achado.d).toBeCloseTo(d, 0)
      expect(Math.abs(achado.s - s)).toBeLessThan(0.5)
    }
  }
  // A tabela de um mapa gigante não pode crescer com ele: 112 MB para uma linha só.
  const gigante = await criarCaminho(3750, folgaDoPlano(3750, 40), TRACO)
  expect(gigante.pontosDaGrade).toBeLessThanOrEqual(803)
}, 60_000)
