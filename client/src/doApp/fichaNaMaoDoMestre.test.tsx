import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { createEmptyMap } from '../lib/mapFactory'
import { ANA, criarBancada, fichaNaJanela, GRADE, semAventura, type Bancada } from '../net/visaoDeTeste/visaoDeTeste.fixture'
import type { PlayerConnection } from '../player/playerConnection'
import { segurarNoArrasto } from '../pixi/canvas/ponteiro/arrastoDaFicha'
import { useNaMaoDoMestreStore } from '../stores/mapa/naMaoDoMestre'
import { ligarSinalDeGesto, useMapStore } from '../stores/mapStore'
import type { Token } from '../types/map'
import { useAvisosAsPontes } from './useAvisosAsPontes'

/**
 * A FICHA NA MÃO DO MESTRE, na tela de quem joga: das stores de verdade, pelos avisos do App, até o cliente do jogador:
 * a descoberta segue o lugar onde a ficha é solta.
 */
const BENTO: Token = { ...ANA, id: 'tok-bento', name: 'Bento', y: 175 }
const QUARTO = buildRoomFromDraft('quarto', ['n', 'l', 's', 'o'], { x: 400, y: 50 }, { x: 600, y: 300 }, undefined, undefined, 'Quarto dos fundos')
const DENTRO = { x: 475, y: 175 }
const DO_OUTRO_LADO = { x: 825, y: 125 }

describe('a ficha na mão do mestre', () => {
  let bancada: Bancada
  let noGesto = false
  const desligar: (() => void)[] = []

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    semAventura()
    useMapStore.getState().loadMap({ ...createEmptyMap('m-quarto', 'Corredor', 20, 10, GRADE), tokens: [ANA, BENTO], regions: [QUARTO.region], walls: QUARTO.walls })
    bancada = criarBancada()
    desligar.push(ligarSinalDeGesto(() => noGesto))
    const raiz = createRoot(document.createElement('div'))
    function Avisos() {
      useAvisosAsPontes((avisar) => {
        const ponte = bancada.controlador.ponte()
        if (ponte !== null) avisar(ponte)
      })
      return null
    }
    act(() => raiz.render(<Avisos />))
    desligar.push(() => act(() => raiz.unmount()), () => bancada.controlador.fechar())
  })
  afterEach(() => {
    noGesto = false
    segurarNoArrasto([])
    for (const parar of desligar.splice(0)) parar()
  })

  /** Um gesto do mestre: os passos, com tempo de cada um chegar à tela dela, e o soltar. */
  async function arrastar(passos: readonly (() => void)[]): Promise<void> {
    segurarNoArrasto([{ kind: 'token', id: ANA.id }])
    noGesto = true
    for (const passo of passos) {
      act(passo)
      await new Promise((pronto) => setTimeout(pronto, 120))
    }
    noGesto = false
    act(() => segurarNoArrasto([]))
  }
  const salas = (conexao: PlayerConnection): (string | undefined)[] => (conexao.getState().map?.regions ?? []).map((r) => r.room?.name)
  /** Todas as salas que passaram pela tela dela desde agora. */
  function vigiar(conexao: PlayerConnection): Set<string | undefined> {
    const vistas = new Set<string | undefined>()
    desligar.push(conexao.subscribe(() => { for (const sala of salas(conexao)) vistas.add(sala) }))
    return vistas
  }

  it('com o Ctrl, conta o lugar onde a ficha é solta', async () => {
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()
    const vistas = vigiar(conexao)
    const levar = ({ x, y }: { x: number; y: number }) => () => useMapStore.getState().moveTokenLive(ANA.id, x, y, true)

    await arrastar([levar({ x: 300, y: 150 }), levar(DENTRO), levar({ x: 525, y: 150 }), levar(DO_OUTRO_LADO)])
    await vi.waitFor(() => expect(fichaNaJanela(conexao, ANA.id)).toMatchObject(DO_OUTRO_LADO))
    expect([...vistas]).toEqual([])

    await arrastar([levar(DENTRO)])
    await vi.waitFor(() => expect(salas(conexao)).toEqual(['Quarto dos fundos']))
    expect(fichaNaJanela(conexao, ANA.id)).toMatchObject(DENTRO)
  })

  it('o arrasto de várias, que não confere parede, conta igual', async () => {
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()
    const vistas = vigiar(conexao)
    useMapStore.getState().setSelection([{ kind: 'token', id: ANA.id }, { kind: 'token', id: BENTO.id }])
    const andar = (dx: number) => () => useMapStore.getState().moveSelectionLive(dx, 0)

    // Até a primeira parede o arrasto é o de sempre; daí em diante, espera o soltar.
    const naMao = () => useNaMaoDoMestreStore.getState().lugares.size
    await arrastar([andar(150), () => expect(naMao()).toBe(0), andar(200), () => expect(naMao()).toBe(2), andar(300)])
    await vi.waitFor(() => expect(fichaNaJanela(conexao, ANA.id)?.x).toBe(ANA.x + 650))
    expect([...vistas]).toEqual([])
  })
})
