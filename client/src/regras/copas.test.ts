/** A COPA QUE ABRE (22/12/2026, item 20): quem abre, onde abre, e quanto do telhado sobra em cima de quem está dentro. */
import { expect, it } from 'vitest'
import type { Carimbo } from '../types/map'
import { sobraDoTeto } from './coberturas'
import { clareiraDaCopa, ehCopa, fichasSobAsCopas } from './copas'
import { dentroDoPoligono } from './olharParaBaixo'

const CASA = 64
const carimbo = (id: string, tipo: string, x: number, y: number, resto: Partial<Carimbo> = {}): Carimbo => ({ id, tipo, x, y, tamanho: 3.5 * CASA, giro: 0, ...resto })
/** Vista de cima: centrada no clique, 3,5 casas de lado. */
const COPA = carimbo('copa', 'copa-redonda', 10 * CASA, 10 * CASA)

it('a clareira abre em volta da ficha que está debaixo, só onde ela enxerga: a 1 casa à vista abre, atrás da parede não', () => {
  const debaixo = { id: 'ana', x: 10 * CASA, y: 10 * CASA }
  const foraDaCopa = { id: 'bia', x: 13 * CASA, y: 10 * CASA }
  expect(fichasSobAsCopas([debaixo, foraDaCopa], [COPA]).map((f) => f.id)).toEqual(['ana'])
  expect(fichasSobAsCopas([debaixo], [{ ...COPA, copa: false }]), 'o mestre disse que esta não é copa').toEqual([])
  expect(ehCopa(carimbo('p', 'pedras', 0, 0)), 'pedra não é copa').toBe(false)
  expect(ehCopa(carimbo('p', 'pedras', 0, 0, { copa: true })), 'a escolha do mestre vence a espécie').toBe(true)
  expect(ehCopa(carimbo('h', 'hera-em-cacho', 0, 0)), 'a hera sobe no muro: por cima da parede e do móvel (item 16)').toBe(true)

  // Uma parede meia casa a leste dela: a visão para ali.
  const visao = [[{ x: 0, y: 0 }, { x: 10.5 * CASA, y: 0 }, { x: 10.5 * CASA, y: 20 * CASA }, { x: 0, y: 20 * CASA }]]
  const furo = clareiraDaCopa(debaixo, 3 * CASA, visao)
  const abre = (x: number, y: number) => furo.some((anel) => dentroDoPoligono({ x: x * CASA, y: y * CASA }, anel))
  expect(abre(9, 10), 'a 1 casa e à vista').toBe(true)
  expect(abre(11, 10), 'a 1 casa, atrás da parede').toBe(false)
  expect(abre(6, 10), 'à vista, mas além do raio').toBe(false)
  expect(clareiraDaCopa(debaixo, 3 * CASA).some((anel) => dentroDoPoligono({ x: 11 * CASA, y: 10 * CASA }, anel)), 'no editor não há visão: o círculo inteiro').toBe(true)
})

it('sobraDoTeto: 0 com a sala toda à vista, metade com metade', () => {
  const sala = [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }, { x: 0, y: 300 }]
  expect(sobraDoTeto(sala, [sala])).toBe(0)
  expect(sobraDoTeto(sala, [[{ x: 0, y: 0 }, { x: 200, y: 0 }, { x: 200, y: 300 }, { x: 0, y: 300 }]])).toBeCloseTo(0.5, 1)
  expect(sobraDoTeto(sala, [])).toBe(1)
})
