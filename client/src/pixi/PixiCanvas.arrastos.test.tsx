import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { Container, EventBoundary, FederatedPointerEvent } from 'pixi.js'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { createEmptyMap } from '../lib/mapFactory'
import { criarMovel } from '../lib/mobilia'
import { selecaoDoLacoNoPiso } from '../lib/pisoEmEdicao'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { SelectionItem } from '../lib/selectionModel'
import type { Carimbo, Drawing, MapData, Pin, Prop, Region, Stair, Token, Wall } from '../types/map'
import { PixiCanvas } from './PixiCanvas'

/**
 * O ARRASTO DO MESTRE (22/12/2026, bugs 12, 13 e 14), com o PixiCanvas montado e o ponteiro e o teclado de verdade: o
 * Esc no meio devolve o que estava na mão, a ponta da linha gasta um Ctrl+Z por arrasto, e o cadeado da Sala segura
 * também pela parede, pelo laço e na borracha. De 23/12/2026, o cadeado de cada item na borracha.
 *
 * Mesmo arranjo sem navegador de `PixiCanvas.soltarFora.test.tsx`.
 */

const tela = vi.hoisted(() => {
  const palcos: Container[] = []
  return { palcos, largura: 1600, altura: 1000 }
})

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
    readonly ticker = { add: () => {}, remove: () => {} }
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
  class TextSemMedida extends pixi.Text {
    protected override updateBounds(): void {
      this._bounds.set(0, 0, 40, 14)
    }
  }
  return { ...pixi, Application: ApplicationSemGpu, Text: TextSemMedida }
})

const GRADE = 64
type Ponto = { x: number; y: number }

const { region, walls: PAREDES } = buildRoomFromDraft('sala', ['sala-n', 'sala-l', 'sala-s', 'sala-o'], { x: 256, y: 256 }, { x: 640, y: 576 })
const SALA: Region = { ...region, room: { shape: 'rect', name: 'Cripta' } }
const SOLTA: Wall = { id: 'solta', x1: 256, y1: 800, x2: 640, y2: 800, blocksLight: true, blocksMove: true, door: null }
const GUARDA: Token = { id: 'guarda', characterId: null, name: 'Guarda', x: 864, y: 160, size: 1, image: null, npc: true }
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 1376, y: 160, size: 1, image: null }
const ESCADA: Stair = { id: 'escada', shape: 'straight', direction: 'up', segments: [{ x1: 896, y1: 512, x2: 896, y2: 768 }], stepWidth: 64 }
const PINO: Pin = { id: 'pino', kind: 'exclamacao', x: 1120, y: 160, description: '', image: null }
const LINHA: Drawing = { id: 'linha', kind: 'line', x1: 1100, y1: 600, x2: 1300, y2: 600, color: '#cc2222', width: 6 }

function mapaBase(sala: Region = SALA): MapData {
  return {
    ...createEmptyMap('m_arrastos', 'Arrastos', 40, 20, GRADE),
    regions: [sala],
    walls: [...PAREDES, SOLTA],
    tokens: [GUARDA, ANA],
    stairs: [ESCADA],
    drawings: [LINHA],
    pins: [PINO],
  }
}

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

async function abre(map: MapData, selection: SelectionItem[] = []): Promise<void> {
  useMapStore.setState({
    map,
    selection,
    selectedPinId: null,
    past: [],
    future: [],
    activeTool: 'select',
    snapTargets: { token: false, wall: false, prop: false },
    camera: { x: 0, y: 0, scale: 1 },
  })
  const exportador = vi.fn()
  await act(async () => {
    root.render(<PixiCanvas onImageExporterChange={exportador} />)
  })
  await vi.waitFor(() => expect(exportador).toHaveBeenCalled())
}

function ponteiro(tipo: 'pointerdown' | 'pointermove' | 'pointerup', { x, y }: Ponto, altKey = false): void {
  const e = new FederatedPointerEvent(new EventBoundary())
  e.pointerType = 'mouse'
  e.pointerId = 1
  e.isPrimary = true
  e.button = 0
  e.buttons = tipo === 'pointerup' ? 0 : 1
  e.altKey = altKey
  // Ao abrir, o canvas enquadra o mapa: o ponto de mundo vai à tela pela câmera de agora.
  const { camera } = useMapStore.getState()
  e.global.set(camera.x + x * camera.scale, camera.y + y * camera.scale)
  act(() => {
    tela.palcos.at(-1)?.emit(tipo, e)
  })
}

function tecla(key: string): void {
  act(() => {
    window.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  })
}

/** Aperta em `de` e anda até `ate` em `passos`, sem soltar. */
function arrasta(de: Ponto, ate: Ponto, passos = 6, altKey = false): void {
  ponteiro('pointerdown', de, altKey)
  for (let i = 1; i <= passos; i++) ponteiro('pointermove', { x: de.x + ((ate.x - de.x) * i) / passos, y: de.y + ((ate.y - de.y) * i) / passos }, altKey)
}

const s = () => useMapStore.getState()

describe('Esc no meio do arrasto devolve o que estava na mão', () => {
  it.each<[string, Ponto, SelectionItem[], boolean]>([
    ['a sala', { x: 400, y: 450 }, [], false],
    ['a sala pela parede', { x: 290, y: 256 }, [], false],
    ['a parede solta', { x: 400, y: 800 }, [], false],
    ['a ficha', GUARDA, [], false],
    ['a escada', { x: 896, y: 640 }, [], false],
    ['a linha', { x: 1200, y: 600 }, [], false],
    ['o pino', PINO, [], false],
    ['o conjunto', GUARDA, [{ kind: 'token', id: 'guarda' }, { kind: 'stair', id: 'escada' }], false],
    ['a cópia do Alt', { x: 400, y: 450 }, [], true],
  ])('%s', async (_nome, ponto, selecao, alt) => {
    const antes = mapaBase()
    await abre(antes, selecao)
    arrasta(ponto, { x: ponto.x + 60, y: ponto.y + 90 }, 6, alt)
    expect(s().map, 'o arrasto andou').not.toEqual(antes)

    tecla('Escape')
    expect(s().map).toEqual(antes)
    ponteiro('pointermove', { x: ponto.x + 120, y: ponto.y + 120 }, alt)
    ponteiro('pointerup', { x: ponto.x + 120, y: ponto.y + 120 }, alt)
    expect(s().map).toEqual(antes)
    expect([s().past.length, s().future.length]).toEqual([0, 0])
  })

  it('o que a jogadora andou no meio do arrasto fica', async () => {
    await abre(mapaBase())
    arrasta({ x: 400, y: 450 }, { x: 500, y: 450 })
    act(() => s().applyPlayerChange((map) => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'ana' ? { ...t, x: 1440 } : t)) })))
    tecla('Escape')
    ponteiro('pointerup', { x: 500, y: 450 })
    expect(s().map.regions).toEqual([SALA])
    expect(s().map.tokens.find((t) => t.id === 'ana')?.x).toBe(1440)
  })
})

describe('a ponta da linha', () => {
  const pontaDaLinha = (): number | undefined => {
    const linha = s().map.drawings[0]
    return linha?.kind === 'line' ? linha.x2 : undefined
  }

  it('um arrasto é um Ctrl+Z só, por mais que o mouse ande, e o que veio antes continua a desfazer', async () => {
    await abre(mapaBase(), [{ kind: 'drawing', id: 'linha' }])
    act(() => {
      for (let i = 0; i < 5; i++) s().addWall({ ...SOLTA, id: `nova${i}`, y1: 900, y2: 900 })
    })
    arrasta({ x: 1300, y: 600 }, { x: 1400, y: 660 }, 60)
    ponteiro('pointerup', { x: 1400, y: 660 })
    arrasta({ x: 1400, y: 660 }, { x: 1500, y: 660 }, 60)
    ponteiro('pointerup', { x: 1500, y: 660 })
    expect(pontaDaLinha()).toBeCloseTo(1500, 0)
    expect(s().past).toHaveLength(7)

    act(() => s().undo())
    expect(pontaDaLinha()).toBeCloseTo(1400, 0)
    act(() => s().undo())
    expect(pontaDaLinha()).toBe(1300)
    act(() => {
      for (let i = 0; i < 5; i++) s().undo()
    })
    expect(s().map.walls).toEqual([...PAREDES, SOLTA])
  })
})

describe('o cadeado da Sala', () => {
  const TRAVADA: Region = { ...SALA, locked: true }

  it('segura quem pega pela parede, pelo laço e pela seta, e o Delete do laço não leva as paredes', async () => {
    const antes = mapaBase(TRAVADA)
    await abre(antes)
    // Pela parede: o clique ainda a escolhe (é o caminho da porta e do painel), mas nada anda.
    arrasta({ x: 290, y: 256 }, { x: 390, y: 300 })
    ponteiro('pointerup', { x: 390, y: 300 })
    expect(s().selection).toEqual([{ kind: 'wall', id: 'sala-n' }])
    expect(s().map).toBe(antes)
    tecla('ArrowRight')
    expect(s().map).toBe(antes)

    // O laço em volta não pega as paredes dela.
    act(() => s().setSelection([]))
    arrasta({ x: 180, y: 180 }, { x: 720, y: 660 })
    ponteiro('pointerup', { x: 720, y: 660 })
    expect(s().selection).toEqual([])
    tecla('ArrowRight')
    tecla('Delete')
    expect(s().map).toBe(antes)

    // Destravada, a mesma parede volta a levar a sala.
    act(() => useMapStore.setState({ map: mapaBase() }))
    arrasta({ x: 290, y: 256 }, { x: 390, y: 300 })
    ponteiro('pointerup', { x: 390, y: 300 })
    expect(s().map.regions[0]?.points[0]?.x).toBeGreaterThan(300)
  })

  it('para a borracha, na parede e no chão dela: não sai nada, nem a casa que está por baixo', async () => {
    const casa = buildRoomFromDraft('casa', ['casa-n', 'casa-l', 'casa-s', 'casa-o'], { x: 128, y: 128 }, { x: 768, y: 704 })
    const comCasa = (sala: Region): MapData => {
      const map = mapaBase(sala)
      return { ...map, regions: [{ ...casa.region, room: { shape: 'rect', name: 'Casa' } }, { ...sala, parentId: 'casa' }], walls: [...casa.walls, ...map.walls] }
    }
    const antes = comCasa(TRAVADA)
    await abre(antes)
    const apaga = (ponto: Ponto): void => {
      ponteiro('pointerdown', ponto)
      ponteiro('pointerup', ponto)
    }
    for (const modo of ['objeto', 'parte'] as const) {
      act(() => useMapStore.setState({ activeTool: 'eraser', eraseMode: modo }))
      apaga({ x: 290, y: 256 })
      expect(s().map, `a parede, no modo ${modo}`).toBe(antes)
      apaga({ x: 400, y: 450 })
      expect(s().map, `o chão, no modo ${modo}`).toBe(antes)
    }

    // Destravada, a borracha tira a parede tocada e só ela.
    act(() => useMapStore.setState({ map: comCasa(SALA), eraseMode: 'objeto' }))
    apaga({ x: 290, y: 256 })
    expect(s().map.regions).toHaveLength(2)
    expect(s().map.walls.map((w) => w.id)).toEqual(antes.walls.map((w) => w.id).filter((id) => id !== 'sala-n'))
  })

  it('segura o miolo da casa dividida em cômodos junto com o contorno: no laço, no Ctrl+A e no grupo', async () => {
    const divisoria: Wall = { ...SOLTA, id: 'divisoria', x1: 448, y1: 256, x2: 448, y2: 576, planta: { casa: 'sala', assinatura: 'x' } }
    const mesa: Prop = { ...criarMovel('mesa', { x: 352, y: 416 }, GRADE, 'mesa'), planta: { casa: 'sala' } }
    const base = mapaBase(TRAVADA)
    const antes: MapData = { ...base, walls: [...PAREDES, divisoria], tokens: [], stairs: [], drawings: [], pins: [], props: [mesa] }
    await abre(antes)
    arrasta({ x: 180, y: 180 }, { x: 720, y: 660 })
    ponteiro('pointerup', { x: 720, y: 660 })
    expect(s().selection).toEqual([])
    tecla('ArrowRight')
    tecla('Delete')
    expect(s().map).toBe(antes)

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'a', ctrlKey: true, bubbles: true, cancelable: true }))
    })
    expect(s().selection).toEqual([])

    // O laço que não sai da casa pega o móvel: o cadeado é da casa, não de cada mesa.
    expect(selecaoDoLacoNoPiso(antes, 0, { x1: 270, y1: 300, x2: 430, y2: 540 })).toEqual([{ kind: 'prop', id: 'mesa' }])

    // Agrupados com a casa, o clique num móvel não leva o miolo; sem ela no grupo, o grupo vai inteiro.
    const mesa2: Prop = { ...mesa, id: 'mesa2', x: 544 }
    act(() => useMapStore.setState({ map: { ...antes, props: [mesa, mesa2] }, selection: [{ kind: 'region', id: 'sala' }, { kind: 'prop', id: 'mesa' }, { kind: 'prop', id: 'mesa2' }] }))
    act(() => void s().groupSelected())
    act(() => s().setSelection([]))
    ponteiro('pointerdown', mesa)
    ponteiro('pointerup', mesa)
    expect(s().selection).toEqual([{ kind: 'prop', id: 'mesa' }])
    act(() => void s().ungroupSelected())
    act(() => s().setSelection([{ kind: 'prop', id: 'mesa' }, { kind: 'prop', id: 'mesa2' }]))
    act(() => void s().groupSelected())
    act(() => s().setSelection([]))
    ponteiro('pointerdown', mesa)
    ponteiro('pointerup', mesa)
    expect(s().selection).toEqual([{ kind: 'prop', id: 'mesa' }, { kind: 'prop', id: 'mesa2' }])
  })
})

describe('o item travado na borracha (23/12/2026)', () => {
  const NO_CHAO: Ponto = { x: 400, y: 450 }
  const TRAVADA: Prop = { ...criarMovel('mesa', NO_CHAO, GRADE, 'travada'), locked: true }
  const avisos = (): string[] => useToastStore.getState().toasts.map((t) => t.text)
  const UM_FICOU = '1 item travado ficou. Destrave para apagar.'

  async function abreABorracha(map: MapData): Promise<void> {
    await abre(map)
    act(() => {
      useToastStore.setState({ toasts: [] })
      useMapStore.setState({ activeTool: 'eraser', eraseMode: 'objeto' })
    })
  }
  const apaga = (ponto: Ponto): void => {
    ponteiro('pointerdown', ponto)
    ponteiro('pointerup', ponto)
  }

  it('o móvel travado segura a sala embaixo dele, no clique e no arrasto, com um aviso por gesto; o solto por cima sai', async () => {
    const antes: MapData = { ...mapaBase(), props: [TRAVADA] }
    await abreABorracha(antes)
    for (const modo of ['objeto', 'parte'] as const) {
      act(() => {
        useToastStore.setState({ toasts: [] })
        useMapStore.setState({ eraseMode: modo })
      })
      apaga(NO_CHAO)
      expect(s().map, `o clique, no modo ${modo}`).toBe(antes)
      expect(avisos()).toEqual([UM_FICOU])

      // No arrasto, o aviso dispensado não volta até soltar.
      act(() => useToastStore.setState({ toasts: [] }))
      arrasta({ x: NO_CHAO.x - 12, y: NO_CHAO.y }, NO_CHAO, 3)
      expect(avisos()).toEqual([UM_FICOU])
      act(() => useToastStore.setState({ toasts: [] }))
      ponteiro('pointermove', { x: NO_CHAO.x + 8, y: NO_CHAO.y })
      ponteiro('pointerup', { x: NO_CHAO.x + 8, y: NO_CHAO.y })
      expect(s().map, `o arrasto, no modo ${modo}`).toBe(antes)
      expect(avisos()).toEqual([])
    }

    act(() => useMapStore.setState({ map: { ...antes, props: [TRAVADA, criarMovel('mesa', NO_CHAO, GRADE, 'solta')] }, eraseMode: 'objeto' }))
    apaga(NO_CHAO)
    expect(s().map.props).toEqual([TRAVADA])
    expect(s().map.regions).toEqual([SALA])
    expect(avisos()).toEqual([])
  })

  it('a ficha, a parede, a escada e o texto travados também; dois num gesto só somam no mesmo aviso, e o que está por cima deles na tela sai', async () => {
    const naSala: Token = { ...GUARDA, x: 320, y: 320, locked: true }
    const divisoria: Wall = { ...SOLTA, id: 'divisoria', x1: 420, y1: 320, x2: 420, y2: 400, locked: true }
    const degraus: Stair = { ...ESCADA, segments: [{ x1: 540, y1: 330, x2: 540, y2: 400 }], locked: true }
    const placa: Drawing = { id: 'placa', kind: 'text', x: 300, y: 500, text: 'Cripta', color: '#ffffff', fontSize: 24, locked: true }
    const antes: MapData = { ...mapaBase(), tokens: [naSala], walls: [...PAREDES, divisoria], stairs: [degraus], drawings: [placa] }
    await abreABorracha(antes)
    for (const ponto of [naSala, { x: 420, y: 360 }, { x: 540, y: 365 }, { x: 312, y: 508 }]) {
      act(() => useToastStore.setState({ toasts: [] }))
      apaga(ponto)
      expect(s().map).toBe(antes)
      expect(avisos()).toEqual([UM_FICOU])
    }
    act(() => useToastStore.setState({ toasts: [] }))
    ponteiro('pointerdown', naSala)
    ponteiro('pointermove', { x: 420, y: 360 })
    ponteiro('pointerup', { x: 420, y: 360 })
    expect(s().map).toBe(antes)
    expect(avisos()).toEqual(['2 itens travados ficaram. Destrave para apagar.'])

    // A escada solta fica por cima da parede travada, e a copa da árvore, por cima da mesa travada.
    const arvore: Carimbo = { id: 'arvore', tipo: 'carvalho', x: 1120, y: 480, tamanho: 256, giro: 0 }
    const debaixoDaCopa: Prop = { ...TRAVADA, x: 1120, y: 400 }
    const porCima: MapData = {
      ...mapaBase(),
      walls: [...PAREDES, { ...SOLTA, x1: 800, y1: 640, x2: 1000, y2: 640, locked: true }],
      props: [debaixoDaCopa],
      drawings: [],
      carimbos: [arvore],
      coberturas: { copa: { ligada: true, forca: 100, clareira: 3 } },
    }
    act(() => {
      useToastStore.setState({ toasts: [] })
      useMapStore.setState({ map: porCima })
    })
    apaga({ x: 896, y: 640 })
    expect(s().map.stairs).toEqual([])
    apaga(debaixoDaCopa)
    expect(s().map.carimbos ?? []).toEqual([])
    expect(s().map.props).toEqual([debaixoDaCopa])
    expect(avisos()).toEqual([])
  })
})
