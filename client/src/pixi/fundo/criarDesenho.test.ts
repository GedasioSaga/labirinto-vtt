import type { Renderer } from 'pixi.js'
import { beforeEach, expect, it, vi } from 'vitest'
import { criarDesenho } from './criarDesenho'
import type { PedidoDoDesenho } from './desenhoNoPalco'

const visto = vi.hoisted(() => ({ ligada: true, chamados: [] as string[] }))
vi.mock('../../regras/fundosGrandes', () => ({ get FUNDOS_GRANDES() { return visto.ligada } }))
// A placa que não roda o shader devolve `null`; no jsdom não há placa nem canvas para provar de outro jeito.
vi.mock('./fundoMacio', () => ({ ehMacio: (fundo: string) => fundo === 'nuvens', criarFundoMacio: async () => { visto.chamados.push('macio'); return null } }))
vi.mock('./ladrilhoNoPalco', () => ({ criarLadrilhoNoPalco: async () => { visto.chamados.push('ladrilho'); return null } }))

const PEDIDO: PedidoDoDesenho = { fundo: 'nuvens', hora: 'dia', lado: 200, tamanho: 62 }
const pedir = () => criarDesenho(PEDIDO, { renderer: {} as Renderer, vale: () => true, aoMudar: () => undefined })
beforeEach(() => { visto.chamados.length = 0 })

it('a placa que não roda o fundo grande fica com o ladrilho, e com a chave desligada ele nem é tentado', async () => {
  visto.ligada = true
  await pedir()
  expect(visto.chamados).toEqual(['macio', 'ladrilho'])
  visto.chamados.length = 0
  visto.ligada = false
  await pedir()
  expect(visto.chamados).toEqual(['ladrilho'])
})
