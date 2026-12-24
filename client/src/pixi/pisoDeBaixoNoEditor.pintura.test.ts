import { Container } from 'pixi.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mapaDoPiso } from '../lib/pisos'
import type { ModoDoAndarDeBaixo } from '../stores/andarDeBaixoNoEditorStore'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop } from '../types/map'
import type { PintarAndar } from './andarDeBaixo/pinturaDoAndar'
import { criarPisoDeBaixoNoEditor, FOLGA_DA_PINTURA_MS } from './pisoDeBaixoNoEditor'

/**
 * O ANDAR DE BAIXO VISTO DE CIMA (pedido de 23/12/2026: "mesmo tendo textura o andar de cima fica sem nada"). O canvas
 * não monta em teste de unidade (Pixi + WebGL): quem pinta é um dublê, e a prova é QUANDO ele é chamado e com o quê.
 */
const bau = (id: string, x: number, piso?: number): Prop => ({ id, src: '', x, y: 64, width: 64, height: 64, linkedMapPath: null, mobilia: 'bau', ...(piso === undefined ? {} : { piso }) })

describe('pisoDeBaixoNoEditor: a pintura do andar de baixo', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('pinta o andar com o que ele tem, só refaz quando ele muda, e devolve a memória em "Não ver"', async () => {
    const soltas: string[] = []
    const pintar = vi.fn<PintarAndar>().mockImplementation(async ({ nitido }) => {
      const nome = nitido ? 'nitida' : 'borrada'
      return { no: new Container({ label: nome }), incompleta: false, soltar: () => soltas.push(nome) }
    })
    const embaixo = criarPisoDeBaixoNoEditor()
    embaixo.ligarPintor(pintar)
    const base = createEmptyMap('m', 'Mapa', 10, 10, 64)
    const mapa: MapData = { ...base, props: [bau('terreo', 64), bau('de-cima', 128, 1)] }
    const mostrar = async (map: MapData, modo: ModoDoAndarDeBaixo) => {
      embaixo.atualizar({ mapa: mapaDoPiso(map, 0), piso: 0, altura: 'media', modo })
      await vi.advanceTimersByTimeAsync(FOLGA_DA_PINTURA_MS)
    }

    await mostrar(mapa, 'borrado')
    expect(pintar).toHaveBeenCalledTimes(1)
    expect(pintar.mock.calls[0]?.[0].mapa.props.map((p) => p.id)).toEqual(['terreo'])
    expect(embaixo.camada.getChildByLabel('borrada', true)).not.toBeNull()

    // Mexer no andar em edição troca a lista do mapa inteiro, mas o de baixo é o mesmo.
    await mostrar({ ...mapa, props: [mapa.props[0] ?? bau('x', 0), bau('de-cima', 192, 1)] }, 'borrado')
    expect(pintar).toHaveBeenCalledTimes(1)

    const mudouEmbaixo: MapData = { ...mapa, props: [bau('terreo', 256), bau('de-cima', 128, 1)] }
    await mostrar(mudouEmbaixo, 'borrado')
    expect(pintar).toHaveBeenCalledTimes(2)
    await mostrar(mudouEmbaixo, 'nitido')
    expect(pintar).toHaveBeenCalledTimes(3)
    expect(embaixo.camada.getChildByLabel('nitida', true)).not.toBeNull()

    await mostrar(mudouEmbaixo, 'oculto')
    expect(embaixo.camada.visible).toBe(false)
    expect(soltas).toEqual(['borrada', 'borrada', 'nitida'])
  })
})
