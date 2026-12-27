import { expect, it } from 'vitest'
import { casasDoQuarteirao, entortar, quarteiraoPerto, repartir, voltar } from './ruas'

const CIDADE = repartir({ x: -100, y: -100, w: 200, h: 200 })

it('entortar e voltar se desfazem, e o meio do mapa fica no lugar', () => {
  for (let a = -300; a <= 300; a += 37) for (let b = -300; b <= 300; b += 41) {
    const [p, q] = voltar(...entortar(a, b))
    expect(Math.hypot(p - a, q - b), `${a}, ${b}`).toBeLessThan(0.05)
  }
  expect(entortar(3, -2)).toEqual([3, -2])
})

it('nenhuma casa entra na rua nem em outra casa, e nenhum quarteirão repete a medida de outro', () => {
  expect(CIDADE.length).toBeGreaterThan(80)
  for (const q of CIDADE) {
    const casas = casasDoQuarteirao(q)
    for (const [i, c] of casas.entries()) {
      expect(c.u >= q.u0 && c.v >= q.v0 && c.u + c.w <= q.u1 && c.v + c.h <= q.v1, `quarteirão ${q.semente}, casa ${c.n}`).toBe(true)
      for (const d of casas.slice(i + 1)) expect(c.u + c.w <= d.u || d.u + d.w <= c.u || c.v + c.h <= d.v || d.v + d.h <= c.v, `quarteirão ${q.semente}, casas ${c.n} e ${d.n}`).toBe(true)
    }
  }
  for (const [i, p] of CIDADE.entries()) for (const q of CIDADE.slice(i + 1)) expect(Math.abs(p.u1 - p.u0 - q.u1 + q.u0) < 0.02 && Math.abs(p.v1 - p.v0 - q.v1 + q.v0) < 0.02, `quarteirões ${p.semente} e ${q.semente}`).toBe(false)
})

it('o mapa pequeno mostra o miolo da mesma cidade', () => {
  const pequena = repartir({ x: -15, y: -15, w: 30, h: 30 })
  expect(pequena.length).toBeGreaterThan(2)
  for (const q of pequena) expect(CIDADE).toContainEqual(q)
  expect(CIDADE).toContainEqual(quarteiraoPerto(16, -14))
})
