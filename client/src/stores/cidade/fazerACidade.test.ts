/**
 * FAZER A CIDADE (P30): a conta corre no worker e a resposta chega depois. O que o mestre faz nesse meio tempo não pode levar o
 * gesto para outra cena nem partir uma passada da borracha em dois passos do desfazer.
 */
import { Graphics } from 'pixi.js'
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { PedidoDaCidade } from '../../regras/cidade/conta.worker'
import type { CenaDaCidade } from '../../regras/cidade/terreno'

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
import { pisoDe } from '../../lib/pisoDaEntidade'
import { criarGestosDoPincel, type ContextoDosGestosDoPincel } from '../../pixi/canvas/ponteiro/gestosDoPincel'
import { lerBlocoDoQuintal } from '../../regras/cidade/blocoDoQuintal'
import { caminho, comBairro, mapaDeCapim, mapaDeUmBairro } from '../../regras/cidade/cidadeGrande.testkit'
import { FABRICA_DO_IMPERIO } from '../../regras/cidade/imperio/estilos'
import { MONUMENTOS } from '../../regras/cidade/imperio/monumentos'
import { N, X, Y } from '../../regras/cidade/modelos'
import { MURALHA_PADRAO } from '../../regras/cidade/muralha'
import { contaDoGesto } from '../../regras/cidade/noMapa'
import type { MapData } from '../../types/map'
import { useMapStore } from '../mapStore'
import { fazerNaCidade } from './fazerACidade'
import { ligarRuasVivas } from './ruasVivas'

const G = 64

/** O worker responde ao pedido mais antigo. */
function responder(): void {
  const pedido = fio.pedidos.shift()
  if (pedido === undefined) throw new Error('nenhum pedido no worker')
  // O texto é o `cenaEmTexto` do próprio programa.
  fio.aoResponder?.({ data: { numero: pedido.numero, resposta: structuredClone(contaDoGesto(JSON.parse(pedido.cena) as CenaDaCidade, pedido.gesto)) } })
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

  it('o lago e a rua postos depois, no meio das roças: elas saem de cima deles no mesmo passo do desfazer, e longe dali nada muda', async () => {
    const map = comBairro(mapaDeCapim(120), [[45, 45], [75, 45], [75, 75], [45, 75]], 3, { campo: true })
    abrir(map)
    const parar = ligarRuasVivas()
    const assentar = async (): Promise<void> => {
      await new Promise((pronto) => { setTimeout(pronto, 5) })
      responderTudo()
    }
    const quintal = () => agora().map.cidade?.quintal ?? []
    const emCima = (x0: number, y0: number, x1: number, y1: number): number => quintal().flatMap((b) => lerBlocoDoQuintal(b)).filter((p) => p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1).length
    const ponto = (x: number, y: number) => ({ x: x * G, y: y * G })
    expect([emCima(22, 50, 40, 70) > 0, emCima(20, 96.5, 100, 99.5) > 0]).toEqual([true, true])

    agora().porAgua({ id: 'lago', tipo: 'lago', pontos: [ponto(21, 48), ponto(41, 48), ponto(41, 72), ponto(21, 72)], cor: '#3377aa' })
    await assentar()
    expect([emCima(22, 50, 40, 70), agora().past.length]).toEqual([0, 1])
    expect(quintal().filter((b) => map.cidade?.quintal.includes(b)).length).toBeGreaterThan(8)
    expect(agora().map.cidade?.casas).toBe(map.cidade?.casas)

    // A rua que passa longe do bairro, mas ainda pelo campo dele.
    agora().addFloorPiece(caminho('estrada', [[5, 98], [115, 98]], 3, G))
    await assentar()
    expect([emCima(20, 96.5, 100, 99.5), agora().past.length]).toEqual([0, 2])
    agora().undo()
    agora().undo()
    await assentar()
    expect(quintal()).toEqual(map.cidade?.quintal)
    parar()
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
      // Neste mapa não há relevo nem caverna: a passada é sempre das coisas.
      haAlgoEm: () => false,
      gestoDoRelevo: { temRelevoEm: () => false, apagarEm: () => undefined },
      gestoDaCaverna: { temCavernaEm: () => false },
      // A borracha só usa os campos de cima; o resto do contexto é dos outros pincéis.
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

  it('dois cliques rápidos no monumento somam: o segundo parte de onde o primeiro o deixou, e não de como o cartão o mostrava', () => {
    const capim = mapaDeCapim(100)
    abrir({ ...capim, cidade: { grade: G, proximo: 2, bairros: [], casas: [], quintal: [], imperio: FABRICA_DO_IMPERIO, monumentos: [{ id: 1, tipo: 'jardim', x: 50, y: 50, giro: 0, w: MONUMENTOS.jardim.w, d: MONUMENTOS.jardim.d }] } })
    const posto = () => (agora().map.cidade?.monumentos ?? [])[0]
    const antes = posto()
    for (const muda of [{ gira: Math.PI / 2 }, { gira: Math.PI / 2 }, { anda: [1, 0] }, { anda: [1, 0] }] as const) fazerNaCidade({ tipo: 'mudarMonumento', id: antes.id, muda }) // as const: `anda` é um ponto
    responderTudo()
    expect([posto().giro - antes.giro, posto().x - antes.x, posto().y - antes.y].map((v) => Math.round(v * 1000) / 1000)).toEqual([3.142, 2, 0])
  })

  it('a cidade é do térreo: o portão nasce nele também com o mestre construindo noutro andar', () => {
    abrir(mapaDeUmBairro(3))
    useMapStore.setState({ pisoAtivo: 1 })
    fazerNaCidade({ tipo: 'puxarMuralha', traco: [[4, 20], [60, 20]], medidas: MURALHA_PADRAO })
    responderTudo()
    useMapStore.setState({ pisoAtivo: 0 })
    const portoes = agora().map.walls.filter((w) => w.door?.kind === 'gate')
    expect(portoes.length).toBeGreaterThan(0)
    expect(portoes.filter((w) => pisoDe(w) !== 0)).toEqual([])
  })
})
