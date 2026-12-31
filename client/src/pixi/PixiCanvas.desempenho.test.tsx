import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent, Graphics, Text } from 'pixi.js'
import { SMART_GUIDE_COLOR } from './constants'
import { createEmptyMap } from '../lib/mapFactory'
import { imageExportScale, type MapImageExporter } from '../lib/mapImageExport'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Token } from '../types/map'
import { PixiCanvas } from './PixiCanvas'
import { ENDIREITAR_FANTASMA_LABEL } from './straightenGhost'
import { FANTASMA_DE_TESTE_LABEL } from './drawFantasmaDeTeste'
import { syncWorldTextResolution, TEXT_RESOLUTION_DEBOUNCE_MS } from './textResolution'

/**
 * DESEMPENHO DO CANVAS DO MESTRE (P2 e P7 da lista de 01/10/2026), com o
 * PixiCanvas montado pelo caminho de verdade — mesmo arranjo sem GPU de
 * `PixiCanvas.movimento.test.tsx`.
 *
 * P2: o `world` não recebe evento do Pixi e é um grupo de render; o contorno
 * de hover, refeito a cada pointermove, tem grupo próprio para não refazer os
 * lotes do mapa inteiro — e, desde o pedido 3 (fatia 4), também o rascunho, a
 * guia e o rótulo de medida do desenho; desde o pedido 5 (fatia 4), o
 * fantasma do endireitar, que muda o alpha a cada quadro enquanto apaga; desde
 * a Visão de jogador (entrega 3), a camada do fantasma da ficha de teste, que
 * desliza, acende e apaga quadro a quadro com o mapa parado. P7: o
 * arrasto da ficha não percorre todos os textos do mundo a cada passo; só nome
 * novo ou renomeado pede a ressincronização.
 */

const tela = vi.hoisted(() => {
  const apps: { stage: Container }[] = []
  return { apps, largura: 1200, altura: 800 }
})

/**
 * Sem GPU não há quadro para esperar: a espera da abertura do editor (`esperarAGpuSossegar`, e71ef058d, 01/12/2026)
 * resolve pelos quadros do jsdom ou, com a máquina carregada, só no teto de 2 s; o `monta` não espera o `init` e a
 * ficha ainda não está no palco. Aqui ela resolve na hora, como antes de e71ef058d; o resto do módulo é o real.
 */
vi.mock('./aberturaDoEditor', async (importOriginal) => ({
  ...(await importOriginal<typeof import('./aberturaDoEditor')>()),
  esperarAGpuSossegar: async (): Promise<void> => {},
}))

vi.mock('pixi.js', async (importOriginal) => {
  const pixi = await importOriginal<typeof import('pixi.js')>()
  class ApplicationSemGpu {
    readonly stage = new pixi.Container()
    readonly screen = new pixi.Rectangle(0, 0, tela.largura, tela.altura)
    // `extract` devolve um PNG mínimo: a exportação de imagem roda inteira sem placa de vídeo.
    readonly renderer = Object.assign(new pixi.EventEmitter(), {
      resolution: 1,
      extract: { base64: async () => 'data:image/png;base64,AAAA' },
    })
    readonly ticker = new pixi.Ticker()
    readonly canvas = document.createElement('canvas')
    constructor() {
      tela.apps.push({ stage: this.stage })
    }
    async init(): Promise<void> {}
    resize(): void {}
    destroy(): void {
      this.canvas.remove()
    }
  }
  class TextSemMedida extends pixi.Text {
    protected override updateBounds(): void {
      this._bounds.set(0, 0, 40, 14)
    }
  }
  return { ...pixi, Application: ApplicationSemGpu, Text: TextSemMedida }
})

// O espião conta quantas vezes o canvas percorre os textos do mundo; a conta continua a de verdade.
vi.mock('./textResolution', async (importOriginal) => {
  const real = await importOriginal<typeof import('./textResolution')>()
  return { ...real, syncWorldTextResolution: vi.fn(real.syncWorldTextResolution) }
})
const percorreTextos = vi.mocked(syncWorldTextResolution)

const GRADE = 64
/** Cor do contorno de hover (`drawHover.ts`). */
const COR_DO_HOVER = 0x6fc3ff

function ficha(id: string, name: string, x: number, y: number): Token {
  return { id, characterId: null, name, x, y, size: 1, image: null }
}

function mapa(): MapData {
  return {
    ...createEmptyMap('m_canvas_desempenho', 'Desempenho', 40, 20, GRADE),
    tokens: [ficha('lanterna', 'Lanterna', 160, 160), ficha('machado', 'Machado', 160, 480)],
  }
}

let raiz: HTMLDivElement
let root: Root
const exportador = vi.fn<(exporter: MapImageExporter | null) => void>()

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
  tela.apps.length = 0
  exportador.mockClear()
  useMapStore.setState({
    map: mapa(),
    selection: [],
    past: [],
    future: [],
    activeTool: 'select',
    snapTargets: { token: false, wall: false, prop: false },
    camera: { x: 0, y: 0, scale: 1 },
  })
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
  vi.unstubAllGlobals()
})

/** Monta e espera o ajuste de texto agendado pela câmera inicial passar: daí em diante cada percurso conta. */
async function monta(): Promise<void> {
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, TEXT_RESOLUTION_DEBOUNCE_MS + 50))
  })
  percorreTextos.mockClear()
}

function stage(): Container {
  const atual = tela.apps.at(-1)
  if (atual === undefined) throw new Error('o PixiCanvas não criou o Application')
  return atual.stage
}

function mundo(): Container {
  const world = stage().children[0]
  if (world === undefined) throw new Error('sem world')
  return world
}

function descendentes(no: Container): Container[] {
  return no.children.flatMap((filho) => [filho, ...descendentes(filho)])
}

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', ponto: { x: number; y: number }): void {
  const camera = useMapStore.getState().camera
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = 0
  e.global.set(camera.x + ponto.x * camera.scale, camera.y + ponto.y * camera.scale)
  act(() => {
    stage().emit(tipo, e)
  })
}

function contornoDeHover(): Graphics {
  for (const no of descendentes(mundo())) {
    if (!(no instanceof Graphics)) continue
    if (no.context.instructions.some((i) => i.action === 'stroke' && i.data.style.color === COR_DO_HOVER)) return no
  }
  throw new Error('sem contorno de hover')
}

/** O Graphics do mundo que tem traço desta cor agora. */
function graficoComTraco(cor: number): Graphics {
  for (const no of descendentes(mundo())) {
    if (no instanceof Graphics && no.context.instructions.some((i) => i.action === 'stroke' && i.data.style.color === cor)) return no
  }
  throw new Error(`sem traço da cor ${cor.toString(16)}`)
}

/** Cor do rascunho da linha no teste: única no mapa, para achar o Graphics dele. */
const COR_DO_RASCUNHO = 0x12ab34

describe('PixiCanvas — o mundo fora da árvore de eventos e em grupos de render (P2)', () => {
  it('o world não recebe evento do Pixi e é grupo de render; dentro dele só tem grupo próprio o que muda a cada pointermove ou quadro com o mapa parado: o contorno de hover, ao desenhar o rascunho, a guia e o rótulo de medida, o fantasma do endireitar, o da ficha de teste, as três prévias do spray de carimbos, as nuvens que andam e os fogos que tremulam (a grade não)', async () => {
    await monta()
    ponteiro('pointermove', { x: 160, y: 160 })
    const hover = contornoDeHover()
    // Uma linha em curso, deitada: o rascunho, a guia (a ponta na altura do
    // começo, pedido 3, fatia 4) e o rótulo "comprimento · ângulo". A ponta
    // fica EXATA na reta do começo: o zoom aqui é o do enquadramento das
    // fichas, e a tolerância em px de tela encolhe no mundo.
    act(() => useMapStore.setState({ activeTool: 'line', drawColor: `#${COR_DO_RASCUNHO.toString(16)}` }))
    ponteiro('pointerdown', { x: 400, y: 300 })
    ponteiro('pointermove', { x: 700, y: 300 })
    const rascunho = graficoComTraco(COR_DO_RASCUNHO)
    const guia = graficoComTraco(SMART_GUIDE_COLOR)
    // `null` = o rótulo não apareceu, e o teste cai na asserção logo abaixo.
    const rotulo = descendentes(mundo()).find((no) => no instanceof Text && no.text.includes('°'))?.parent ?? null
    expect(rotulo).not.toBeNull()
    // `null` = o fantasma não existe, e o teste cai na asserção logo abaixo.
    const fantasma = descendentes(mundo()).find((no) => no.label === ENDIREITAR_FANTASMA_LABEL) ?? null
    expect(fantasma).not.toBeNull()
    // A camada do fantasma da ficha de teste: o pai da raiz dele (que existe desde a montagem, escondida).
    const camadaDoTeste = descendentes(mundo()).find((no) => no.label === FANTASMA_DE_TESTE_LABEL)?.parent ?? null
    expect(camadaDoTeste).not.toBeNull()
    // A prévia do spray de carimbos muda a cada passo do arrasto: grupo próprio,
    // existe desde a montagem (vazia), como a camada do fantasma de teste.
    // São TRÊS desenhistas (22/12/2026, item 20, `pixi/copas/carimbosComCopas.ts`): o do chão, o das copas e o do que
    // está no ar. O spray de árvore ou de nuvem muda a prévia dos dois de cima a cada passo, então cada um tem a sua; sem
    // copa nem nuvem no mapa, os dois ficam escondidos na camada das copas e não entram no quadro.
    const previasDosCarimbos = descendentes(mundo()).filter((no) => no.label === 'carimbos-rascunho')
    expect(previasDosCarimbos).toHaveLength(3)
    const copas = descendentes(mundo()).find((no) => no.label === 'copas') ?? null
    expect(copas?.visible).toBe(false)
    expect(previasDosCarimbos.filter((previa) => copas !== null && descendentes(copas).includes(previa))).toHaveLength(2)
    // As NUVENS andam a cada quadro com o mapa parado (`drawNuvens.ts`): grupo
    // próprio, existe desde a montagem (escondida fora do Continente).
    const nuvens = descendentes(mundo()).find((no) => no.label === 'nuvens') ?? null
    expect(nuvens).not.toBeNull()
    // Os TELHADOS (commit a64c7cb3) são grupo próprio: o alpha vale para o telhado
    // inteiro e o fade de 300 ms não repinta o resto do mundo.
    const telhados = descendentes(mundo()).find((no) => no.label === 'telhados') ?? null
    expect(telhados).not.toBeNull()
    // Os FOGOS (objeto Fogo, `fogosDoMapa.ts`) tremulam a cada quadro com o mapa
    // parado, como as nuvens: grupo próprio, existe desde a montagem (vazio sem fogo).
    const fogos = descendentes(mundo()).find((no) => no.label === 'fogos') ?? null
    expect(fogos).not.toBeNull()
    // Os PRÉDIOS (28/12, `predios/prediosNoEditor.ts`) são grupo próprio como os telhados: o corte ao entrar e o véu
    // não refazem os lotes do mapa inteiro. Existe desde a montagem (vazio sem prédio).
    const predios = descendentes(mundo()).find((no) => no.label === 'predios') ?? null
    expect(predios).not.toBeNull()
    // Os VAGÕES e a FUMAÇA (28/12, `ferrovia/desenhoDosVagoes.ts`) mudam a cada quadro com o mapa parado: um grupo para cada. Os
    // vagões do piso de baixo (29/12, `trensNoMapa.ts`, `embaixo`) também andam sozinhos; no térreo a camada deles nem entra no quadro.
    const pisoDeBaixo = descendentes(mundo()).find((no) => no.label === 'piso-de-baixo') ?? null
    expect(pisoDeBaixo?.visible).toBe(false)
    const doPisoDeBaixo = pisoDeBaixo === null ? [] : descendentes(pisoDeBaixo)
    const vagoes = descendentes(mundo()).filter((no) => no.label === 'vagoes')
    expect(vagoes.map((no) => doPisoDeBaixo.includes(no))).toEqual([true, false])
    const fumaca = descendentes(mundo()).find((no) => no.label === 'fumaca') ?? null
    expect(fumaca).not.toBeNull()
    // A NÉVOA BAIXA da atmosfera (31/12, `atmosfera/nevoaBaixa.ts`) corre no chão a cada quadro com o mapa parado: um grupo só dela,
    // vazio sem atmosfera. O céu e o véu só entram no mundo quando há o que mostrar.
    const nevoaBaixa = descendentes(mundo()).find((no) => no.label === 'nevoaBaixa')?.children.flatMap((no) => descendentes(no).concat(no)).find((no) => no.isRenderGroup) ?? null
    expect(nevoaBaixa).not.toBeNull()

    expect(mundo().eventMode).toBe('none')
    expect(mundo().isRenderGroup).toBe(true)
    const grupos = descendentes(mundo()).filter((no) => no.isRenderGroup)
    // O laranja das paredes tortas (alinhamento de paredes, ada7b898e, 17/11/2026) tem grupo PRÓPRIO dentro do grupo
    // dos rótulos: o rótulo e o verde mudam a cada pointermove, e sem ele cada mudança refazia as paredes tortas.
    const paredesTortas = rotulo?.children.find((no) => no instanceof Graphics && no.isRenderGroup) ?? null
    expect(paredesTortas).not.toBeNull()
    expect(grupos).toHaveLength(18)
    for (const proprio of [hover, rascunho, guia, rotulo, paredesTortas, fantasma, camadaDoTeste, ...previasDosCarimbos, nuvens, telhados, fogos, predios, ...vagoes, fumaca, nevoaBaixa]) expect(grupos).toContain(proprio)
  })

  it('os ouvintes continuam no stage: o hover segue o ponteiro e o arrasto move a ficha', async () => {
    await monta()
    ponteiro('pointermove', { x: 160, y: 160 })
    expect(contornoDeHover().visible).toBe(true)

    ponteiro('pointerdown', { x: 160, y: 160 })
    ponteiro('pointermove', { x: 300, y: 160 })
    ponteiro('pointerup', { x: 300, y: 160 })
    expect(useMapStore.getState().map.tokens.find((t) => t.id === 'lanterna')).toMatchObject({ x: 300, y: 160 })
  })
})

describe('PixiCanvas — o arrasto da ficha não percorre os textos do mundo a cada passo (P7)', () => {
  it('seis passos de arrasto: só o rótulo de quadrados, que nasce no primeiro, pede o ajuste; o arrasto seguinte, nenhum', async () => {
    await monta()
    ponteiro('pointerdown', { x: 160, y: 160 })
    percorreTextos.mockClear()
    for (let passo = 1; passo <= 6; passo += 1) ponteiro('pointermove', { x: 160 + passo * 64, y: 160 })
    ponteiro('pointerup', { x: 160 + 6 * 64, y: 160 })
    expect(percorreTextos).toHaveBeenCalledTimes(1)

    ponteiro('pointerdown', { x: 160, y: 480 })
    percorreTextos.mockClear()
    for (let passo = 1; passo <= 6; passo += 1) ponteiro('pointermove', { x: 160 + passo * 64, y: 480 })
    ponteiro('pointerup', { x: 160 + 6 * 64, y: 480 })
    expect(percorreTextos).not.toHaveBeenCalled()
  })

  it('renomear a ficha ajusta a resolução do texto: o teto depende do tamanho do nome', async () => {
    await monta()
    act(() => useMapStore.getState().renameToken('lanterna', 'Lanterna Furta-cor'))
    expect(percorreTextos).toHaveBeenCalledTimes(1)
  })

  it('exportar imagem ajusta a resolução do texto à escala do PNG e, no fim, devolve a do zoom do editor', async () => {
    await monta()
    const exportar = exportador.mock.calls.at(-1)?.[0]
    if (!exportar) throw new Error('o canvas não entregou o exportador')
    const escalaDoEditor = useMapStore.getState().camera.scale
    const { width, height, grid } = useMapStore.getState().map
    const escalaDoPng = imageExportScale(width * grid, height * grid)
    expect(escalaDoPng).not.toBe(escalaDoEditor)

    await act(async () => {
      await exportar({ grid: true, masterOnly: true })
    })
    const escalas = percorreTextos.mock.calls.map(([, escala]) => escala)
    expect(escalas).toContain(escalaDoPng)
    expect(escalas.at(-1)).toBe(escalaDoEditor)
  })
})
