import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent, Graphics, Text } from 'pixi.js'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { ALT_TOQUE_JANELA_MS } from '../lib/toqueDeAlt'
import { useMapStore } from '../stores/mapStore'
import { useLaserStore } from '../stores/laserStore'
import type { Camera, Point } from './world'
import type { Drawing, FloorPiece, MapData, Prop, Region, Stair, Token, Wall } from '../types/map'
import type { DrawingTool } from '../types/tools'
import { SMART_GUIDE_COLOR, SMART_GUIDE_LABEL_COLOR } from './constants'
import { PixiCanvas } from './PixiCanvas'
import { snapToHexVertex } from './tokenInteraction'

/**
 * GUIAS INTELIGENTES NO ARRASTO DE SALA (pedido 3, fatia 1), com o PixiCanvas
 * montado pelo caminho de verdade — mesmo arranjo sem GPU de
 * `PixiCanvas.desempenho.test.tsx`. Os módulos têm teste próprio
 * (`lib/smartGuides.test.ts`, `lib/guideBoxes.test.ts`,
 * `drawSmartGuides.test.ts`); aqui a prova é a fiação: a sala encaixa pela
 * caixa, a guia magenta aparece e some, o Ctrl solta, a tolerância é de tela,
 * a grade manda sem Alt e o Alt devolve a guia.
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
    readonly renderer = Object.assign(new pixi.EventEmitter(), { resolution: 1 })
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

const GRADE = 64

function sala(id: string, minX: number, minY: number, maxX: number, maxY: number): Region {
  return {
    id,
    points: [
      { x: minX, y: minY },
      { x: maxX, y: minY },
      { x: maxX, y: maxY },
      { x: minX, y: maxY },
    ],
    tag: '',
    fillColor: '#a8776a',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: id },
  }
}

/** As 4 paredes vinculadas de uma sala retangular, como a ferramenta Sala cria. */
function paredesDa(regiao: Region): Wall[] {
  return regiao.points.map((p, i) => {
    const q = regiao.points[(i + 1) % regiao.points.length]
    return { id: `${regiao.id}-p${i}`, x1: p.x, y1: p.y, x2: q.x, y2: q.y, blocksLight: true, blocksMove: true, door: null, regionId: regiao.id, regionEdgeIndex: i }
  })
}

function mapa(regioes: Region[], walls: Wall[] = []): MapData {
  return { ...createEmptyMap('m_guias', 'Guias', 40, 20, GRADE), regions: regioes, walls }
}

/** Centro em x = 800. */
const ALVO = sala('alvo', 640, 100, 960, 300)
/** Centro em x = 200; pega-se longe do nome (que mora no meio). */
const MOVEL = sala('movel', 100, 500, 300, 700)
const PEGA_NO_MOVEL = { x: 120, y: 520 }

let raiz: HTMLDivElement
let root: Root
const exportador = vi.fn()

function prepara(map: MapData, gradeLigada = false): void {
  useMapStore.setState({
    map,
    selection: [],
    past: [],
    future: [],
    activeTool: 'select',
    snapTargets: { token: false, wall: gradeLigada, prop: false },
    camera: { x: 0, y: 0, scale: 1 },
  })
}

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
  prepara(mapa([ALVO, MOVEL]))
  raiz = document.createElement('div')
  document.body.appendChild(raiz)
  root = createRoot(raiz)
})

afterEach(() => {
  act(() => root.unmount())
  raiz.remove()
  vi.unstubAllGlobals()
})

/** Monta e põe a câmera do teste: ao abrir, o canvas enquadra o conteúdo (`fitToContent`) e o zoom mudaria a tolerância. */
async function monta(camera: Camera = { x: 0, y: 0, scale: 1 }): Promise<void> {
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
  act(() => {
    root.render(<PixiCanvas onImageExporterChange={exportador} cameraRequest={{ camera }} />)
  })
  expect(useMapStore.getState().camera).toEqual(camera)
}

function stage(): Container {
  const atual = tela.apps.at(-1)
  if (atual === undefined) throw new Error('o PixiCanvas não criou o Application')
  return atual.stage
}

function descendentes(no: Container): Container[] {
  return no.children.flatMap((filho) => [filho, ...descendentes(filho)])
}

interface Teclas {
  ctrl?: boolean
  alt?: boolean
  shift?: boolean
}

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', mundo: { x: number; y: number }, teclas: Teclas = {}): void {
  const camera = useMapStore.getState().camera
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = 0
  e.buttons = tipo === 'pointerup' ? 0 : 1
  e.ctrlKey = teclas.ctrl ?? false
  e.altKey = teclas.alt ?? false
  e.shiftKey = teclas.shift ?? false
  e.global.set(camera.x + mundo.x * camera.scale, camera.y + mundo.y * camera.scale)
  act(() => {
    stage().emit(tipo, e)
  })
}

/** O Graphics que tem traço magenta agora, ou `null` sem guia na tela. */
function guiaMagenta(): Graphics | null {
  for (const no of descendentes(stage())) {
    if (!(no instanceof Graphics)) continue
    if (no.context.instructions.some((i) => i.action === 'stroke' && i.data.style.color === SMART_GUIDE_COLOR)) return no
  }
  return null
}

function visivel(no: Container): boolean {
  let atual: Container | null = no
  while (atual !== null) {
    if (!atual.visible) return false
    atual = atual.parent
  }
  return true
}

/** Os números dos vãos na tela agora: o texto de cada pílula magenta visível. */
function numerosNaTela(): string[] {
  const numeros: string[] = []
  for (const no of descendentes(stage())) {
    if (!(no instanceof Graphics) || !no.context.instructions.some((i) => i.action === 'fill' && i.data.style.color === SMART_GUIDE_LABEL_COLOR)) continue
    const rotulo = no.parent
    if (rotulo === null || !visivel(rotulo)) continue
    const texto = rotulo.children.find((c): c is Text => c instanceof Text)
    if (texto !== undefined) numeros.push(texto.text)
  }
  return numeros
}

function caixaDa(id: string): { minX: number; maxX: number; minY: number; maxY: number } {
  const regiao = useMapStore.getState().map.regions.find((r) => r.id === id)
  if (!regiao) throw new Error(`sem a região ${id}`)
  const xs = regiao.points.map((p) => p.x)
  const ys = regiao.points.map((p) => p.y)
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) }
}

/** Arrasta pelo DELTA dado a partir de `PEGA_NO_MOVEL`. */
function arrasta(dx: number, dy: number, teclas: Teclas = {}): void {
  ponteiro('pointerdown', PEGA_NO_MOVEL, teclas)
  ponteiro('pointermove', { x: PEGA_NO_MOVEL.x + dx, y: PEGA_NO_MOVEL.y + dy }, teclas)
}

describe('PixiCanvas — guias inteligentes no arrasto de sala (pedido 3, fatia 1)', () => {
  it('o centro da sala a 3 px do centro da vizinha encaixa nele, e a guia magenta aparece', async () => {
    await monta()
    arrasta(603, 0)
    expect(caixaDa('movel')).toEqual({ minX: 700, maxX: 900, minY: 500, maxY: 700 })
    const guia = guiaMagenta()
    expect(guia).not.toBeNull()
    // Segmento vertical em x = 800, do centro de uma sala ao da outra.
    const caixa = guia?.getLocalBounds()
    expect(caixa?.minY).toBeLessThan(205)
    expect(caixa?.maxY).toBeGreaterThan(595)
    expect(Math.abs(((caixa?.minX ?? 0) + (caixa?.maxX ?? 0)) / 2 - 800)).toBeLessThan(1)
  })

  it('soltar grava a posição encaixada num Ctrl+Z só, e a guia some', async () => {
    await monta()
    arrasta(603, 0)
    ponteiro('pointerup', { x: PEGA_NO_MOVEL.x + 603, y: PEGA_NO_MOVEL.y })
    expect(caixaDa('movel').minX).toBe(700)
    expect(guiaMagenta()).toBeNull()
    act(() => useMapStore.getState().undo())
    expect(caixaDa('movel').minX).toBe(100)
  })

  it('Ctrl no meio do arrasto: a sala anda livre, sem encaixe nem guia', async () => {
    await monta()
    ponteiro('pointerdown', PEGA_NO_MOVEL)
    ponteiro('pointermove', { x: PEGA_NO_MOVEL.x + 603, y: PEGA_NO_MOVEL.y }, { ctrl: true })
    expect(caixaDa('movel').minX).toBe(703)
    expect(guiaMagenta()).toBeNull()
  })

  it('passando da tolerância a sala solta e acompanha o cursor (sem ficar para trás)', async () => {
    await monta()
    ponteiro('pointerdown', PEGA_NO_MOVEL)
    for (let passo = 0; passo <= 12; passo += 1) {
      ponteiro('pointermove', { x: PEGA_NO_MOVEL.x + 600 + passo, y: PEGA_NO_MOVEL.y })
      expect(caixaDa('movel').minX).toBe(passo <= 6 ? 700 : 700 + passo)
    }
  })

  it('a tolerância é de TELA: no zoom 0,5 (6 px de tela = 12 de mundo) 10 px de mundo encaixam', async () => {
    await monta({ x: 0, y: 0, scale: 0.5 })
    arrasta(610, 0)
    expect(caixaDa('movel').minX).toBe(700)
    expect(guiaMagenta()).not.toBeNull()
  })

  it('a tolerância é de TELA: no zoom 2 (6 px de tela = 3 de mundo) 5 px de mundo não encaixam, 2 px sim', async () => {
    await monta({ x: 0, y: 0, scale: 2 })
    arrasta(605, 0)
    expect(caixaDa('movel').minX).toBe(705)
    expect(guiaMagenta()).toBeNull()
    ponteiro('pointermove', { x: PEGA_NO_MOVEL.x + 602, y: PEGA_NO_MOVEL.y })
    expect(caixaDa('movel').minX).toBe(700)
  })

  describe('grade × guia', () => {
    // Vizinha fora da grade (centro em 803) e sala móvel na grade (centro em 224).
    const ALVO_FORA_DA_GRADE = sala('alvo', 643, 100, 963, 300)
    const MOVEL_NA_GRADE = sala('movel', 128, 512, 320, 704)
    const PEGA = { x: 150, y: 530 }

    it('grade ligada e sem Alt: a grade manda, a sala anda em células e não encaixa na guia', async () => {
      prepara(mapa([ALVO_FORA_DA_GRADE, MOVEL_NA_GRADE]), true)
      await monta()
      ponteiro('pointerdown', PEGA)
      ponteiro('pointermove', { x: 730, y: 530 })
      expect(caixaDa('movel').minX).toBe(704)
      expect(guiaMagenta()).toBeNull()
    })

    it('grade ligada e Alt segurado: o Alt solta a grade e a guia encaixa', async () => {
      prepara(mapa([ALVO_FORA_DA_GRADE, MOVEL_NA_GRADE]), true)
      await monta()
      ponteiro('pointerdown', PEGA)
      ponteiro('pointermove', { x: 733, y: 530 }, { alt: true })
      expect(caixaDa('movel').minX).toBe(707)
      expect(guiaMagenta()).not.toBeNull()
    })

    it('grade hex ligada: o delta é de vértice a vértice da grade (a grade vale nos dois ponteiros, nunca no delta)', async () => {
      prepara({ ...mapa([ALVO, MOVEL]), gridShape: 'hex' }, true)
      await monta()
      const destino = { x: PEGA_NO_MOVEL.x + 603, y: PEGA_NO_MOVEL.y + 37 }
      ponteiro('pointerdown', PEGA_NO_MOVEL)
      ponteiro('pointermove', destino)
      const de = snapToHexVertex(PEGA_NO_MOVEL.x, PEGA_NO_MOVEL.y, GRADE)
      const ate = snapToHexVertex(destino.x, destino.y, GRADE)
      expect(caixaDa('movel').minX).toBeCloseTo(100 + ate.x - de.x)
      expect(caixaDa('movel').minY).toBeCloseTo(500 + ate.y - de.y)
    })

    it('grade desligada e Alt+arrastar (duplica): a cópia anda na grade do Alt e a guia encaixa por cima; a original fica', async () => {
      prepara(mapa([ALVO_FORA_DA_GRADE, MOVEL_NA_GRADE]))
      await monta()
      ponteiro('pointerdown', PEGA, { alt: true })
      ponteiro('pointermove', { x: 730, y: 530 }, { alt: true })
      const regioes = useMapStore.getState().map.regions
      expect(regioes).toHaveLength(3)
      const copia = regioes.find((r) => r.id !== 'alvo' && r.id !== 'movel')
      if (!copia) throw new Error('o Alt+arrastar não criou a cópia')
      expect(caixaDa(copia.id)).toEqual({ minX: 707, maxX: 899, minY: 512, maxY: 704 })
      expect(caixaDa('movel').minX).toBe(128)
      // A original não anda e não está selecionada: é vizinha da cópia, e a
      // guia horizontal vai da original (centro x = 224) até a cópia.
      expect(guiaMagenta()?.getLocalBounds().minX).toBeLessThan(230)
    })
  })

  it('arrastar a sala por uma parede dela também encaixa pela caixa da sala', async () => {
    prepara(mapa([ALVO, MOVEL], [...paredesDa(ALVO), ...paredesDa(MOVEL)]))
    await monta()
    // Na parede esquerda da sala móvel (x = 100), longe dos cantos.
    ponteiro('pointerdown', { x: 100, y: 600 })
    ponteiro('pointermove', { x: 703, y: 600 })
    expect(caixaDa('movel')).toEqual({ minX: 700, maxX: 900, minY: 500, maxY: 700 })
    expect(guiaMagenta()).not.toBeNull()
    const parede = useMapStore.getState().map.walls.find((w) => w.id === 'movel-p3')
    expect(parede).toMatchObject({ x1: 700, x2: 700 })
  })

  describe('a sala encaixa na peça como ela aparece', () => {
    // As duas peças aparecem de x = 750 a 850. Arrastar 652 leva a borda
    // esquerda da sala a 752: 2 px da borda que se vê, e 52 px de qualquer
    // âncora da caixa antiga (700/800/900 da mesa sem giro, 800 da linha do
    // meio da escada).
    const MESA_EM_PE: Prop = { id: 'mesa', src: '', x: 800, y: 200, width: 200, height: 100, linkedMapPath: null, mobilia: 'mesa', rotation: 90 }
    const ESCADA_EM_PE: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 800, y1: 100, x2: 800, y2: 300 }], stepWidth: 100 }

    it('móvel girado 90 graus: a sala encaixa na borda do desenho girado, não na do retângulo sem giro', async () => {
      prepara({ ...mapa([MOVEL]), props: [MESA_EM_PE] })
      await monta()
      arrasta(652, 0)
      expect(caixaDa('movel').minX).toBe(750)
      expect(guiaMagenta()).not.toBeNull()
    })

    it('escada: a sala encaixa na borda do lance, com a largura do degrau, não na linha do meio', async () => {
      prepara({ ...mapa([MOVEL]), stairs: [ESCADA_EM_PE] })
      await monta()
      arrasta(652, 0)
      expect(caixaDa('movel').minX).toBe(750)
      expect(guiaMagenta()).not.toBeNull()
    })
  })
})

/**
 * FATIA 2: todo arrasto de corpo (parede solta, linha, escada, objeto, chão,
 * seleção de vários) encaixa pela caixa do que anda, e todo arrasto de ponto
 * (ponta de parede e de linha, vértice de sala, centro da ficha) encaixa na
 * borda e no centro das caixas vizinhas — sempre com a guia magenta fina e a
 * tolerância em px de tela. Peça em y = 500..700, longe das alturas de ALVO
 * (100, 200, 300): só o eixo x encaixa.
 */
describe('PixiCanvas — guias em todo arrasto de corpo e de ponto (pedido 3, fatia 2)', () => {
  function paredeSolta(id: string, x1: number, y1: number, x2: number, y2: number): Wall {
    return { id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null }
  }
  function linha(id: string, x1: number, y1: number, x2: number, y2: number): Drawing {
    return { id, kind: 'line', x1, y1, x2, y2, color: '#ffffff', width: 2 }
  }
  function ficha(id: string, x: number, y: number): Token {
    return { id, characterId: null, name: id, x, y, size: 1, image: null }
  }
  const mapaCom = (extra: Partial<MapData>): MapData => ({ ...mapa([ALVO]), ...extra })
  const atual = (): MapData => useMapStore.getState().map
  function seleciona(kind: 'wall' | 'drawing' | 'region', ...ids: string[]): void {
    act(() => useMapStore.setState({ selection: ids.map((id) => ({ kind, id })) }))
  }
  function solta(mundo: { x: number; y: number }): void {
    ponteiro('pointerup', mundo)
  }

  describe('corpo', () => {
    it('parede solta: a caixa dela encaixa no centro da sala, a própria parede não prende o arrasto e soltar grava num Ctrl+Z', async () => {
      prepara(mapaCom({ walls: [paredeSolta('solta', 100, 500, 300, 500)] }))
      await monta()
      ponteiro('pointerdown', { x: 150, y: 500 })
      // 3 px: a parede acompanha (a caixa de partida dela não é candidata).
      ponteiro('pointermove', { x: 153, y: 500 })
      expect(atual().walls[0]).toMatchObject({ x1: 103, x2: 303 })
      // Centro em 803, a 3 px do centro da sala (800).
      ponteiro('pointermove', { x: 753, y: 500 })
      expect(atual().walls[0]).toMatchObject({ x1: 700, y1: 500, x2: 900, y2: 500 })
      expect(guiaMagenta()).not.toBeNull()
      solta({ x: 753, y: 500 })
      expect(guiaMagenta()).toBeNull()
      expect(atual().walls[0]).toMatchObject({ x1: 700, x2: 900 })
      act(() => useMapStore.getState().undo())
      expect(atual().walls[0]).toMatchObject({ x1: 100, x2: 300 })
    })

    it('linha (o corredor da imagem): encaixa pela caixa, e com Ctrl anda livre e sem guia', async () => {
      prepara(mapaCom({ drawings: [linha('corredor', 100, 500, 300, 500)] }))
      await monta()
      ponteiro('pointerdown', { x: 150, y: 500 })
      ponteiro('pointermove', { x: 753, y: 500 })
      expect(atual().drawings[0]).toMatchObject({ x1: 700, x2: 900 })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointermove', { x: 753, y: 500 }, { ctrl: true })
      expect(atual().drawings[0]).toMatchObject({ x1: 703, x2: 903 })
      expect(guiaMagenta()).toBeNull()
    })

    it('escada: encaixa pela placa desenhada', async () => {
      const escada: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 100, y1: 500, x2: 300, y2: 500 }], stepWidth: 64 }
      prepara(mapaCom({ stairs: [escada] }))
      await monta()
      ponteiro('pointerdown', { x: 150, y: 500 })
      ponteiro('pointermove', { x: 753, y: 500 })
      expect(atual().stairs[0].segments[0]).toMatchObject({ x1: 700, x2: 900 })
      expect(guiaMagenta()).not.toBeNull()
    })

    it('objeto girado: encaixa pela borda do desenho e não pula o centro para o cursor', async () => {
      // Mesa 200 x 100 em pé: o desenho vai de x = 150 a 250 (o retângulo sem giro iria de 100 a 300).
      const mesa: Prop = { id: 'mesa', src: '', x: 200, y: 600, width: 200, height: 100, linkedMapPath: null, mobilia: 'mesa', rotation: 90 }
      prepara(mapaCom({ props: [mesa] }))
      await monta()
      ponteiro('pointerdown', { x: 230, y: 640 })
      // Borda esquerda do desenho em 643, a 3 px da borda esquerda da sala (640).
      ponteiro('pointermove', { x: 723, y: 640 })
      expect(atual().props[0]).toMatchObject({ x: 690, y: 600 })
      expect(guiaMagenta()).not.toBeNull()
    })

    it('peça de chão: encaixa pela caixa dela', async () => {
      const chao: FloorPiece = { id: 'chao', shape: { kind: 'rect', cx: 200, cy: 600, w: 200, h: 100 }, op: 'add', modifiers: {} }
      prepara(mapaCom({ floor: [chao] }))
      await monta()
      ponteiro('pointerdown', { x: 150, y: 600 })
      ponteiro('pointermove', { x: 753, y: 600 })
      expect(atual().floor[0].shape).toMatchObject({ cx: 800, cy: 600 })
      expect(guiaMagenta()).not.toBeNull()
    })

    it('chão de blocos: arrastado devagar anda uma célula quando o gesto passa de meia célula, e não mostra guia', async () => {
      // Duas células de 64 (colunas 2 e 3, linha 8): de x = 128 a 256.
      const blocos: FloorPiece = { id: 'blocos', shape: { kind: 'blocos', cell: GRADE, cells: [{ col: 2, row: 8 }, { col: 3, row: 8 }] }, op: 'add', modifiers: {} }
      prepara(mapaCom({ floor: [blocos] }))
      await monta()
      const colunas = () => {
        const shape = atual().floor[0].shape
        return shape.kind === 'blocos' ? shape.cells.map((c) => c.col) : []
      }
      ponteiro('pointerdown', { x: 150, y: 540 })
      // De 10 em 10 px: o passo somado arredondava cada um para zero célula, e a peça nunca saía do lugar.
      for (const x of [160, 170, 180]) ponteiro('pointermove', { x, y: 540 })
      expect(colunas()).toEqual([2, 3])
      ponteiro('pointermove', { x: 190, y: 540 })
      expect(colunas()).toEqual([3, 4])
      ponteiro('pointermove', { x: 200, y: 540 })
      expect(colunas()).toEqual([3, 4])
      expect(guiaMagenta()).toBeNull()
    })

    it('Alt+arrastar uma parede solta com a grade desligada: a cópia anda na grade do Alt, a guia encaixa por cima e a original fica', async () => {
      // Centro em 226: depois de 9 células (576), o centro da cópia fica a 2 px do centro da sala.
      prepara(mapaCom({ walls: [paredeSolta('solta', 126, 500, 326, 500)] }))
      await monta()
      ponteiro('pointerdown', { x: 150, y: 500 }, { alt: true })
      ponteiro('pointermove', { x: 705, y: 500 }, { alt: true })
      const paredes = atual().walls
      expect(paredes).toHaveLength(2)
      const copia = paredes.find((w) => w.id !== 'solta')
      expect(copia).toMatchObject({ x1: 700, y1: 500, x2: 900, y2: 500 })
      expect(paredes.find((w) => w.id === 'solta')).toMatchObject({ x1: 126, x2: 326 })
      expect(guiaMagenta()).not.toBeNull()
    })

    it('dois itens selecionados (as duas linhas de um corredor): a caixa da união encaixa, e as próprias linhas não prendem o arrasto', async () => {
      prepara(mapaCom({ drawings: [linha('a', 100, 500, 100, 700), linha('b', 140, 500, 140, 700)] }))
      await monta()
      seleciona('drawing', 'a', 'b')
      ponteiro('pointerdown', { x: 120, y: 600 })
      ponteiro('pointermove', { x: 123, y: 600 })
      expect(atual().drawings.map((d) => (d.kind === 'line' ? d.x1 : null))).toEqual([103, 143])
      // Centro da união em 803: encaixa no centro da sala.
      ponteiro('pointermove', { x: 803, y: 600 })
      expect(atual().drawings.map((d) => (d.kind === 'line' ? d.x1 : null))).toEqual([780, 820])
      expect(guiaMagenta()).not.toBeNull()
      solta({ x: 803, y: 600 })
      act(() => useMapStore.getState().undo())
      expect(atual().drawings.map((d) => (d.kind === 'line' ? d.x1 : null))).toEqual([100, 140])
    })

    it('seleção com objeto girado: encaixa pela borda que se vê, e a borda do retângulo sem giro (1,5 célula fora) não prende', async () => {
      // Mesa de 4 x 1 células em pé: o desenho vai de x = 168 a 232; sem o giro, iria de 72 a 328.
      const mesa: Prop = { id: 'mesa', src: '', x: 200, y: 600, width: 256, height: 64, linkedMapPath: null, mobilia: 'mesa', rotation: 90 }
      prepara(mapaCom({ props: [mesa], drawings: [linha('linha', 220, 500, 220, 700)] }))
      await monta()
      act(() => useMapStore.setState({ selection: [{ kind: 'prop', id: 'mesa' }, { kind: 'drawing', id: 'linha' }] }))
      ponteiro('pointerdown', { x: 200, y: 600 })
      // Borda direita do desenho em 643, a 3 px da borda esquerda da sala (640).
      ponteiro('pointermove', { x: 611, y: 600 })
      expect(atual().props[0]).toMatchObject({ x: 608, y: 600 })
      const caixa = guiaMagenta()?.getLocalBounds()
      expect(Math.abs(((caixa?.minX ?? 0) + (caixa?.maxX ?? 0)) / 2 - 640)).toBeLessThan(1)
      // A borda esquerda do retângulo SEM giro iria a 963, a 3 px da borda direita
      // da sala (960). Ali não se vê nada: nada encaixa e não há guia.
      ponteiro('pointermove', { x: 1091, y: 600 })
      expect(atual().props[0]).toMatchObject({ x: 1091, y: 600 })
      expect(guiaMagenta()).toBeNull()
    })

    it('seleção com sala travada e objeto solto: só o objeto anda, e a caixa que encaixa é só a dele', async () => {
      const travada: Region = { ...sala('travada', 100, 400, 300, 500), locked: true }
      // Caixa de 128 a 256 em x.
      const caixote: Prop = { id: 'caixote', src: '', x: 192, y: 640, width: 128, height: 128, linkedMapPath: null, mobilia: 'caixa' }
      prepara({ ...mapa([ALVO, travada]), props: [caixote] })
      await monta()
      act(() => useMapStore.setState({ selection: [{ kind: 'region', id: 'travada' }, { kind: 'prop', id: 'caixote' }] }))
      ponteiro('pointerdown', { x: 192, y: 640 })
      // Borda esquerda do caixote em 643, a 3 px da borda esquerda da sala (640).
      ponteiro('pointermove', { x: 707, y: 640 })
      expect(atual().props[0]).toMatchObject({ x: 704, y: 640 })
      expect(guiaMagenta()).not.toBeNull()
      // Somada à sala travada, a caixa iria até 300 + 663 = 963, a 3 px de 960;
      // mas a sala não anda, e o caixote (de 791 a 919) não encaixa em nada.
      ponteiro('pointermove', { x: 855, y: 640 })
      expect(atual().props[0]).toMatchObject({ x: 855, y: 640 })
      expect(guiaMagenta()).toBeNull()
      expect(caixaDa('travada')).toEqual({ minX: 100, maxX: 300, minY: 400, maxY: 500 })
    })

    it('seleção só de fichas (que não são guia de ninguém): anda pelo gesto, sem encaixe e sem guia', async () => {
      prepara(mapaCom({ tokens: [ficha('a', 200, 600), ficha('b', 300, 600)] }))
      await monta()
      act(() => useMapStore.setState({ selection: [{ kind: 'token', id: 'a' }, { kind: 'token', id: 'b' }] }))
      ponteiro('pointerdown', { x: 250, y: 600 })
      // O meio da fileira (250) vai a 803, a 3 px do centro da sala: ficha não encaixa em sala.
      ponteiro('pointermove', { x: 803, y: 600 })
      expect(atual().tokens.map((t) => t.x)).toEqual([753, 853])
      expect(guiaMagenta()).toBeNull()
    })

    describe('grade do objeto × guia', () => {
      // Caixa 128 x 128 com o centro num vértice da grade (192, 576): caixa de 128 a 256.
      // Móvel (desenhado em silhueta): objeto com imagem pediria o Tauri para carregá-la.
      const caixote: Prop = { id: 'caixote', src: '', x: 192, y: 576, width: 128, height: 128, linkedMapPath: null, mobilia: 'caixa' }
      // A borda esquerda da sala fica a 1 px de um vértice da grade (768).
      const ALVO_A_1_PX = sala('alvo', 769, 100, 1089, 300)

      it('grade de objeto ligada e sem Alt: anda em células e não encaixa na guia de 1 px', async () => {
        prepara({ ...mapa([ALVO_A_1_PX]), props: [caixote] })
        act(() => useMapStore.setState({ snapTargets: { token: false, wall: false, prop: true } }))
        await monta()
        ponteiro('pointerdown', { x: 150, y: 530 })
        ponteiro('pointermove', { x: 794, y: 530 })
        expect(atual().props[0]).toMatchObject({ x: 832, y: 576 })
        expect(guiaMagenta()).toBeNull()
      })

      it('grade de objeto ligada e Alt no gesto: o Alt solta a grade e a guia encaixa', async () => {
        prepara({ ...mapa([ALVO_A_1_PX]), props: [caixote] })
        act(() => useMapStore.setState({ snapTargets: { token: false, wall: false, prop: true } }))
        await monta()
        ponteiro('pointerdown', { x: 150, y: 530 })
        ponteiro('pointermove', { x: 794, y: 530 }, { alt: true })
        expect(atual().props[0]).toMatchObject({ x: 833, y: 576 })
        expect(guiaMagenta()).not.toBeNull()
      })

      // Grade de 50 e o cenário do achado: objeto 40 x 40 com o centro FORA da
      // grade, em (37, 52), pego em (40, 55).
      const torto: Prop = { id: 'torto', src: '', x: 37, y: 52, width: 40, height: 40, linkedMapPath: null, mobilia: 'caixa' }

      it('objeto fora da grade, grade de objeto ligada: o centro cai no vértice (a grade vale para o centro, não para o ponteiro)', async () => {
        prepara({ ...mapa([ALVO_A_1_PX]), grid: 50, props: [torto] })
        act(() => useMapStore.setState({ snapTargets: { token: false, wall: false, prop: true } }))
        await monta()
        ponteiro('pointerdown', { x: 40, y: 55 })
        // Com o delta entre os dois ponteiros na grade, o centro ia para (87, 52) e ficava fora dela para sempre.
        ponteiro('pointermove', { x: 90, y: 55 })
        expect(atual().props[0]).toMatchObject({ x: 100, y: 50 })
        ponteiro('pointerup', { x: 90, y: 55 })
        expect(atual().props[0]).toMatchObject({ x: 100, y: 50 })
        act(() => useMapStore.getState().undo())
        expect(atual().props[0]).toMatchObject({ x: 37, y: 52 })
      })

      it('grade de objeto desligada e Alt+arrastar (duplica): o centro da cópia cai na grade do Alt, a guia encaixa por cima e a original fica', async () => {
        prepara({ ...mapa([ALVO_A_1_PX]), grid: 50, props: [torto] })
        await monta()
        ponteiro('pointerdown', { x: 40, y: 55 }, { alt: true })
        ponteiro('pointermove', { x: 240, y: 55 }, { alt: true })
        const objetos = atual().props
        expect(objetos).toHaveLength(2)
        // O centro iria a (237, 52); a grade o põe em (250, 50), e a guia o leva 2 px
        // para baixo, até alinhar com a original, que ficou em y = 52.
        expect(objetos.find((p) => p.id !== 'torto')).toMatchObject({ x: 250, y: 52 })
        expect(objetos.find((p) => p.id === 'torto')).toMatchObject({ x: 37, y: 52 })
        expect(guiaMagenta()).not.toBeNull()
      })
    })
  })

  describe('ponto', () => {
    // Desde o alinhamento de paredes (ada7b898e, 17/11/2026) a ponta de parede e o vértice de sala encaixam em
    // 0/45/90° quando ficam a até 5°, e esse encaixe tem a palavra final sobre a guia. Por isso a parede e o
    // triângulo começam em y = 650: até o alvo (800, 450) o traço fica a ~16°, longe de 0°, e a guia é quem manda.
    it('ponta de parede solta: encaixa no centro da sala (âncora da caixa), com a guia', async () => {
      prepara(mapaCom({ walls: [paredeSolta('solta', 100, 650, 300, 650)] }))
      await monta()
      seleciona('wall', 'solta')
      ponteiro('pointerdown', { x: 300, y: 650 })
      ponteiro('pointermove', { x: 803, y: 450 })
      expect(atual().walls[0]).toMatchObject({ x1: 100, y1: 650, x2: 800, y2: 450 })
      expect(guiaMagenta()).not.toBeNull()
    })

    it('ponta de linha: encaixa no centro da sala, e com Ctrl fica onde o cursor está', async () => {
      prepara(mapaCom({ drawings: [linha('corredor', 100, 500, 300, 500)] }))
      await monta()
      seleciona('drawing', 'corredor')
      ponteiro('pointerdown', { x: 300, y: 500 })
      ponteiro('pointermove', { x: 803, y: 450 })
      expect(atual().drawings[0]).toMatchObject({ x2: 800, y2: 450 })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointermove', { x: 803, y: 450 }, { ctrl: true })
      expect(atual().drawings[0]).toMatchObject({ x2: 803, y2: 450 })
      expect(guiaMagenta()).toBeNull()
    })

    it('vértice de região: encaixa no centro da outra sala', async () => {
      const triangulo: Region = { id: 'tri', points: [{ x: 100, y: 650 }, { x: 200, y: 650 }, { x: 150, y: 750 }], tag: '', fillColor: '#3a7ad0', fillPattern: 'solid', data: {} }
      prepara(mapa([ALVO, triangulo]))
      await monta()
      seleciona('region', 'tri')
      ponteiro('pointerdown', { x: 200, y: 650 })
      ponteiro('pointermove', { x: 803, y: 450 })
      expect(atual().regions.find((r) => r.id === 'tri')?.points[1]).toEqual({ x: 800, y: 450 })
      expect(guiaMagenta()).not.toBeNull()
    })

    it('ficha: o centro alinha com o de outra ficha, na tolerância de TELA, e a guia é a magenta', async () => {
      prepara(mapaCom({ tokens: [ficha('parada', 800, 200), ficha('andando', 200, 600)] }))
      // Zoom 0,5: 6 px de tela são 12 de mundo, e 10 de mundo encaixam.
      await monta({ x: 0, y: 0, scale: 0.5 })
      ponteiro('pointerdown', { x: 200, y: 600 })
      ponteiro('pointermove', { x: 810, y: 600 })
      expect(atual().tokens.find((t) => t.id === 'andando')).toMatchObject({ x: 800, y: 600 })
      expect(guiaMagenta()).not.toBeNull()
    })

    it('ficha no zoom 2: 6 px de tela são 3 de mundo, e 5 de mundo não encaixam', async () => {
      prepara(mapaCom({ tokens: [ficha('parada', 800, 200), ficha('andando', 200, 600)] }))
      await monta({ x: 0, y: 0, scale: 2 })
      ponteiro('pointerdown', { x: 200, y: 600 })
      ponteiro('pointermove', { x: 805, y: 600 })
      expect(atual().tokens.find((t) => t.id === 'andando')).toMatchObject({ x: 805, y: 600 })
      expect(guiaMagenta()).toBeNull()
    })
  })
})

/**
 * FATIA 3: espaçamento igual e o número de cada vão. A peça encaixa onde os
 * vãos da fileira ficam iguais, e a pílula magenta escreve o vão na unidade
 * do mapa (grade de 64 e 1,5 m por célula: 128 px = "3,0 m"). O número só
 * existe com encaixe ativo e some ao soltar.
 */
describe('PixiCanvas — espaçamento igual e o número dos vãos (pedido 3, fatia 3)', () => {
  /** Fileira em y = 500..628: A e B com 128 px de vão; M à direita, 216 px depois de B. */
  const A = sala('a', 100, 500, 228, 628)
  const B = sala('b', 356, 500, 484, 628)
  const M = sala('m', 700, 500, 828, 628)
  /** Perto do canto de M, longe do nome (que mora no meio). */
  const PEGA_EM_M = { x: 710, y: 510 }

  function quantosTextos(): number {
    return descendentes(stage()).filter((no) => no instanceof Text).length
  }

  it('a sala que chega a 3 px do vão da fileira encaixa nele, os dois vãos iguais ganham número, e ao soltar o número some', async () => {
    prepara(mapa([A, B, M]))
    await monta()
    const textosAntes = quantosTextos()
    ponteiro('pointerdown', PEGA_EM_M)
    // -85: a borda esquerda de M vai a 615, a 3 px de 612 (= 484 + 128).
    ponteiro('pointermove', { x: PEGA_EM_M.x - 85, y: PEGA_EM_M.y })
    expect(caixaDa('m').minX).toBe(612)
    expect(numerosNaTela()).toEqual(['3,0 m', '3,0 m'])
    // O pool de números é fixo: o arrasto não cria Text nenhum.
    expect(quantosTextos()).toBe(textosAntes)
    ponteiro('pointerup', { x: PEGA_EM_M.x - 85, y: PEGA_EM_M.y })
    expect(caixaDa('m').minX).toBe(612)
    expect(numerosNaTela()).toEqual([])
    expect(guiaMagenta()).toBeNull()
  })

  it('passando da tolerância a sala solta do espaçamento e acompanha o cursor; sobra só a distância até a vizinha alinhada', async () => {
    prepara(mapa([A, B, M]))
    await monta()
    ponteiro('pointerdown', PEGA_EM_M)
    ponteiro('pointermove', { x: PEGA_EM_M.x - 85, y: PEGA_EM_M.y })
    expect(numerosNaTela()).toEqual(['3,0 m', '3,0 m'])
    // -95: a borda vai a 605, a 7 px do vão igual. M continua na altura de A e
    // B (alinhada em y), e a medida até a alinhada mais perto continua: 121 px
    // até B = 1,89 célula = 2,8 m.
    ponteiro('pointermove', { x: PEGA_EM_M.x - 95, y: PEGA_EM_M.y })
    expect(caixaDa('m').minX).toBe(605)
    expect(numerosNaTela()).toEqual(['2,8 m'])
  })

  it('a sala que encaixa pela borda com a de cima mostra a distância vertical entre as duas', async () => {
    await monta()
    // +543: a borda esquerda de MOVEL vai a 643, a 3 px da borda esquerda de ALVO (640).
    arrasta(543, 0)
    expect(caixaDa('movel').minX).toBe(640)
    // ALVO acaba em y = 300, MOVEL começa em 500: 200 px = 3,125 células = 4,7 m.
    expect(numerosNaTela()).toEqual(['4,7 m'])
  })

  it('com Ctrl a sala anda livre: nem encaixe nem número', async () => {
    prepara(mapa([A, B, M]))
    await monta()
    ponteiro('pointerdown', PEGA_EM_M)
    ponteiro('pointermove', { x: PEGA_EM_M.x - 85, y: PEGA_EM_M.y }, { ctrl: true })
    expect(caixaDa('m').minX).toBe(615)
    expect(numerosNaTela()).toEqual([])
  })

  it('arrasto de PONTO (a ponta de uma parede) tem a guia, mas não mede vão', async () => {
    // Em y = 650, e não 500: a ~4° de 0° o encaixe de ângulo da parede (ada7b898e) ganharia da guia.
    const solta: Wall = { id: 'solta', x1: 100, y1: 650, x2: 300, y2: 650, blocksLight: true, blocksMove: true, door: null }
    prepara(mapa([ALVO], [solta]))
    await monta()
    act(() => useMapStore.setState({ selection: [{ kind: 'wall', id: 'solta' }] }))
    ponteiro('pointerdown', { x: 300, y: 650 })
    ponteiro('pointermove', { x: 803, y: 450 })
    expect(useMapStore.getState().map.walls[0]).toMatchObject({ x2: 800, y2: 450 })
    expect(guiaMagenta()).not.toBeNull()
    expect(numerosNaTela()).toEqual([])
  })

  it('grade ligada e sem Alt: a grade manda, mas o número aparece quando os vãos JÁ são iguais', async () => {
    // Fileira na grade de 64: A' e B' com 128 de vão; M' a 192 de B'.
    const A2 = sala('a', 128, 512, 256, 640)
    const B2 = sala('b', 384, 512, 512, 640)
    const M2 = sala('m', 704, 512, 832, 640)
    prepara(mapa([A2, B2, M2]), true)
    await monta()
    ponteiro('pointerdown', { x: 714, y: 522 })
    // -64: uma célula para a esquerda, e o vão B'→M' fica 128, igual ao de A'→B'.
    ponteiro('pointermove', { x: 650, y: 522 })
    expect(caixaDa('m').minX).toBe(640)
    expect(numerosNaTela()).toEqual(['3,0 m', '3,0 m'])
  })

  it('parede cortada pelas portas: o pedaço arrastado com a mão 2 px fora da reta volta a ela, encaixa no vão igual e os dois vãos ganham número', async () => {
    // Três pedaços de parede solta em y = 500: W1 e W2 com 128 px de vão; M 216 px depois de W2.
    const pedaco = (id: string, x1: number, x2: number): Wall => ({ id, x1, y1: 500, x2, y2: 500, blocksLight: true, blocksMove: true, door: null })
    prepara(mapa([], [pedaco('w1', 100, 228), pedaco('w2', 356, 484), pedaco('m', 700, 828)]))
    await monta()
    ponteiro('pointerdown', { x: 750, y: 500 })
    // -85 em x e +2 em y: a ponta esquerda iria a 615, a 3 px de 612 (= 484 + 128), e fora da reta.
    ponteiro('pointermove', { x: 665, y: 502 })
    expect(useMapStore.getState().map.walls.find((w) => w.id === 'm')).toMatchObject({ x1: 612, y1: 500, x2: 740, y2: 500 })
    expect(numerosNaTela()).toEqual(['3,0 m', '3,0 m'])
  })
})

/**
 * FATIA 4: guias ENQUANTO DESENHA. O ponto de partida encaixa no apertar e o
 * ponto puxado a cada movimento, pela borda e pelo centro das caixas vizinhas,
 * com a guia magenta e a tolerância de 6 px de tela. No traço (parede, linha,
 * escada) e na forma de raio, o ponto de partida também é candidato: a ponta a
 * poucos px da reta do começo deixa o traço deitado ou em pé. Quem solta a
 * guia é o Ctrl, em todo desenho (decisão b de `lib/smartGuides.ts`): na
 * parede e na linha ele trava o ângulo, e com a trava a guia não encaixa.
 * ALVO: 640..960 × 100..300, centro (800, 200). Grade de 64, desligada.
 */
describe('PixiCanvas — guias ao desenhar (pedido 3, fatia 4)', () => {
  const atual = (): MapData => useMapStore.getState().map

  function usa(ferramenta: DrawingTool): void {
    act(() => useMapStore.setState({ activeTool: ferramenta }))
  }

  /** A sala que a ferramenta acabou de criar: a única que não é a ALVO. */
  function salaNova(): Region {
    const nova = atual().regions.find((r) => r.id !== 'alvo')
    if (!nova) throw new Error('a ferramenta não criou a sala')
    return nova
  }

  /** O rótulo de ângulo visível agora (o único texto com "°"), ou `null`. */
  function rotuloDoAngulo(): string | null {
    const texto = descendentes(stage()).find((no): no is Text => no instanceof Text && no.visible && no.text.includes('°'))
    return texto === undefined ? null : texto.text
  }

  beforeEach(() => {
    prepara(mapa([ALVO]))
  })

  describe('Sala (de canto a canto)', () => {
    it('o canto de partida a 3 px da borda da vizinha encaixa nela; a guia aparece no arrasto e some ao soltar', async () => {
      await monta()
      usa('room')
      ponteiro('pointerdown', { x: 643, y: 500 })
      ponteiro('pointermove', { x: 900, y: 700 })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointerup', { x: 900, y: 700 })
      expect(caixaDa(salaNova().id)).toEqual({ minX: 640, maxX: 900, minY: 500, maxY: 700 })
      expect(guiaMagenta()).toBeNull()
    })

    it('o canto puxado a 3 px da borda da vizinha encaixa nela, e o que se viu no arrasto é o que fica', async () => {
      await monta()
      usa('room')
      ponteiro('pointerdown', { x: 300, y: 500 })
      ponteiro('pointermove', { x: 957, y: 700 })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointerup', { x: 957, y: 700 })
      expect(caixaDa(salaNova().id)).toEqual({ minX: 300, maxX: 960, minY: 500, maxY: 700 })
    })

    it('com Ctrl nada encaixa e não há guia', async () => {
      await monta()
      usa('room')
      ponteiro('pointerdown', { x: 300, y: 500 })
      ponteiro('pointermove', { x: 957, y: 700 }, { ctrl: true })
      expect(guiaMagenta()).toBeNull()
      ponteiro('pointerup', { x: 957, y: 700 }, { ctrl: true })
      expect(caixaDa(salaNova().id).maxX).toBe(957)
    })

    it('Shift depois da guia: o quadrado tira o canto do centro da vizinha, e nenhuma guia fica mentindo', async () => {
      await monta()
      usa('room')
      ponteiro('pointerdown', { x: 300, y: 500 })
      // A guia leva o canto a x = 800 (centro da ALVO); o Shift faz o quadrado
      // pelo lado maior (600) e o canto vai a x = 900, onde nada alinha.
      ponteiro('pointermove', { x: 797, y: 1100 }, { shift: true })
      expect(guiaMagenta()).toBeNull()
      ponteiro('pointerup', { x: 797, y: 1100 }, { shift: true })
      expect(caixaDa(salaNova().id)).toEqual({ minX: 300, maxX: 900, minY: 500, maxY: 1100 })
    })

    it('a sala selecionada continua sendo guia: nada anda ao desenhar, e a próxima sala alinha com a que acabou de nascer selecionada', async () => {
      await monta()
      act(() => useMapStore.setState({ selection: [{ kind: 'region', id: 'alvo' }] }))
      usa('room')
      ponteiro('pointerdown', { x: 643, y: 500 })
      ponteiro('pointermove', { x: 900, y: 700 })
      ponteiro('pointerup', { x: 900, y: 700 })
      expect(caixaDa(salaNova().id).minX).toBe(640)
    })

    it('Esc no meio do desenho: o rascunho e a guia somem', async () => {
      await monta()
      usa('room')
      ponteiro('pointerdown', { x: 300, y: 500 })
      ponteiro('pointermove', { x: 957, y: 700 })
      expect(guiaMagenta()).not.toBeNull()
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      })
      expect(guiaMagenta()).toBeNull()
    })
  })

  describe('grade × guia ao desenhar', () => {
    // Vizinha fora da grade: bordas em 643 e 963.
    const ALVO_FORA_DA_GRADE = sala('alvo', 643, 100, 963, 300)

    it('grade ligada e sem Alt: o canto vai para o vértice da grade e a guia não o puxa', async () => {
      prepara(mapa([ALVO_FORA_DA_GRADE]), true)
      await monta()
      usa('room')
      ponteiro('pointerdown', { x: 300, y: 500 })
      ponteiro('pointermove', { x: 966, y: 700 })
      expect(guiaMagenta()).toBeNull()
      ponteiro('pointerup', { x: 966, y: 700 })
      expect(caixaDa(salaNova().id)).toEqual({ minX: 320, maxX: 960, minY: 512, maxY: 704 })
    })

    it('grade ligada e Alt no gesto: o Alt solta a grade e a guia encaixa', async () => {
      prepara(mapa([ALVO_FORA_DA_GRADE]), true)
      await monta()
      usa('room')
      ponteiro('pointerdown', { x: 300, y: 500 }, { alt: true })
      ponteiro('pointermove', { x: 966, y: 700 }, { alt: true })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointerup', { x: 966, y: 700 }, { alt: true })
      expect(caixaDa(salaNova().id)).toEqual({ minX: 300, maxX: 963, minY: 500, maxY: 700 })
    })

    // O raio do Círculo nunca passou pela grade. Com ela ligada, a regra da
    // grade (guia só no alinhamento exato) deixava o raio sem grade E sem guia.
    it('grade ligada e sem Alt: o raio do Círculo, que a grade não toca, encaixa na reta do centro e a guia aparece', async () => {
      prepara(mapa([ALVO]), true)
      await monta()
      usa('circle')
      // O centro vai ao vértice (768, 576); o raio continua fora da grade em x.
      ponteiro('pointerdown', { x: 770, y: 574 })
      ponteiro('pointermove', { x: 1003, y: 579 })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointerup', { x: 1003, y: 579 })
      expect(atual().drawings[0]).toMatchObject({ kind: 'circle', cx: 768, cy: 576, radius: 235 })
      expect(guiaMagenta()).toBeNull()
    })

    it('grade ligada e sem Alt: o raio do Círculo a 3 px da borda da vizinha encaixa nela', async () => {
      prepara(mapa([ALVO]), true)
      await monta()
      usa('circle')
      ponteiro('pointerdown', { x: 770, y: 574 })
      ponteiro('pointermove', { x: 963, y: 650 })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointerup', { x: 963, y: 650 })
      const circulo = atual().drawings[0]
      if (circulo.kind !== 'circle') throw new Error('esperava um círculo')
      expect(circulo.radius).toBeCloseTo(Math.hypot(960 - 768, 650 - 576))
    })
  })

  describe('Linha, Parede e Escada', () => {
    it('linha quase deitada fica deitada: a ponta encaixa na altura do começo, e o rótulo mostra o comprimento e o ângulo', async () => {
      await monta()
      usa('line')
      ponteiro('pointerdown', { x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 })
      expect(guiaMagenta()).not.toBeNull()
      // 320 px = 5 células de 1,5 m. Vírgula nos dois números (conferência guias-4e5).
      expect(rotuloDoAngulo()).toBe('0° · 7,5 m')
      ponteiro('pointerup', { x: 420, y: 504 })
      expect(atual().drawings[0]).toMatchObject({ kind: 'line', x1: 100, y1: 500, x2: 420, y2: 500 })
      expect(guiaMagenta()).toBeNull()
    })

    it('a ponta da linha encaixa no centro da sala vizinha, nos dois eixos', async () => {
      await monta()
      usa('line')
      ponteiro('pointerdown', { x: 100, y: 500 })
      ponteiro('pointermove', { x: 797, y: 203 })
      ponteiro('pointerup', { x: 797, y: 203 })
      expect(atual().drawings[0]).toMatchObject({ kind: 'line', x2: 800, y2: 200 })
    })

    // Alinhamento de paredes (ada7b898e, 17/11/2026): o Ctrl deixou de travar o ângulo de 45 em 45 e virou a tecla
    // "livre" de todo gesto. A linha fica onde o cursor está, torta, e o rótulo mostra o ângulo com uma casa.
    it('linha com Ctrl: fica livre, sem guia nem encaixe de ângulo, e o rótulo mostra o ângulo torto', async () => {
      await monta()
      usa('line')
      ponteiro('pointerdown', { x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 }, { ctrl: true })
      expect(guiaMagenta()).toBeNull()
      expect(rotuloDoAngulo()).toBe('0,7° · 7,5 m')
      ponteiro('pointerup', { x: 420, y: 504 }, { ctrl: true })
      expect(atual().drawings[0]).toMatchObject({ kind: 'line', x1: 100, y1: 500, x2: 420, y2: 504 })
    })

    it('parede: a ponta encaixa na borda da sala, e perto da quina o ímã de vértice ganha da guia', async () => {
      prepara(mapa([ALVO], paredesDa(ALVO)))
      await monta()
      usa('wall')
      ponteiro('pointerdown', { x: 300, y: 800 })
      ponteiro('pointermove', { x: 643, y: 600 })
      expect(guiaMagenta()).not.toBeNull()
      // A 7 px da quina (640, 300): o ímã leva a ponta exata a ela, sem guia.
      ponteiro('pointermove', { x: 645, y: 305 })
      expect(guiaMagenta()).toBeNull()
      ponteiro('pointerup', { x: 645, y: 305 })
      const nova = atual().walls.find((w) => w.regionId === undefined)
      expect(nova).toMatchObject({ x1: 300, y1: 800, x2: 640, y2: 300 })
    })

    it('escada: a ponta quase deitada fica deitada, como a da linha', async () => {
      await monta()
      usa('stair')
      ponteiro('pointerdown', { x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 })
      ponteiro('pointerup', { x: 420, y: 504 })
      expect(atual().stairs[0].segments[0]).toEqual({ x1: 100, y1: 500, x2: 420, y2: 500 })
    })

    it('ímã de vértice em px de TELA: no zoom 0,5 a ponta a 20 px de mundo (10 de tela) da quina gruda nela', async () => {
      prepara(mapa([ALVO], paredesDa(ALVO)))
      await monta({ x: 0, y: 0, scale: 0.5 })
      usa('wall')
      ponteiro('pointerdown', { x: 300, y: 800 })
      ponteiro('pointermove', { x: 660, y: 300 })
      ponteiro('pointerup', { x: 660, y: 300 })
      expect(atual().walls.find((w) => w.regionId === undefined)).toMatchObject({ x2: 640, y2: 300 })
    })

    it('ímã de vértice em px de TELA: no zoom 2 a ponta a 8 px de mundo (16 de tela) da quina não gruda', async () => {
      prepara(mapa([ALVO], paredesDa(ALVO)))
      await monta({ x: 0, y: 0, scale: 2 })
      usa('wall')
      ponteiro('pointerdown', { x: 300, y: 800 })
      ponteiro('pointermove', { x: 648, y: 300 })
      ponteiro('pointerup', { x: 648, y: 300 })
      expect(atual().walls.find((w) => w.regionId === undefined)).toMatchObject({ x2: 648, y2: 300 })
    })

    // Zoom 1,74, medido na tela em 27/12/2026: cada ponta parava 14 px de tela (8 de mundo) antes do canto, longe do ímã.
    it('sala desenhada com 4 paredes que param perto do canto: elas crescem retas e fecham, num passo só do Ctrl+Z; com Ctrl ficam como desenhadas', async () => {
      const tracos = [
        [{ x: 200, y: 128 }, { x: 440, y: 128 }],
        [{ x: 448, y: 136 }, { x: 448, y: 376 }],
        [{ x: 440, y: 384 }, { x: 200, y: 384 }],
        [{ x: 192, y: 376 }, { x: 192, y: 136 }],
      ] as const
      const desenha = (teclas: Teclas = {}, quais: readonly (readonly [Point, Point])[] = tracos): void => {
        usa('wall')
        for (const [de, ate] of quais) {
          ponteiro('pointerdown', de)
          ponteiro('pointermove', ate, teclas)
          ponteiro('pointerup', ate, teclas)
        }
      }
      /** As paredes do mapa, arredondadas a centésimos de px: a câmera de 1,74 deixa resto na última casa decimal. */
      const paredes = (): number[][] => atual().walls.map((w) => [w.x1, w.y1, w.x2, w.y2].map((n) => Math.round(n * 100) / 100))

      prepara(mapa([]))
      await monta({ x: 0, y: 0, scale: 1.74 })
      desenha()
      expect(paredes()).toEqual([
        [192, 128, 448, 128],
        [448, 128, 448, 384],
        [448, 384, 192, 384],
        [192, 384, 192, 128],
      ])
      act(() => useMapStore.getState().undo())
      expect(paredes()).toEqual([
        [200, 128, 448, 128],
        [448, 128, 448, 384],
        [448, 384, 200, 384],
      ])

      act(() => prepara(mapa([])))
      act(() => useMapStore.setState({ camera: { x: 0, y: 0, scale: 1.74 } }))
      desenha({ ctrl: true })
      expect(paredes()).toEqual(tracos.map(([de, ate]) => [de.x, de.y, ate.x, ate.y]))

      // A mão passou do canto e a outra parede parou antes dele: a nova não entorta nem sai do lugar, a outra é que cresce.
      act(() => prepara(mapa([])))
      act(() => useMapStore.setState({ camera: { x: 0, y: 0, scale: 1.74 } }))
      desenha({}, [
        [{ x: 448, y: 146 }, { x: 448, y: 376 }],
        [{ x: 192, y: 128 }, { x: 456, y: 128 }],
      ])
      expect(paredes()).toEqual([
        [448, 128, 448, 376],
        [192, 128, 456, 128],
      ])
    })

    // A mesma régua fora da ferramenta Parede (28/12/2026).
    it('puxar a ponta até perto do canto e terminar a Sala livre perto do começo também fecham; com Ctrl ficam como a mão deixou', async () => {
      const paredes = (): number[][] => atual().walls.map((w) => [w.x1, w.y1, w.x2, w.y2].map((n) => Math.round(n * 100) / 100))
      const solta = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
      const abertas = [solta('deitada', 192, 128, 380, 128), solta('em-pe', 448, 136, 448, 376)]
      const puxa = (teclas: Teclas = {}): void => {
        act(() => prepara(mapa([], abertas)))
        act(() => useMapStore.setState({ camera: { x: 0, y: 0, scale: 1.74 }, selection: [{ kind: 'wall', id: 'deitada' }] }))
        ponteiro('pointerdown', { x: 380, y: 128 }, teclas)
        ponteiro('pointermove', { x: 410, y: 128 }, teclas)
        ponteiro('pointermove', { x: 437, y: 128 }, teclas)
        ponteiro('pointerup', { x: 437, y: 128 }, teclas)
      }
      await monta({ x: 0, y: 0, scale: 1.74 })
      puxa()
      expect(paredes()).toEqual([[192, 128, 448, 128], [448, 128, 448, 376]])
      act(() => useMapStore.getState().undo())
      expect(paredes()).toEqual([[192, 128, 380, 128], [448, 136, 448, 376]])
      puxa({ ctrl: true })
      expect(paredes()).toEqual([[192, 128, 437, 128], [448, 136, 448, 376]])

      const contorno = (fim: Point, teclas: Teclas = {}, doMapa: Wall[] = []): void => {
        act(() => prepara(mapa([], doMapa)))
        act(() => useMapStore.setState({ camera: { x: 0, y: 0, scale: 1.74 }, activeTool: 'roomFree', roomFreeKind: 'parede', roomFreeRounded: false }))
        for (const p of [{ x: 128, y: 128 }, { x: 448, y: 128 }, { x: 448, y: 384 }, { x: 128, y: 384 }]) {
          ponteiro('pointerdown', p)
          ponteiro('pointerup', p)
        }
        ponteiro('pointermove', fim, teclas)
        ponteiro('pointerdown', fim, teclas)
        ponteiro('pointerup', fim, teclas)
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
        })
      }
      contorno({ x: 128, y: 139 })
      expect(paredes()).toEqual([[128, 128, 448, 128], [448, 128, 448, 384], [448, 384, 128, 384], [128, 384, 128, 128]])
      contorno({ x: 128, y: 139 }, { ctrl: true })
      expect(paredes().at(-1)).toEqual([128, 384, 128, 139])
      // D33: a parede que aponta para o MEIO do lado cresce até ele; com o Ctrl num canto do lado, fica como estava.
      const aponta = solta('aponta', 40, 260, 120, 260)
      contorno({ x: 128, y: 139 }, {}, [aponta])
      expect(paredes()[0]).toEqual([40, 260, 128, 260])
      contorno({ x: 128, y: 139 }, { ctrl: true }, [aponta])
      expect(paredes()[0]).toEqual([40, 260, 120, 260])
    })

    // B43 (29/12/2026): as outras Salas e a Sala que muda de forma usam a mesma régua da Sala livre.
    const soltaDe = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
    const cantosDe = (id: string): number[] => atual().walls.filter((w) => w.id === id).flatMap((w) => [w.x1, w.y1, w.x2, w.y2]).map((n) => Math.round(n * 100) / 100)

    it('a Sala retangular e a redonda chamam a parede solta que para perto delas, num passo só do Ctrl+Z; com Ctrl ela fica onde estava', async () => {
      const desenha = (activeTool: DrawingTool, doMapa: Wall[], de: Point, ate: Point, teclas: Teclas = {}): void => {
        act(() => prepara(mapa([], doMapa)))
        act(() => useMapStore.setState({ camera: { x: 0, y: 0, scale: 1.74 }, activeTool }))
        ponteiro('pointerdown', de, teclas)
        ponteiro('pointermove', ate, teclas)
        ponteiro('pointerup', ate, teclas)
      }
      const aoLado = [soltaDe('solta', 40, 260, 118, 260)]
      const canto = [{ x: 128, y: 128 }, { x: 448, y: 384 }] as const
      await monta({ x: 0, y: 0, scale: 1.74 })
      desenha('room', aoLado, ...canto)
      expect(cantosDe('solta')).toEqual([40, 260, 128, 260])
      expect(atual().regions[0]?.points[2]).toEqual({ x: 448, y: 384 })
      act(() => useMapStore.getState().undo())
      expect([cantosDe('solta'), atual().regions.length]).toEqual([[40, 260, 118, 260], 0])
      desenha('room', aoLado, ...canto, { ctrl: true })
      expect([cantosDe('solta'), atual().regions.length]).toEqual([[40, 260, 118, 260], 1])

      // A redonda de raio 100: em cima do centro, a 10 px dele, o contorno passa em y = 200,51.
      const emCima = [soltaDe('solta', 410, 60, 410, 190)]
      desenha('roomCircle', emCima, { x: 400, y: 300 }, { x: 500, y: 300 })
      expect(cantosDe('solta')).toEqual([410, 60, 410, 200.51])
      desenha('roomCircle', emCima, { x: 400, y: 300 }, { x: 500, y: 300 }, { ctrl: true })
      expect(cantosDe('solta')).toEqual([410, 60, 410, 190])
    })

    it('o vértice e o canto puxados da Sala vão até a parede vizinha, e a solta cresce até ela; um Ctrl+Z desfaz tudo, e o Ctrl solta', async () => {
      const comParedes = (shape: 'rect' | 'polygon'): { region: Region; lados: Wall[] } => {
        const region: Region = { ...sala('minha', 128, 128, 448, 384), room: { shape, name: 'Minha' } }
        const lados = region.points.map((p, i) => {
          const ate = region.points[(i + 1) % 4]
          return { ...soltaDe(`lado-${i}`, p.x, p.y, ate.x, ate.y), regionId: 'minha', regionEdgeIndex: i }
        })
        return { region, lados }
      }
      const puxa = (shape: 'rect' | 'polygon', doMapa: Wall[], de: Point, ate: Point, teclas: Teclas = {}): void => {
        const { region, lados } = comParedes(shape)
        act(() => prepara(mapa([region], [...lados, ...doMapa])))
        act(() => useMapStore.setState({ camera: { x: 0, y: 0, scale: 1.74 }, selection: [{ kind: 'region', id: 'minha' }] }))
        ponteiro('pointerdown', de, teclas)
        ponteiro('pointermove', { x: (de.x + ate.x) / 2, y: (de.y + ate.y) / 2 }, teclas)
        ponteiro('pointermove', ate, teclas)
        ponteiro('pointerup', ate, teclas)
      }
      const ponto = (i: number): Point | undefined => atual().regions[0]?.points[i]
      const muro = soltaDe('muro', 560, 40, 560, 600)
      await monta({ x: 0, y: 0, scale: 1.74 })

      const vertice = [{ x: 448, y: 128 }, { x: 550, y: 128 }] as const
      puxa('polygon', [muro], ...vertice)
      expect(ponto(1)).toEqual({ x: 560, y: 128 })
      expect(cantosDe('lado-0')).toEqual([128, 128, 560, 128])
      act(() => useMapStore.getState().undo())
      expect(ponto(1)).toEqual({ x: 448, y: 128 })
      puxa('polygon', [muro], ...vertice, { ctrl: true })
      expect(ponto(1)?.x).toBeCloseTo(550)

      // O canto da retangular: só na largura, e a parede que parava 12 px embaixo do lado sobe até ele.
      const embaixo = soltaDe('embaixo', 300, 500, 300, 396)
      const canto = [{ x: 448, y: 384 }, { x: 550, y: 384 }] as const
      puxa('rect', [muro, embaixo], ...canto)
      expect([ponto(2), cantosDe('embaixo')]).toEqual([{ x: 560, y: 384 }, [300, 500, 300, 384]])
      act(() => useMapStore.getState().undo())
      expect([ponto(2), cantosDe('embaixo')]).toEqual([{ x: 448, y: 384 }, [300, 500, 300, 396]])
      puxa('rect', [muro, embaixo], ...canto, { ctrl: true })
      expect(ponto(2)?.x).toBeCloseTo(550)
      expect(cantosDe('embaixo')).toEqual([300, 500, 300, 396])
    })

    // O canto de uma parede à vista com uma escondida mostraria onde ela está (`lib/encostoSemSegredo.ts`).
    it('a parede escondida dos jogadores não cresce até a que está à vista, nem a puxa: nenhuma ferramenta mostra onde ela está', async () => {
      const solta = (id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall => ({ id, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null, ...extra })
      const segredo = solta('segredo', 800, 300, 505, 300)
      const invisivel = solta('invisivel', 300, 700, 600, 700, { hidden: true })
      const zona = [{ x: 500, y: 200 }, { x: 900, y: 200 }, { x: 900, y: 400 }, { x: 500, y: 400 }]
      const comeca = (activeTool: DrawingTool, naMao: Wall[] = []): void => {
        act(() => prepara({
          ...mapa([], [segredo, invisivel, ...naMao]),
          concealZones: [{ id: 'z', name: 'Zona', points: zona, revealed: false }],
          tokens: [{ id: 'dela', characterId: null, name: 'Dela', x: 420, y: 320, size: 1, image: null }],
        }))
        act(() => useMapStore.setState({ camera: { x: 0, y: 0, scale: 1.74 }, activeTool, roomFreeRounded: false, selection: naMao.map(({ id }) => ({ kind: 'wall', id })) }))
      }
      const traca = (de: Point, ate: Point): void => {
        ponteiro('pointerdown', de)
        ponteiro('pointermove', ate)
        ponteiro('pointerup', ate)
      }
      const clica = (cantos: Point[]): void => {
        for (const p of cantos) traca(p, p)
        act(() => {
          window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
        })
      }
      const pontasDe = (w: Wall | undefined): number[] => [w?.x1, w?.y1, w?.x2, w?.y2].map((n) => Math.round((n ?? Number.NaN) * 100) / 100)
      const daMao = (): number[] => pontasDe(atual().walls.filter((w) => w.id !== 'segredo' && w.id !== 'invisivel').at(-1))
      /** As duas ficam onde estavam, e na tela da jogadora não há pedaço delas. */
      const nadaMudou = (): void => {
        expect(atual().walls.filter((w) => w.id === 'segredo' || w.id === 'invisivel')).toEqual([segredo, invisivel])
        const naTelaDela = filterMapForPlayer(atual(), 'p', { p: ['dela'] }, 40 * GRADE).map.walls.map((w) => w.id)
        expect(naTelaDela).not.toContain('segredo')
        expect(naTelaDela).not.toContain('invisivel')
      }
      await monta({ x: 0, y: 0, scale: 1.74 })

      // Puxar a ponta: ao lado da zona, e parando a 10 px da invisível.
      comeca('select', [solta('mao', 488, 100, 488, 250)])
      traca({ x: 488, y: 250 }, { x: 488, y: 290 })
      expect(daMao()).toEqual([488, 100, 488, 290])
      nadaMudou()
      comeca('select', [solta('mao', 400, 500, 400, 650)])
      traca({ x: 400, y: 650 }, { x: 400, y: 690 })
      expect(daMao()).toEqual([400, 500, 400, 690])
      nadaMudou()

      comeca('wall')
      traca({ x: 488, y: 100 }, { x: 488, y: 290 })
      expect(daMao()).toEqual([488, 100, 488, 290])
      nadaMudou()

      comeca('roomFree')
      act(() => useMapStore.setState({ roomFreeKind: 'parede' }))
      clica([{ x: 300, y: 100 }, { x: 488, y: 100 }, { x: 488, y: 290 }])
      expect(daMao()).toEqual([488, 100, 488, 290])
      nadaMudou()
      comeca('roomFree')
      act(() => useMapStore.setState({ roomFreeKind: 'sala' }))
      clica([{ x: 488, y: 100 }, { x: 488, y: 360 }, { x: 440, y: 360 }, { x: 440, y: 100 }])
      expect(atual().regions).toHaveLength(1)
      nadaMudou()

      // As duas dentro da zona: ali o canto fecha como em qualquer lugar.
      comeca('select', [solta('mao', 700, 380, 700, 340)])
      traca({ x: 700, y: 340 }, { x: 700, y: 310 })
      expect(daMao()).toEqual([700, 380, 700, 300])
    })
  })

  describe('formas de raio e de centro', () => {
    it('Sala circular: o centro encaixa no centro da vizinha, e o raio puxado quase deitado deixa a sala em pé na reta do centro', async () => {
      await monta()
      usa('roomCircle')
      ponteiro('pointerdown', { x: 803, y: 600 })
      ponteiro('pointermove', { x: 1000, y: 604 })
      expect(guiaMagenta()).not.toBeNull()
      ponteiro('pointerup', { x: 1000, y: 604 })
      const redonda = salaNova()
      // O primeiro vértice fica sob o ponto puxado (`buildRegularPolygonRoomFromDraft`).
      expect(redonda.points[0].x).toBeCloseTo(1000)
      expect(redonda.points[0].y).toBeCloseTo(600)
      const caixa = caixaDa(redonda.id)
      expect((caixa.minX + caixa.maxX) / 2).toBeCloseTo(800)
    })

    it('Círculo (desenho): o centro encaixa e o raio puxado quase deitado fica na reta do centro', async () => {
      await monta()
      usa('circle')
      ponteiro('pointerdown', { x: 803, y: 600 })
      ponteiro('pointermove', { x: 1000, y: 604 })
      ponteiro('pointerup', { x: 1000, y: 604 })
      expect(atual().drawings[0]).toMatchObject({ kind: 'circle', cx: 800, cy: 600, radius: 200 })
    })

    it('Elipse: o centro encaixa no centro da vizinha', async () => {
      await monta()
      usa('ellipse')
      ponteiro('pointerdown', { x: 803, y: 600 })
      ponteiro('pointermove', { x: 900, y: 650 })
      ponteiro('pointerup', { x: 900, y: 650 })
      expect(atual().drawings[0]).toMatchObject({ kind: 'ellipse', cx: 800, cy: 600, rx: 100, ry: 50 })
    })
  })

  it('Caminho: entre um clique e outro, o rótulo mostra o comprimento e o ângulo do segmento até o cursor', async () => {
    await monta()
    usa('path')
    ponteiro('pointerdown', { x: 100, y: 500 })
    ponteiro('pointerup', { x: 100, y: 500 })
    ponteiro('pointermove', { x: 420, y: 500 })
    expect(rotuloDoAngulo()).toBe('0° · 7,5 m')
  })

  /**
   * Conferência guias-4e5: o Caminho mostrava só a medida. Ele continua sem
   * GRADE (o caminho atravessa a sala, não a célula), mas ganha a guia, como a
   * Linha: o ponto clicado encaixa no que a prévia mostrou.
   */
  describe('Caminho com guia', () => {
    function clica(mundo: { x: number; y: number }, teclas: Teclas = {}): void {
      ponteiro('pointerdown', mundo, teclas)
      ponteiro('pointerup', mundo, teclas)
    }

    function fechaComEnter(): void {
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }))
      })
    }

    function pontosDoCaminho(): { x: number; y: number }[] {
      const caminho = atual().drawings.find((d) => d.kind === 'path')
      if (caminho === undefined || caminho.kind !== 'path') throw new Error('o Caminho não virou desenho')
      return caminho.points.map((p) => ({ x: p.x, y: p.y }))
    }

    it('o segundo ponto a 4 px da reta do primeiro encaixa nela: a prévia mostra a guia, e o clique grava o que a prévia mostrou', async () => {
      await monta()
      usa('path')
      clica({ x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 })
      expect(guiaMagenta()).not.toBeNull()
      expect(rotuloDoAngulo()).toBe('0° · 7,5 m')
      clica({ x: 420, y: 504 })
      fechaComEnter()
      expect(pontosDoCaminho()).toEqual([
        { x: 100, y: 500 },
        { x: 420, y: 500 },
      ])
      expect(guiaMagenta()).toBeNull()
    })

    it('depois do clique, a guia do ponto que já foi não fica na tela: a prévia mostra só a do cursor', async () => {
      await monta()
      usa('path')
      clica({ x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 })
      clica({ x: 420, y: 504 })
      // Longe de toda candidata: nem a sala, nem a reta dos pontos já clicados.
      ponteiro('pointermove', { x: 600, y: 700 })
      expect(guiaMagenta()).toBeNull()
    })

    it('o ponto a 3 px do centro da sala vizinha encaixa nele, nos dois eixos', async () => {
      await monta()
      usa('path')
      clica({ x: 100, y: 500 })
      ponteiro('pointermove', { x: 797, y: 203 })
      clica({ x: 797, y: 203 })
      fechaComEnter()
      expect(pontosDoCaminho()[1]).toEqual({ x: 800, y: 200 })
    })

    it('Ctrl+Z tira o último ponto: ele deixa de ser candidato, e nada encaixa na reta dele', async () => {
      await monta()
      usa('path')
      clica({ x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 500 })
      clica({ x: 420, y: 500 })
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'z', ctrlKey: true }))
      })
      // A 4 px da reta em pé do ponto que saiu: sem ele, nada encaixa.
      ponteiro('pointermove', { x: 424, y: 650 })
      expect(guiaMagenta()).toBeNull()
      clica({ x: 424, y: 650 })
      fechaComEnter()
      expect(pontosDoCaminho()).toEqual([
        { x: 100, y: 500 },
        { x: 424, y: 650 },
      ])
    })

    it('com Ctrl o ponto fica onde o cursor está, sem guia', async () => {
      await monta()
      usa('path')
      clica({ x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 }, { ctrl: true })
      expect(guiaMagenta()).toBeNull()
      clica({ x: 420, y: 504 }, { ctrl: true })
      fechaComEnter()
      expect(pontosDoCaminho()[1]).toEqual({ x: 420, y: 504 })
    })

    it('Esc no meio do Caminho: o rascunho e a guia somem', async () => {
      await monta()
      usa('path')
      clica({ x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 })
      expect(guiaMagenta()).not.toBeNull()
      act(() => {
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
      })
      expect(guiaMagenta()).toBeNull()
      expect(rotuloDoAngulo()).toBeNull()
    })
  })

  /**
   * Conferência guias-4e5: na Linha, a guia horizontal da ponta cortava a base
   * do "comprimento · ângulo", e o texto cinza sumia sobre o chão da sala.
   */
  describe('rótulo do traço legível', () => {
    function rotuloVisivel(): Text {
      const texto = descendentes(stage()).find((no): no is Text => no instanceof Text && no.visible && no.text.includes('°'))
      if (texto === undefined) throw new Error('o rótulo do traço não apareceu')
      return texto
    }

    it('linha para a direita: o rótulo fica inteiro acima da guia da ponta e depois dela, e é desenhado por cima das guias', async () => {
      await monta()
      usa('line')
      ponteiro('pointerdown', { x: 100, y: 500 })
      // A ponta encaixa em y = 500: a guia horizontal passa pela ponta.
      ponteiro('pointermove', { x: 420, y: 504 })
      const guia = guiaMagenta()
      if (guia === null) throw new Error('a guia da ponta não apareceu')
      const texto = rotuloVisivel()
      expect(texto.y + texto.height).toBeLessThan(500)
      expect(texto.x).toBeGreaterThan(420)
      const mundo = guia.parent
      if (mundo === null || texto.parent === null) throw new Error('rótulo ou guia fora do mundo')
      expect(mundo.children.indexOf(texto.parent)).toBeGreaterThan(mundo.children.indexOf(guia))
    })

    it('linha para a esquerda e para baixo: o rótulo vai para o outro lado da ponta, longe do traço', async () => {
      await monta()
      usa('line')
      ponteiro('pointerdown', { x: 900, y: 500 })
      ponteiro('pointermove', { x: 500, y: 704 })
      const texto = rotuloVisivel()
      expect(texto.x + texto.width).toBeLessThan(500)
      expect(texto.y).toBeGreaterThan(704)
    })

    it('o texto é branco com contorno escuro: lê sobre o chão da sala e sobre o fundo', async () => {
      await monta()
      usa('line')
      ponteiro('pointerdown', { x: 100, y: 500 })
      ponteiro('pointermove', { x: 420, y: 504 })
      const texto = rotuloVisivel()
      expect(texto.style.fill).toBe(0xffffff)
      expect(texto.style.stroke).toMatchObject({ color: 0x000000 })
    })
  })
})

/**
 * ALT+CLIQUE NÃO DUPLICA (conferência guias-4e5). O Alt segurado mede, e isso
 * convida a clicar com ele apertado; o clone do Alt+arrastar nascia no
 * pointerdown, e o clique parado deixava uma cópia invisível empilhada sobre a
 * original, gastava um passo de desfazer e levava a seleção para a cópia (a
 * sala clonada ainda ficava aninhada dentro da original). A cópia só nasce
 * quando o gesto ARRASTA de fato.
 */
describe('PixiCanvas — Alt+clique sem arrasto não duplica (conferência guias-4e5)', () => {
  const LINHA: Extract<Drawing, { kind: 'line' }> = { id: 'torta', kind: 'line', x1: 400, y1: 520, x2: 520, y2: 700, color: '#ffffff', width: 4 }
  const MEIO_DA_LINHA = { x: 460, y: 610 }
  const atual = (): MapData => useMapStore.getState().map

  function prepararLinhaSelecionada(): void {
    prepara({ ...mapa([ALVO]), drawings: [LINHA] })
    useMapStore.setState({ selection: [{ kind: 'drawing', id: 'torta' }] })
  }

  it('Alt+clique na linha selecionada: nenhuma cópia, nenhum passo de desfazer, e a seleção continua na linha', async () => {
    prepararLinhaSelecionada()
    await monta()
    ponteiro('pointerdown', MEIO_DA_LINHA, { alt: true })
    ponteiro('pointerup', MEIO_DA_LINHA, { alt: true })
    expect(atual().drawings).toEqual([LINHA])
    expect(useMapStore.getState().past).toHaveLength(0)
    expect(useMapStore.getState().selection).toEqual([{ kind: 'drawing', id: 'torta' }])
  })

  it('tremor de mão com o Alt (3 px de tela): ainda é clique, nada nasce e nada anda', async () => {
    prepararLinhaSelecionada()
    await monta()
    ponteiro('pointerdown', MEIO_DA_LINHA, { alt: true })
    ponteiro('pointermove', { x: MEIO_DA_LINHA.x + 2, y: MEIO_DA_LINHA.y + 2 }, { alt: true })
    ponteiro('pointerup', { x: MEIO_DA_LINHA.x + 2, y: MEIO_DA_LINHA.y + 2 }, { alt: true })
    expect(atual().drawings).toEqual([LINHA])
    expect(useMapStore.getState().past).toHaveLength(0)
  })

  it('Alt+clique na outra sala (o mestre medindo com o Alt): nenhuma sala nova nem aninhada, e o clique só seleciona a sala', async () => {
    prepara(mapa([ALVO, MOVEL], [...paredesDa(ALVO), ...paredesDa(MOVEL)]))
    useMapStore.setState({ selection: [{ kind: 'region', id: 'movel' }] })
    await monta()
    // Perto do canto da ALVO, longe do nome (que mora no meio) e das paredes.
    ponteiro('pointerdown', { x: 670, y: 130 }, { alt: true })
    ponteiro('pointerup', { x: 670, y: 130 }, { alt: true })
    expect(atual().regions.map((r) => r.id)).toEqual(['alvo', 'movel'])
    expect(atual().regions.every((r) => r.parentId === undefined)).toBe(true)
    expect(atual().walls).toHaveLength(8)
    expect(useMapStore.getState().past).toHaveLength(0)
    expect(useMapStore.getState().selection).toEqual([{ kind: 'region', id: 'alvo' }])
  })

  it('Alt+clique numa ficha: nenhuma ficha nova', async () => {
    const ficha: Token = { id: 'saga', characterId: null, name: 'Saga', x: 160, y: 160, size: 1, image: null }
    prepara({ ...mapa([ALVO]), tokens: [ficha] })
    await monta()
    ponteiro('pointerdown', { x: 160, y: 160 }, { alt: true })
    ponteiro('pointerup', { x: 160, y: 160 }, { alt: true })
    expect(atual().tokens).toEqual([ficha])
    expect(useMapStore.getState().past).toHaveLength(0)
  })

  it('Alt+arrastar além da folga continua duplicando: a cópia anda, a original fica, e um Ctrl+Z desfaz o gesto inteiro', async () => {
    prepararLinhaSelecionada()
    await monta()
    ponteiro('pointerdown', MEIO_DA_LINHA, { alt: true })
    ponteiro('pointermove', { x: MEIO_DA_LINHA.x + 100, y: MEIO_DA_LINHA.y + 20 }, { alt: true })
    ponteiro('pointerup', { x: MEIO_DA_LINHA.x + 100, y: MEIO_DA_LINHA.y + 20 }, { alt: true })
    const linhas = atual().drawings
    expect(linhas).toHaveLength(2)
    expect(linhas.find((d) => d.id === 'torta')).toEqual(LINHA)
    const copia = linhas.find((d) => d.id !== 'torta')
    if (copia === undefined || copia.kind !== 'line') throw new Error('o Alt+arrastar não criou a cópia da linha')
    // A cópia tem o mesmo traço e andou para a direita com a mão (na grade que o Alt liga).
    expect([copia.x2 - copia.x1, copia.y2 - copia.y1]).toEqual([LINHA.x2 - LINHA.x1, LINHA.y2 - LINHA.y1])
    expect(copia.x1).toBeGreaterThan(LINHA.x1)
    // A seleção vai para a cópia, que é o que a mão está segurando.
    expect(useMapStore.getState().selection).toEqual([{ kind: 'drawing', id: copia.id }])
    expect(useMapStore.getState().past).toHaveLength(1)
    act(() => useMapStore.getState().undo())
    expect(atual().drawings).toEqual([LINHA])
  })
})

/**
 * ALT SEGURADO MEDE (pedido 3, fatia 5): a fiação. A geometria e a régua do
 * Alt têm teste próprio (`lib/altMeasure.test.ts`, `lib/medirComAlt.test.ts`);
 * aqui a prova é que o canvas mostra a cota com o número da seleção até a peça
 * sob o mouse só depois da janela do toque, apaga ao soltar, ao clicar, ao
 * perder o foco e ao sair do canvas, e nunca mexe no mapa nem nas guias de um
 * arrasto.
 */
describe('PixiCanvas — Alt segurado mede da seleção até a peça sob o mouse (pedido 3, fatia 5)', () => {
  /** À direita da sala móvel, com faixa em comum na vertical (550..650): cota de x = 300 a 500 em y = 600. */
  const VIZINHA = sala('vizinha', 500, 550, 700, 650)
  const SOBRE_A_VIZINHA = { x: 600, y: 600 }
  const SOBRE_A_MOVEL = { x: 200, y: 520 }

  function prepararComSelecao(): void {
    prepara(mapa([ALVO, MOVEL, VIZINHA]))
    useMapStore.setState({ selection: [{ kind: 'region', id: 'movel' }] })
  }

  /** Mouse parado (sem botão) sobre o ponto, no instante dado: o pointermove ocioso acha a peça sob ele. */
  function pairar(mundo: { x: number; y: number }, timeStamp: number): void {
    const camera = useMapStore.getState().camera
    const e = new FederatedPointerEvent(new EventBoundary())
    e.pointerType = 'mouse'
    e.pointerId = 1
    e.isPrimary = true
    e.buttons = 0
    e.timeStamp = timeStamp
    e.global.set(camera.x + mundo.x * camera.scale, camera.y + mundo.y * camera.scale)
    act(() => {
      stage().emit('pointermove', e)
    })
  }

  /** O Alt de verdade, na janela: é lá que o medidor ouve. */
  function alt(tipo: 'keydown' | 'keyup', timeStamp: number): void {
    const evento = new KeyboardEvent(tipo, { key: 'Alt', altKey: tipo === 'keydown', bubbles: true, cancelable: true })
    Object.defineProperty(evento, 'timeStamp', { value: timeStamp })
    act(() => {
      document.body.dispatchEvent(evento)
    })
  }

  /** Um clique na janela: o medidor ouve na captura, antes de o canvas começar o gesto. */
  function clicarNaJanela(): void {
    act(() => {
      document.body.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, buttons: 1, pointerId: 1, isPrimary: true }))
      document.body.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, buttons: 0, pointerId: 1, isPrimary: true }))
    })
  }

  it('Alt segurado sobre a vizinha: nada na janela do toque; depois dela, a cota magenta com o número; soltar apaga, e o mapa não muda', async () => {
    prepararComSelecao()
    await monta()
    const mapaAntes = useMapStore.getState().map
    pairar(SOBRE_A_VIZINHA, 100)
    alt('keydown', 1000)
    pairar(SOBRE_A_VIZINHA, 1000 + ALT_TOQUE_JANELA_MS - 1)
    expect(guiaMagenta()).toBeNull()

    pairar(SOBRE_A_VIZINHA, 1000 + ALT_TOQUE_JANELA_MS)
    const cota = guiaMagenta()
    expect(cota).not.toBeNull()
    // Deitada em y = 600, da borda da móvel (300) à da vizinha (500): meio pixel
    // de alinhamento e meio de espessura nos tracinhos das pontas, no máximo.
    const caixa = cota?.getLocalBounds()
    expect(Math.abs((caixa?.minX ?? 0) - 300)).toBeLessThanOrEqual(1)
    expect(Math.abs((caixa?.maxX ?? 0) - 500)).toBeLessThanOrEqual(1)
    expect(Math.abs(((caixa?.minY ?? 0) + (caixa?.maxY ?? 0)) / 2 - 600)).toBeLessThan(1)
    expect(numerosNaTela()).toEqual(['4,7 m'])

    alt('keyup', 2000)
    expect(guiaMagenta()).toBeNull()
    expect(numerosNaTela()).toEqual([])
    expect(useMapStore.getState().map).toBe(mapaAntes)
    expect(useMapStore.getState().past).toHaveLength(0)
  })

  it('mouse parado em cima da vizinha: o prazo da janela do toque acende a medida sem o mouse mexer', async () => {
    prepararComSelecao()
    await monta()
    pairar(SOBRE_A_VIZINHA, 100)
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      alt('keydown', 1000)
      expect(guiaMagenta()).toBeNull()
      act(() => {
        vi.advanceTimersByTime(ALT_TOQUE_JANELA_MS)
      })
      expect(guiaMagenta()).not.toBeNull()
      expect(numerosNaTela()).toEqual(['4,7 m'])
    } finally {
      vi.useRealTimers()
    }
  })

  it('clique no meio do Alt apaga a medida, e ela só volta num Alt novo', async () => {
    prepararComSelecao()
    await monta()
    alt('keydown', 1000)
    pairar(SOBRE_A_VIZINHA, 1700)
    expect(guiaMagenta()).not.toBeNull()
    clicarNaJanela()
    expect(guiaMagenta()).toBeNull()
    pairar(SOBRE_A_VIZINHA, 2500)
    expect(guiaMagenta()).toBeNull()
    alt('keyup', 2600)
    alt('keydown', 3000)
    pairar(SOBRE_A_VIZINHA, 3700)
    expect(guiaMagenta()).not.toBeNull()
  })

  it('sem seleção, ou com o mouse sobre a própria sala selecionada, nada a medir', async () => {
    prepara(mapa([ALVO, MOVEL, VIZINHA]))
    await monta()
    alt('keydown', 1000)
    pairar(SOBRE_A_VIZINHA, 1700)
    expect(guiaMagenta()).toBeNull()
    act(() => useMapStore.setState({ selection: [{ kind: 'region', id: 'movel' }] }))
    pairar(SOBRE_A_MOVEL, 1800)
    expect(guiaMagenta()).toBeNull()
    pairar(SOBRE_A_VIZINHA, 1900)
    expect(guiaMagenta()).not.toBeNull()
  })

  it('a janela perde o foco (Alt+Tab) ou o mouse sai do canvas: a medida some', async () => {
    prepararComSelecao()
    await monta()
    alt('keydown', 1000)
    pairar(SOBRE_A_VIZINHA, 1700)
    expect(guiaMagenta()).not.toBeNull()
    act(() => {
      window.dispatchEvent(new FocusEvent('blur'))
    })
    expect(guiaMagenta()).toBeNull()

    alt('keydown', 3000)
    pairar(SOBRE_A_VIZINHA, 3700)
    expect(guiaMagenta()).not.toBeNull()
    const host = raiz.firstElementChild?.firstElementChild
    if (!(host instanceof HTMLElement)) throw new Error('sem o elemento do canvas')
    act(() => {
      host.dispatchEvent(new PointerEvent('pointerleave'))
    })
    expect(guiaMagenta()).toBeNull()
  })

  it('o Alt no meio de um arrasto nunca vira medida: a guia do arrasto fica na tela', async () => {
    prepararComSelecao()
    await monta()
    arrasta(603, 0)
    const guiaDoArrasto = guiaMagenta()
    expect(guiaDoArrasto).not.toBeNull()
    const caixaDaGuia = guiaDoArrasto?.getLocalBounds()
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      alt('keydown', 1000)
      act(() => {
        vi.advanceTimersByTime(ALT_TOQUE_JANELA_MS)
      })
    } finally {
      vi.useRealTimers()
    }
    // A mesma guia vertical em x = 800 do encaixe, intacta.
    expect(guiaMagenta()?.getLocalBounds()).toEqual(caixaDaGuia)
  })

  /**
   * Dentro da caixa de uma seleção de vários, o hover é do grupo (o clique ali
   * arrasta tudo) e não aponta peça nenhuma. A medida olha por baixo desse
   * atalho, como no Figma: a peça entre as selecionadas também é medida.
   */
  describe('seleção de vários: a peça dentro da caixa do grupo', () => {
    /** Na mesma faixa da móvel: com ela, o grupo ocupa 100..1100 × 500..700, e a vizinha fica dentro da caixa. */
    const DIREITA = sala('direita', 900, 500, 1100, 700)
    /** O alvo (640..960 × 100..300) fica fora da caixa do grupo, acima dela. */
    const SOBRE_O_ALVO = { x: 800, y: 200 }
    /** A vizinha (500..700 × 550..650) dentro do grupo: 400 px de cada lado, 50 em cima e embaixo (as 4 folgas). */
    const FOLGAS_DA_VIZINHA = ['1,2 m', '1,2 m', '9,4 m', '9,4 m']

    function prepararComGrupo(): void {
      prepara(mapa([ALVO, MOVEL, VIZINHA, DIREITA]))
      useMapStore.setState({ selection: [{ kind: 'region', id: 'movel' }, { kind: 'region', id: 'direita' }] })
    }

    it('a vizinha entre as duas salas selecionadas é medida; a sala do próprio grupo não é alvo; fora da caixa, a cota de sempre', async () => {
      prepararComGrupo()
      await monta()
      alt('keydown', 1000)
      pairar(SOBRE_A_VIZINHA, 1700)
      expect(guiaMagenta()).not.toBeNull()
      expect(numerosNaTela().sort()).toEqual(FOLGAS_DA_VIZINHA)

      pairar(SOBRE_A_MOVEL, 1800)
      expect(guiaMagenta()).toBeNull()

      // Dentro da caixa, entre a móvel e a vizinha, não há peça nenhuma: nada a medir.
      pairar({ x: 400, y: 520 }, 1850)
      expect(guiaMagenta()).toBeNull()
      expect(numerosNaTela()).toEqual([])

      // Da borda de cima do grupo (500) à de baixo do alvo (300).
      pairar(SOBRE_O_ALVO, 1900)
      expect(numerosNaTela()).toEqual(['4,7 m'])
    })

    it('mouse parado sobre a vizinha, dentro da caixa: o prazo da janela do toque acende a medida sem o mouse mexer', async () => {
      prepararComGrupo()
      await monta()
      pairar(SOBRE_A_VIZINHA, 100)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        alt('keydown', 1000)
        act(() => {
          vi.advanceTimersByTime(ALT_TOQUE_JANELA_MS)
        })
        expect(numerosNaTela().sort()).toEqual(FOLGAS_DA_VIZINHA)
      } finally {
        vi.useRealTimers()
      }
    })

    it('laser armado com o mouse dentro da caixa: sem hover, e o Alt não mede', async () => {
      prepararComGrupo()
      await monta()
      pairar(SOBRE_A_VIZINHA, 100)
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
      try {
        act(() => useLaserStore.getState().setToggled(true))
        alt('keydown', 1000)
        act(() => {
          vi.advanceTimersByTime(ALT_TOQUE_JANELA_MS)
        })
        expect(guiaMagenta()).toBeNull()
      } finally {
        vi.useRealTimers()
        // A store do laser é global: o próximo teste começa desarmado.
        act(() => useLaserStore.getState().setToggled(false))
      }
    })
  })
})
