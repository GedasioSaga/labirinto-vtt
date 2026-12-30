import { Container } from 'pixi.js'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mapaDoPiso } from '../lib/pisos'
import type { ModoDoAndarDeBaixo } from '../stores/andarDeBaixoNoEditorStore'
import { createEmptyMap } from '../lib/mapFactory'
import { porMontanha } from '../regras/relevo/gestos'
import { cenaDoRelevo, comOGestoNoRelevo } from '../regras/relevo/noMapa'
import type { MapData, Prop } from '../types/map'
import type { PintarAndar } from './andarDeBaixo/pinturaDoAndar'
import { criarPisoDeBaixoNoEditor, FOLGA_DA_PINTURA_MS, FOLGA_DO_DETALHE_MS } from './pisoDeBaixoNoEditor'

/**
 * O ANDAR DE BAIXO VISTO DE CIMA (pedido de 23/12/2026: "mesmo tendo textura o andar de cima fica sem nada"). O canvas
 * não monta em teste de unidade (Pixi + WebGL): quem pinta é um dublê, e a prova é QUANDO ele é chamado e com o quê.
 */
const bau = (id: string, x: number, piso?: number): Prop => ({ id, src: '', x, y: 64, width: 64, height: 64, linkedMapPath: null, mobilia: 'bau', ...(piso === undefined ? {} : { piso }) })

describe('pisoDeBaixoNoEditor: a pintura do andar de baixo', () => {
  beforeEach(() => vi.useFakeTimers())
  afterEach(() => vi.useRealTimers())

  it('pinta o andar com o que ele tem, só refaz quando ele muda, e devolve a memória em "Não ver" e no térreo', async () => {
    const soltas: string[] = []
    const pintar = vi.fn<PintarAndar>().mockImplementation(async ({ borrao }) => {
      const nome = borrao === 0 ? 'nitida' : 'borrada'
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

    // Exportar a imagem só esconde: a volta não pinta de novo. O térreo devolve a memória.
    await mostrar(mudouEmbaixo, 'nitido')
    embaixo.esconder()
    expect(embaixo.camada.visible).toBe(false)
    await mostrar(mudouEmbaixo, 'nitido')
    expect(pintar).toHaveBeenCalledTimes(4)
    embaixo.atualizar(null)
    expect(soltas).toEqual(['borrada', 'borrada', 'nitida', 'nitida'])

    // Num andar só de montanhas a pintura demora: até ela chegar, o relevo já aparece em cores lisas, e depois sai.
    const vale = createEmptyMap('vale', 'Vale', 20, 20, 64)
    const { map: comMontanha } = comOGestoNoRelevo(vale, 0, porMontanha(cenaDoRelevo(vale, 0), { x: 10, y: 10, raio: 6, altura: 6, andares: 1, irregular: 0.2, escadas: false, semente: 3 }))
    const coresLisas = () => embaixo.camada.getChildByLabel('relevo-da-planta')?.children.length
    embaixo.atualizar({ mapa: mapaDoPiso(comMontanha, 0), piso: 0, altura: 'media', modo: 'nitido' })
    expect(coresLisas()).toBe(3)
    await vi.advanceTimersByTimeAsync(FOLGA_DA_PINTURA_MS)
    expect(pintar).toHaveBeenCalledTimes(5)
    expect(coresLisas()).toBe(0)
  })

  // "O Nítido tem 15 px por casa em 200x200 e sai serrilhado a 110%" (conferência de 23/12/2026).
  it('no Nítido de um mapa grande, com a mão parada, pinta por cima só a parte à vista, na definição da tela e com teto', async () => {
    const soltas: string[] = []
    const pintar = vi.fn<PintarAndar>().mockImplementation(async ({ plano }) => {
      const nome = `${Math.round(plano.origem.x)}`
      return { no: new Container({ label: nome }), incompleta: false, soltar: () => soltas.push(nome) }
    })
    const embaixo = criarPisoDeBaixoNoEditor()
    embaixo.ligarPintor(pintar)
    embaixo.atualizar({ mapa: createEmptyMap('m', 'Mapa', 200, 200, 64), piso: 0, altura: 'alta', modo: 'nitido' })
    const olhar = async (x: number, escala: number) => {
      embaixo.ajustarAVista({ minX: x, minY: 6000, maxX: x + 1600 / escala, maxY: 6000 + 900 / escala }, escala)
      await vi.advanceTimersByTimeAsync(FOLGA_DO_DETALHE_MS)
    }
    await vi.advanceTimersByTimeAsync(FOLGA_DA_PINTURA_MS)
    expect(pintar).toHaveBeenCalledTimes(1)

    // Andando, nada; parou, uma pintura só, da parte à vista.
    for (const x of [2000, 2400, 2800]) embaixo.ajustarAVista({ minX: x, minY: 6000, maxX: x + 1600, maxY: 6900 }, 1)
    expect(pintar).toHaveBeenCalledTimes(1)
    await olhar(3000, 1)
    expect(pintar).toHaveBeenCalledTimes(2)
    const plano = pintar.mock.calls[1]?.[0].plano
    expect(plano?.escala).toBe(1)
    expect(plano?.origem.x).toBeLessThan(3000)
    expect((plano?.largura ?? 0) * (plano?.altura ?? 0)).toBeLessThanOrEqual(5_010_000)

    // Um passo que ainda cai no que está pintado não refaz; sair dele, sim, e o de antes é devolvido.
    await olhar(3100, 1)
    expect(pintar).toHaveBeenCalledTimes(2)
    await olhar(9000, 1)
    expect(pintar).toHaveBeenCalledTimes(3)
    expect(soltas).toEqual(['2600'])
    // De longe a pintura inteira basta.
    await olhar(0, 0.1)
    expect(pintar).toHaveBeenCalledTimes(3)
    expect(soltas).toHaveLength(2)
  })
})
