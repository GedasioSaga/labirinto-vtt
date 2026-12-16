import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, RegionPoint } from '../types/map'
import type { PlataformaVista } from '../types/mapa/plataformas'
import { DEFAULT_PLAYER_SETTINGS, type PlayerViewSettings } from './PlayerPanel'
import { PlayerView } from './PlayerView'

/**
 * PLATAFORMAS na tela da jogadora: a viagem (encolher e escurecer) obedece à chave "Efeitos do mapa", como o gás
 * pintado. Desligada, a plataforma troca de parada sem animação (o mesmo do movimento reduzido). Sem navegador: só o
 * `Application` do Pixi (WebGL) é trocado; a camada das plataformas é a de verdade, lida pelo `data-plataforma-andando`.
 */

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, 800, 600)
    readonly renderer = { resolution: 1, background: { alpha: 1 } }
    readonly ticker = { add: () => undefined, remove: () => undefined }
    readonly canvas = document.createElement('canvas')
    async init(): Promise<void> {}
    resize(): void {}
    destroy(): void {
      this.canvas.remove()
    }
  }
  return { ...pixi, Application: ApplicationSemGpu }
})

const VISAO: RegionPoint[][] = [
  [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 400 },
    { x: 0, y: 400 },
  ],
]
const SEM_FICHAS: string[] = []
const VIAGEM_MS = 60_000

function mapaComViagem(): MapData {
  const plataforma: PlataformaVista = {
    id: 'p1',
    x: 80,
    y: 80,
    largura: 80,
    altura: 80,
    aparencia: 'madeira',
    estado: 'aqui',
    viagem: { fase: 'chega', sentido: 'sobe', inicio: Date.now(), ms: VIAGEM_MS },
  }
  return { ...createEmptyMap('m-elevador', '', 20, 20, 40), plataformasVistas: [plataforma] }
}

describe('PlayerView — plataformas', () => {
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

  async function mostra(map: MapData, settings: PlayerViewSettings): Promise<void> {
    await act(async () => {
      root.render(<PlayerView map={map} vision={VISAO} ownTokens={SEM_FICHAS} settings={settings} focusTokenId={null} focusSeq={0} onMove={() => {}} />)
    })
  }

  const andando = (): string | undefined => raiz.querySelector<HTMLElement>('[data-plataforma-andando]')?.dataset.plataformaAndando

  it('a viagem anda com "Efeitos do mapa" ligado e troca de parada direto com ele desligado, como o movimento reduzido', async () => {
    const mapa = mapaComViagem()
    await mostra(mapa, DEFAULT_PLAYER_SETTINGS)
    await vi.waitFor(() => expect(andando()).toBe('1'))
    await mostra(mapa, { ...DEFAULT_PLAYER_SETTINGS, mapEffects: false })
    await vi.waitFor(() => expect(andando()).toBe('0'))
    await mostra(mapa, DEFAULT_PLAYER_SETTINGS)
    await vi.waitFor(() => expect(andando()).toBe('1'))
  })
})
