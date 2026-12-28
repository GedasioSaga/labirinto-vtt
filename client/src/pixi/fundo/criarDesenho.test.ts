import type { Renderer } from 'pixi.js'
import { beforeEach, expect, it, vi } from 'vitest'
import { FUNDOS_DA_CENA } from '../../types/mapa/vista'
import { criarDesenho } from './criarDesenho'
import type { PedidoDoDesenho } from './desenhoNoPalco'

const visto = vi.hoisted(() => ({ ligada: true, chamados: [] as string[] }))
vi.mock('../../regras/fundosGrandes', () => ({ fundoGrande: () => visto.ligada }))
// A placa que não roda o shader devolve `null`; no jsdom não há placa nem canvas para provar de outro jeito.
vi.mock('./fundoMacio', () => ({ ehMacio: (fundo: string) => fundo === 'nuvens', criarFundoMacio: async () => { visto.chamados.push('macio'); return null } }))
vi.mock('./ladrilhoNoPalco', () => ({ criarLadrilhoNoPalco: async () => { visto.chamados.push('ladrilho'); return null } }))

const PEDIDO: PedidoDoDesenho = { fundo: 'nuvens', hora: 'dia', lado: 200, tamanho: 62 }
const pedir = () => criarDesenho(PEDIDO, { renderer: {} as Renderer, vale: () => true, aoMudar: () => undefined, viajando: () => false })
beforeEach(() => { visto.chamados.length = 0 })

it('a placa que não roda o fundo grande fica com o ladrilho, e fora da lista ele nem é tentado', async () => {
  visto.ligada = true
  await pedir()
  expect(visto.chamados).toEqual(['macio', 'ladrilho'])
  visto.chamados.length = 0
  visto.ligada = false
  await pedir()
  expect(visto.chamados).toEqual(['ladrilho'])
})

it('a lista tem os fundos que já têm desenho próprio, e só eles', async () => {
  const { FUNDOS_GRANDES } = await vi.importActual<typeof import('../../regras/fundosGrandes')>('../../regras/fundosGrandes')
  const { ehMacio } = await vi.importActual<typeof import('./fundoMacio')>('./fundoMacio')
  const { ehPintado } = await vi.importActual<typeof import('./fundoPintado')>('./fundoPintado')
  expect(FUNDOS_DA_CENA.filter((id) => FUNDOS_GRANDES.includes(id))).toEqual(FUNDOS_DA_CENA.filter((id) => ehMacio(id) || ehPintado(id)))
})
