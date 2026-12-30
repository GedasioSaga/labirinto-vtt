import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { aguaQueBarraNoPonto } from '../lib/agua/regra'
import { caixasSeTocam, dentroDoContorno, distanciaAoTrecho, type Caixa, type Ponto } from '../regras/cidade/contas'
import { casasDoMapa } from '../regras/cidade/paredes'
import type { MapData } from '../types/map'
import type { TipoDaCidade } from '../types/mapa/cidadeDoMar'
import { useMapStore } from './mapStore'

/**
 * OS PONTOS TURÍSTICOS DA CIDADE, pela store e pela obra de verdade: desligados, a cidade é a de sempre; ligados, a mesma cidade ganha os lugares
 * em terreno livre, no mesmo passo do desfazer. Refazer troca os de antes, e não empilha. No arquipélago as ilhas ficam cheias de casa: nada
 * entra, a cidade fica igual e o aviso diz.
 */

vi.stubGlobal('Worker', undefined)
const { erguerACidade } = await import('./cidade/fazerACidade')
const { useObraDaCidade } = await import('./cidade/obra')
const { porOsPontos, usePontosDaCidade } = await import('./pontosDaCidade')

const G = 50
const agora = () => useMapStore.getState()

async function erguer(ligado: boolean, trocar = false): Promise<MapData> {
  usePontosDaCidade.getState().mudar({ ligado, quantos: 4 })
  erguerACidade('pronta', trocar, 4242)
  await vi.waitFor(() => {
    if (useObraDaCidade.getState().obra !== null || agora().map.cidade?.pronta === undefined || agora().map.cidade?.pronta?.marca === undefined) throw new Error('ainda erguendo')
  }, { timeout: 60_000, interval: 5 })
  return agora().map
}

/** A cidade sem os ids sorteados: casas, bairros, ruas e muros. A ordem das ruas na lista não conta: a das pontes muda de uma obra para a outra. */
const daCidade = ({ cidade, floor }: MapData): unknown => ({
  casas: cidade?.casas, bairros: cidade?.bairros.map((b) => b.contorno), muros: cidade?.muralhas?.map((m) => m.p), ruas: floor.filter((p) => p.rua === true).map((p) => JSON.stringify(p.shape)).sort(),
})

describe('os pontos turísticos da cidade', () => {
  beforeEach(() => useMapStore.setState({ map: createEmptyMap('cidade', 'Cidade', 60, 60, G), past: [], future: [] }))
  afterAll(() => vi.unstubAllGlobals())

  it.each<TipoDaCidade | 'murada'>(['murada', 'costeira', 'arquipelago'])('%s: a cidade não muda, os lugares só caem no livre e saem num Ctrl+Z', async (tipo) => {
    useObraDaCidade.getState().mudarTipo(tipo)
    const vazio = agora().map
    const sem = await erguer(false)
    expect(sem.lugares).toBeUndefined()
    useMapStore.setState({ map: vazio, past: [], future: [] })

    const com = await erguer(true)
    expect(daCidade(com)).toEqual(daCidade(sem))
    const lugares = com.lugares ?? []
    expect(agora().past).toHaveLength(1)
    if (tipo === 'arquipelago') {
      expect(lugares).toEqual([])
      expect(porOsPontos(4242)).toBe('Não achei terreno livre para nenhum ponto turístico nesta cidade.')
      return
    }
    expect(lugares.length).toBeGreaterThanOrEqual(3)

    const casa = (v: number): number => v / G
    const naAgua = aguaQueBarraNoPonto({ ...com, aguas: com.aguas?.filter((a) => !lugares.some((l) => l.pecas.some((p) => p.id === a.id))) }, 0)
    const muros = (com.cidade?.muralhas ?? []).map((m) => m.p.map(([x, y]): Ponto => [x * (com.cidade?.grade ?? G), y * (com.cidade?.grade ?? G)]))
    const caixas = lugares.map((l): Caixa => [l.x, l.y, l.x + l.largura, l.y + l.altura])
    for (const [i, l] of lugares.entries()) {
      const caixa = caixas[i]
      expect(caixas.some((outra, j) => j !== i && caixasSeTocam(outra, caixa)), `${l.tipo} sobre outro lugar`).toBe(false)
      const sobreCasa = (casasDoMapa(com)?.casas ?? []).filter(({ cantos }) => cantos.some(([x, y]) => x > caixa[0] && x < caixa[2] && y > caixa[1] && y < caixa[3]))
      expect(sobreCasa.length, `${l.tipo} sobre casa`).toBe(0)
      for (const { shape } of com.floor.filter((p) => p.rua === true)) {
        if (shape.kind !== 'corridor') continue
        const pisa = shape.points.some((p) => p.x > caixa[0] && p.x < caixa[2] && p.y > caixa[1] && p.y < caixa[3])
        expect(pisa, `${l.tipo} sobre rua`).toBe(false)
      }
      for (let x = caixa[0] + 25; x < caixa[2]; x += G) for (let y = caixa[1] + 25; y < caixa[3]; y += G) if (naAgua({ x, y }) !== null) throw new Error(`${l.tipo} na água, em ${casa(x)}, ${casa(y)}`)
      const [mx, my] = [l.x + l.largura / 2, l.y + l.altura / 2]
      for (const muro of muros) {
        if (l.tipo === 'circo' || l.tipo === 'arena') expect(dentroDoContorno(muro, mx, my), `${l.tipo} dentro do muro`).toBe(false)
        const perto = Math.min(...muro.map((a, k) => distanciaAoTrecho(mx, my, a[0], a[1], muro[(k + 1) % muro.length][0], muro[(k + 1) % muro.length][1])))
        expect(perto, `${l.tipo} em cima do muro`).toBeGreaterThan(Math.min(l.largura, l.altura) / 2)
      }
    }

    const de = await erguer(true, true)
    expect(de.lugares?.length, 'refazer não empilha').toBe(lugares.length)
    const ids = new Set(lugares.flatMap((l) => l.pecas.map((p) => p.id)))
    expect(de.props.some((p) => ids.has(p.id)), 'sobrou peça do lugar de antes').toBe(false)
    agora().undo()
    agora().undo()
    expect(agora().map).toBe(vazio)
  }, 120_000)
})
