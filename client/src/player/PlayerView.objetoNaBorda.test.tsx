import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, Graphics } from 'pixi.js'
import { createEmptyMap } from '../lib/mapFactory'
import { PROP_SILHOUETTE_FILL_ALPHA, PROP_SILHOUETTE_FILL_COLOR } from '../pixi/drawPropSilhouettes'
import type { MapData, Prop, RegionPoint } from '../types/map'
import { DEFAULT_PLAYER_SETTINGS } from './PlayerPanel'
import { PlayerView } from './PlayerView'

/**
 * OBJETO QUE PASSA DA BORDA DO MAPA, na TELA do jogador (bug do dono de 09/12/2026, "era para aparecer só a parte
 * visivel"). O cano do esgoto entra na sala pela parede oeste, que encosta na borda esquerda do mapa: o recorte
 * manda o cano inteiro (a ponta dentro da sala está à vista, 2ffd477bc), e a névoa só cobre o retângulo do mapa.
 * Sem recorte, o pedaço de FORA do mapa aparecia inteiro sobre o fundo escuro da tela.
 *
 * Sem navegador, como `PlayerView.silhueta.test.tsx`: só o `Application` é trocado, e o que se lê é a máscara que
 * o Pixi usaria. O pixel fica com a prova e2e (`e2e/prova-cano-recortado.spec.ts`).
 */

const tela = vi.hoisted(() => ({ palcos: [] as Container[], quadros: new Array<() => void>() }))

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, 800, 600)
    readonly renderer = { resolution: 1, background: { alpha: 1 } }
    readonly ticker = {
      add: (quadro: () => void) => {
        tela.quadros.push(quadro)
      },
      remove: (quadro: () => void) => {
        const i = tela.quadros.indexOf(quadro)
        if (i >= 0) tela.quadros.splice(i, 1)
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
const CASAS = 25
const LADO = GRADE * CASAS
/** O cano deitado, 250 x 50, com o centro 30 px FORA da borda esquerda: a ponta da direita entra 95 px no mapa. */
const CANO_NA_BORDA: Prop = { id: 'cano', x: -30, y: 300, width: 250, height: 50, src: '', linkedMapPath: null }
/** O mesmo cano todo dentro do mapa. */
const CANO_DENTRO: Prop = { ...CANO_NA_BORDA, x: 200 }
/** Em pé (90°) no canto de cima: a caixa girada passa da borda de cima, a reta não passaria. */
const CANO_EM_PE_NO_TOPO: Prop = { ...CANO_NA_BORDA, x: 300, y: 100, rotation: 90 }
const VISAO: RegionPoint[][] = [
  [
    { x: 0, y: 0 },
    { x: 400, y: 0 },
    { x: 400, y: 600 },
    { x: 0, y: 600 },
  ],
]
const SEM_FICHAS: string[] = []

function pacote(props: Prop[]): MapData {
  return { ...createEmptyMap('m-esgoto', '', CASAS, CASAS, GRADE), props }
}

type Instrucao = Graphics['context']['instructions'][number]

function ehPreenchimentoDeSilhueta(i: Instrucao): boolean {
  return i.action === 'fill' && i.data.style.color === PROP_SILHOUETTE_FILL_COLOR && i.data.style.alpha === PROP_SILHOUETTE_FILL_ALPHA
}

function mundo(): Container {
  const world = tela.palcos.at(-1)?.children[0]
  if (!(world instanceof Container)) throw new Error('a PlayerView não montou o mundo no palco')
  return world
}

function camadaDasSilhuetas(): Graphics {
  const camadas = mundo().children.filter((c): c is Graphics => c instanceof Graphics && c.context.instructions.some(ehPreenchimentoDeSilhueta))
  expect(camadas).toHaveLength(1)
  return camadas[0]
}

/** As faixas que levam os móveis, além da silhueta: chama, imagem, rótulo e o preso na parede. */
function outrasFaixasDosMoveis(): Container[] {
  const world = mundo()
  const pelaEtiqueta = (label: string): Container => {
    const no = world.children.find((c) => c.label === label)
    if (no === undefined) throw new Error(`o mundo não tem a faixa ${label}`)
    return no
  }
  const chamas = pelaEtiqueta('chamas')
  const naParede = pelaEtiqueta('objetosNaParede')
  // Imagem e rótulo dos móveis: os contêineres logo acima da chama e o dos rótulos, achados pela posição na pilha.
  const imagens = world.children[world.getChildIndex(chamas) + 1]
  return [chamas, imagens, naParede]
}

/** A caixa da máscara (o retângulo que o Pixi usaria no stencil). */
function caixaDaMascara(no: Container): { minX: number; minY: number; maxX: number; maxY: number } {
  const mascara = no.mask
  if (!(mascara instanceof Graphics)) throw new Error(`a faixa ${no.label} não tem máscara`)
  const { minX, minY, maxX, maxY } = mascara.context.bounds
  return { minX, minY, maxX, maxY }
}

describe('PlayerView — o objeto que passa da borda do mapa aparece só dentro do mapa', () => {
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
    raiz = document.createElement('div')
    document.body.appendChild(raiz)
    root = createRoot(raiz)
  })

  afterEach(() => {
    act(() => root.unmount())
    raiz.remove()
    vi.unstubAllGlobals()
  })

  function conteiner(): HTMLElement {
    const el = raiz.firstElementChild
    if (!(el instanceof HTMLElement)) throw new Error('a PlayerView não renderizou o contêiner')
    return el
  }

  async function mostra(map: MapData): Promise<void> {
    await act(async () => {
      root.render(
        <PlayerView map={map} vision={VISAO} ownTokens={SEM_FICHAS} settings={DEFAULT_PLAYER_SETTINGS} focusTokenId={null} focusSeq={0} onMove={() => {}} />,
      )
    })
  }

  async function monta(map: MapData): Promise<void> {
    await mostra(map)
    await vi.waitFor(() => expect(conteiner().dataset.propsCount).toBeDefined())
  }

  it('o cano com um pedaço fora do mapa: a silhueta e as outras faixas dos móveis se recortam no retângulo do mapa', async () => {
    await monta(pacote([CANO_NA_BORDA]))

    expect(conteiner().dataset.propsCount).toBe('1')
    const mapa = { minX: 0, minY: 0, maxX: LADO, maxY: LADO }
    expect(caixaDaMascara(camadaDasSilhuetas())).toEqual(mapa)
    for (const no of outrasFaixasDosMoveis()) expect(caixaDaMascara(no)).toEqual(mapa)
  })

  it('a caixa girada conta: em pé no topo, passa da borda de cima e se recorta', async () => {
    await monta(pacote([CANO_EM_PE_NO_TOPO]))
    expect(camadaDasSilhuetas().mask).toBeInstanceOf(Graphics)
  })

  it('todo dentro do mapa: nenhuma faixa dos móveis paga máscara, e a que tinha solta quando o cano entra', async () => {
    await monta(pacote([CANO_DENTRO]))
    const silhuetas = camadaDasSilhuetas()
    expect(silhuetas.mask ?? null).toBeNull()
    for (const no of outrasFaixasDosMoveis()) expect(no.mask ?? null).toBeNull()

    await mostra(pacote([CANO_NA_BORDA]))
    expect(silhuetas.mask).toBeInstanceOf(Graphics)

    await mostra(pacote([CANO_DENTRO]))
    expect(silhuetas.mask ?? null).toBeNull()
    for (const no of outrasFaixasDosMoveis()) expect(no.mask ?? null).toBeNull()
  })
})
