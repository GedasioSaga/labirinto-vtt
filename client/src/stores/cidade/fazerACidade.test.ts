/**
 * FAZER A CIDADE (P30): a conta corre no worker e a resposta chega depois. O que o mestre faz nesse meio tempo não pode levar o
 * gesto para outra cena nem partir uma passada da borracha em dois passos do desfazer.
 */
import { Graphics } from 'pixi.js'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PedidoDaCidade } from '../../regras/cidade/conta.worker'

const fio = vi.hoisted(() => {
  const pedidos: PedidoDaCidade[] = []
  const estado: { pedidos: PedidoDaCidade[]; aoResponder: ((evento: { data: unknown }) => void) | null } = { pedidos, aoResponder: null }
  /** Guarda o pedido até o teste responder: é a demora do worker de verdade. */
  class WorkerDeMentira {
    set onmessage(ouvinte: (evento: { data: unknown }) => void) {
      estado.aoResponder = ouvinte
    }
    postMessage(pedido: PedidoDaCidade): void {
      pedidos.push(structuredClone(pedido))
    }
    terminate(): void {
      pedidos.length = 0
    }
  }
  vi.stubGlobal('Worker', WorkerDeMentira)
  return estado
})

import { createEmptyMap } from '../../lib/mapFactory'
import { criarGestosDoPincel, type ContextoDosGestosDoPincel } from '../../pixi/canvas/ponteiro/gestosDoPincel'
import { mapaDeUmBairro } from '../../regras/cidade/cidadeGrande.testkit'
import { N, X, Y } from '../../regras/cidade/modelos'
import { contaDoGesto } from '../../regras/cidade/noMapa'
import type { MapData } from '../../types/map'
import { useMapStore } from '../mapStore'
import { fazerNaCidade } from './fazerACidade'

const G = 64

/** O worker responde ao pedido mais antigo. */
function responder(): void {
  const pedido = fio.pedidos.shift()
  if (pedido === undefined) throw new Error('nenhum pedido no worker')
  fio.aoResponder?.({ data: { numero: pedido.numero, resposta: structuredClone(contaDoGesto(pedido.cena, pedido.gesto)) } })
}
const responderTudo = (): void => {
  while (fio.pedidos.length > 0) responder()
}
const abrir = (map: MapData): void => useMapStore.setState({ map, past: [], future: [] })
const agora = () => useMapStore.getState()

describe('o gesto do bairro enquanto a conta corre', () => {
  beforeEach(responderTudo)
  afterAll(() => vi.unstubAllGlobals())

  it('o que ficou na fila não vale na outra cena, e a cena dele volta a aceitar gestos', () => {
    const daqui = mapaDeUmBairro(3)
    const outra: MapData = { ...createEmptyMap('outra', 'Outra', 64, 60, G), floor: daqui.floor }
    abrir(daqui)
    const bairro = daqui.cidade?.bairros[0].id ?? 0
    fazerNaCidade({ tipo: 'sortear', bairro, semente: 5 })
    fazerNaCidade({ tipo: 'contornar', contorno: [[8, 10], [54, 9], [55, 50], [9, 51]], semente: 8, escolhas: { aperto: 0.8, torto: 0.3, tamanho: 0.5, becos: true, patio: true }, paleta: 'barro' })
    abrir(outra)
    responderTudo()
    expect(agora().map.cidade).toBeUndefined()
    expect(agora().past).toEqual([])

    abrir(daqui)
    fazerNaCidade({ tipo: 'sortear', bairro, semente: 5 })
    responderTudo()
    expect(agora().map.cidade?.bairros[0].semente).toBe(5)
    expect(agora().past.length).toBe(1)
  })

  it('Larga e, antes de a conta voltar, Cascalho: a rua fica com os dois', () => {
    const map = mapaDeUmBairro(3)
    abrir(map)
    const rua = () => agora().map.floor.find((p) => p.id === 'rua-a')
    const larguras = () => {
      const shape = rua()?.shape
      return shape?.kind === 'corridor' ? new Set(shape.points.map((p) => p.width)) : null
    }
    fazerNaCidade({ tipo: 'mudarRua', id: 'rua-a', largura: 4 })
    fazerNaCidade({ tipo: 'mudarRua', id: 'rua-a', chao: 'cascalho' })
    responderTudo()
    expect([larguras(), rua()?.material]).toEqual([new Set([4 * G]), 'cascalho'])
    expect(agora().past.length).toBe(2)
  })

  it('cada passada da borracha é um passo só do desfazer, com a resposta antes ou depois de soltar, e com parede junto', () => {
    const parede: MapData['walls'][number] = { id: 'muro', x1: 0, y1: 0, x2: G, y2: 0, blocksLight: true, blocksMove: true, door: null }
    const map: MapData = { ...mapaDeUmBairro(3), walls: [parede] }
    abrir(map)
    useMapStore.setState({ activeTool: 'eraser' })
    const { passadaDaBorracha } = criarGestosDoPincel({
      eraseAt: () => {
        if (agora().map.walls.length > 0) agora().removeWall('muro')
      },
      draftGraphics: new Graphics(),
      // A borracha só usa os dois campos de cima; o resto do contexto é dos outros pincéis.
    } as unknown as ContextoDosGestosDoPincel)
    const casas = map.cidade?.casas ?? []
    const restam = () => (agora().map.cidade?.casas ?? []).map((c) => c[N])
    const sem = (...fora: number[]) => casas.filter((_, i) => !fora.includes(i)).map((c) => c[N])
    const cortarCasa = (i: number): void => passadaDaBorracha.cortar({ x: casas[i][X] * G, y: casas[i][Y] * G })

    // Um clique só, com a resposta chegando antes de soltar o botão.
    passadaDaBorracha.abrir()
    cortarCasa(0)
    responderTudo()
    passadaDaBorracha.fechar()
    responderTudo()
    expect([restam(), agora().past.length]).toEqual([sem(0), 1])

    passadaDaBorracha.abrir()
    cortarCasa(2)
    passadaDaBorracha.cortar({ x: 0, y: 0 })
    cortarCasa(4)
    passadaDaBorracha.fechar()
    responderTudo()
    expect([restam(), agora().map.walls.length, agora().past.length]).toEqual([sem(0, 2, 4), 0, 2])
    agora().undo()
    expect([restam(), agora().map.walls.length]).toEqual([sem(0), 1])
    agora().undo()
    expect(restam()).toEqual(sem())
  })
})
