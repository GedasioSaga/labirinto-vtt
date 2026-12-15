import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container } from 'pixi.js'
import { FAIXAS_JOGADOR } from '../lib/camadas/ordem'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, RegionPoint } from '../types/map'
import { DEFAULT_PLAYER_SETTINGS } from './PlayerPanel'
import { PlayerView } from './PlayerView'
import { LAST_SEEN_LAYER_LABEL } from './lastSeen'

/**
 * A VIDA NA TELA DA JOGADORA (R0.3 da rotina de NPC) mora na faixa própria `genteDaVida`, como no editor do mestre
 * (`docs/planos/imersao/ROTINA-ARQUITETURA.md` §4 item 3: "embaixo do mapa de luz"), e não dentro da camada do último
 * avistamento. Lá dentro ela contava como contorno de colega (`PlayerView.ultimoAvistamento.test.tsx`) e sumia junto
 * quando a foto do telhado que fecha esconde os contornos (`vista/telhadosNaCena.ts`, `fotografarArea`).
 *
 * Sem navegador, como em `PlayerView.ultimoAvistamento.test.tsx`: só o `Application` (pede WebGL) é trocado. O
 * `generateTexture` de mentira anota o que a foto veria e falha como sem GPU (o telhado segue, sem foto).
 */

interface OQueAFotoViu {
  lembrancaVisivel: boolean
  vidaNoQuadro: boolean
}

const tela = vi.hoisted(() => ({
  palcos: [] as Container[],
  quadros: [] as Array<() => void>,
  fotos: [] as OQueAFotoViu[],
  /** Lê a cena no instante da foto; o teste liga depois de montar. */
  olhar: null as null | (() => OQueAFotoViu),
}))

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, 800, 600)
    readonly renderer = {
      resolution: 1,
      background: { alpha: 1 },
      generateTexture: (): never => {
        if (tela.olhar !== null) tela.fotos.push(tela.olhar())
        throw new Error('sem GPU no teste')
      },
    }
    readonly ticker = {
      add: (quadro: () => void) => {
        tela.quadros.push(quadro)
      },
      remove: (quadro: () => void) => {
        const k = tela.quadros.indexOf(quadro)
        if (k >= 0) tela.quadros.splice(k, 1)
      },
    }
    readonly canvas = document.createElement('canvas')
    constructor() {
      tela.palcos.push(this.stage)
    }
    async init(): Promise<void> {}
    resize(): void {}
    destroy(): void {
      this.canvas.remove()
    }
  }
  return { ...pixi, Application: ApplicationSemGpu }
})

const GRADE = 40
const LADO = 25
const VISAO: RegionPoint[][] = [
  [
    { x: 0, y: 0 },
    { x: LADO * GRADE, y: 0 },
    { x: LADO * GRADE, y: LADO * GRADE },
    { x: 0, y: LADO * GRADE },
  ],
]

/** Uma casa; com teto fechado, como o recorte manda quando a ficha está fora; aberto (a ficha entrou), sem o teto. */
function casa(teto: boolean): Region {
  return {
    id: 'casa',
    points: [
      { x: 200, y: 200 },
      { x: 600, y: 200 },
      { x: 600, y: 600 },
      { x: 200, y: 600 },
    ],
    tag: '',
    fillColor: '#654',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: '', roof: teto },
  }
}

function pacote(teto: boolean): MapData {
  return { ...createEmptyMap('m-vila', '', LADO, LADO, GRADE), regions: [casa(teto)] }
}

function mundo(): Container {
  const world = tela.palcos.at(-1)?.children[0]
  if (!(world instanceof Container)) throw new Error('a PlayerView não montou o mundo no palco')
  return world
}

function camadaDosFantasmas(): Container {
  const camada = mundo().getChildByLabel(LAST_SEEN_LAYER_LABEL)
  if (camada === null) throw new Error('a PlayerView não montou a camada do último avistamento')
  return camada
}

/** A camada da gente (`pixi/gente/camadaDaGente.ts`, rótulo 'vida'), onde quer que more no mundo. */
function camadaDaVida(): Container {
  const vida = mundo().getChildByLabel('vida', true)
  if (vida === null) throw new Error('a PlayerView não montou a camada da vida')
  return vida
}

function antepassados(no: Container): Container[] {
  const lista: Container[] = []
  for (let pai = no.parent; pai !== null; pai = pai.parent) lista.push(pai)
  return lista
}

/** O nó entra no quadro do mundo: ele e cada pai até o mundo estão visíveis. */
function noQuadro(no: Container, world: Container): boolean {
  for (let c: Container | null = no; c !== null; c = c.parent) {
    if (!c.visible) return false
    if (c === world) return true
  }
  return false
}

describe('PlayerView — a gente de fundo na faixa dela', () => {
  let raiz: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe(): void {}
        unobserve(): void {}
        disconnect(): void {}
      },
    )
    tela.palcos.length = 0
    tela.quadros.length = 0
    tela.fotos.length = 0
    tela.olhar = null
    raiz = document.createElement('div')
    document.body.appendChild(raiz)
    root = createRoot(raiz)
  })

  afterEach(() => {
    act(() => root.unmount())
    raiz.remove()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  function conteiner(): HTMLElement {
    const el = raiz.firstElementChild
    if (!(el instanceof HTMLElement)) throw new Error('a PlayerView não renderizou o contêiner')
    return el
  }

  async function mostra(map: MapData): Promise<void> {
    await act(async () => {
      root.render(
        <PlayerView
          map={map}
          vision={VISAO}
          ownTokens={[]}
          settings={DEFAULT_PLAYER_SETTINGS}
          focusTokenId={null}
          focusSeq={0}
          onMove={() => {}}
        />,
      )
    })
  }

  async function monta(map: MapData): Promise<void> {
    await mostra(map)
    await vi.waitFor(() => expect(conteiner().dataset.tokensCount).toBe('0'))
  }

  it('mora na faixa genteDaVida, sob a névoa e a penumbra (R1.3) e abaixo dos telhados e das fichas, fora do último avistamento', async () => {
    await monta(pacote(true))
    const vida = camadaDaVida()
    const lembranca = camadaDosFantasmas()
    expect(antepassados(vida)).not.toContain(lembranca)

    const indice = (id: string): number => FAIXAS_JOGADOR.findIndex((faixa) => faixa.id === id)
    const faixa = indice('genteDaVida')
    // R1.3: embaixo da luz e da sombra do mapa. A penumbra (o escuro da beira da vista) e a névoa passam por cima.
    expect(faixa).toBeGreaterThan(indice('lights'))
    expect(faixa).toBeLessThan(indice('penumbra'))
    expect(faixa).toBeLessThan(indice('fogUnknown'))
    expect(faixa).toBeLessThan(indice('roofCut'))
    expect(faixa).toBeLessThan(indice('tokens'))
    expect(FAIXAS_JOGADOR[faixa]?.camadas).toEqual([])
    expect(FAIXAS_JOGADOR[faixa]?.zona).toBe('sob-a-nevoa')
    // A camada é filha direta do container da faixa, no lugar dela no mundo, e não pega toque.
    const pai = vida.parent
    expect(pai).not.toBeNull()
    expect(pai?.parent).toBe(mundo())
    expect(mundo().children.indexOf(pai ?? vida)).toBe(faixa)
    expect(pai?.eventMode).toBe('none')
  })

  it('a foto do telhado que fecha esconde os contornos do último avistamento, mas não a gente', async () => {
    await monta(pacote(true))
    tela.olhar = () => ({ lembrancaVisivel: camadaDosFantasmas().visible, vidaNoQuadro: noQuadro(camadaDaVida(), mundo()) })
    // A ficha entra (o teto abre e desbota) e sai (o teto que desbotava volta a fechar: a foto da sala).
    await mostra(pacote(false))
    await mostra(pacote(true))

    expect(tela.fotos.length).toBeGreaterThan(0)
    // A foto rodou de verdade: no instante dela os contornos estavam escondidos...
    expect(tela.fotos.map((f) => f.lembrancaVisivel)).toEqual(tela.fotos.map(() => false))
    // ...e a gente continuava no quadro.
    expect(tela.fotos.map((f) => f.vidaNoQuadro)).toEqual(tela.fotos.map(() => true))
    // Depois da foto, tudo volta.
    expect(camadaDosFantasmas().visible).toBe(true)
    expect(noQuadro(camadaDaVida(), mundo())).toBe(true)
  })
})
