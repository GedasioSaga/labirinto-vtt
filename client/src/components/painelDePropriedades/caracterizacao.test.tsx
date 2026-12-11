import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { EMPTY_SELECTION } from '../../lib/selectionModel'
import { relevantPropertyGroups } from '../../lib/toolProperties'
import { useFerramentaDaAgua } from '../../stores/ferramentaDaAgua'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import type { Agua, FloorPiece, Region, Stair, Token, Wall } from '../../types/map'
import { PropertiesPanel, type PisosWiring } from '../PropertiesPanel'
import { propsDoPainel, type PainelProps } from '../propertiesPanelTestProps'
import type { SelectionSummary } from '../SelectionControls'

/*
 * CARACTERIZAÇÃO DO PAINEL (Fase 3 da arrumação, docs/planos/arrumacao-2026-12):
 * o HTML que o `PropertiesPanel` desenha hoje, gravado ANTES de partir o
 * arquivo, em cada caminho grande do corpo (nada, ferramenta com camadas,
 * ficha, sala, porta, parede, pino, escada com pisos, vários, água da
 * ferramenta, "+ Token" aberto). Partir o arquivo não pode mudar uma linha.
 * Os ids do `useId` dependem do lugar na árvore: viram `id-N` na ordem em que
 * aparecem, e o laço rótulo-campo continua provado.
 */

const SALA: Region = {
  id: 'salao',
  points: [{ x: 0, y: 0 }, { x: 256, y: 0 }, { x: 256, y: 256 }, { x: 0, y: 256 }],
  tag: '',
  fillColor: '#8a6a5a',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Salao' },
}
const GUARDA: Token = { id: 'guarda', characterId: null, name: 'Guarda', x: 320, y: 320, size: 1, image: null }
const PAREDE: Wall = { id: 'aresta', x1: 256, y1: 0, x2: 256, y2: 256, blocksLight: true, blocksMove: true, door: null }
const PORTA: Wall = { ...PAREDE, door: { open: false, locked: false, kind: 'normal' } }
const ESCADA: Stair = { id: 'escada-terreo', shape: 'straight', direction: 'up', segments: [{ x1: 400, y1: 300, x2: 400, y2: 180 }], stepWidth: 64 }
const LAGO: Agua = { id: 'lago', tipo: 'lago', pontos: [{ x: 0, y: 0 }, { x: 400, y: 0 }, { x: 400, y: 300 }], cor: '#2d5f8c' }
const PECA: FloorPiece = { id: 'p1', shape: { kind: 'rect', cx: 100, cy: 100, w: 64, h: 64 }, op: 'add', modifiers: {} }

const nada = (): void => {}

function selecao(summary: SelectionSummary | null): PainelProps['selection'] {
  return { selection: summary, defaultTokenName: 'Token 1', onAddToken: nada, onRemoveSelected: nada }
}

const PISOS: PisosWiring = { onTokenPisoChange: nada, onStairPisosChange: nada, onStairTransicaoChange: nada, pisoAtivo: 0, onEditarPiso: nada, onLevarSelecaoAoPiso: nada }

const CAMADAS_DO_CHAO = {
  floor: [PECA],
  floorFillColor: '#888888',
  selectedPieceId: null,
  onSelect: nada,
  onToggleLock: nada,
  onColorChange: nada,
  onReorder: nada,
}

/** Os ids do React (`«r1»`, `_r_1_`, `:r1:`) viram `id-N` na ordem em que aparecem. */
function normalizarIds(html: string): string {
  const vistos = new Map<string, string>()
  return html.replace(/«[^»]+»|_r_[0-9a-z]+_|:r[0-9a-z]+:/g, (id) => {
    const ja = vistos.get(id)
    if (ja !== undefined) return ja
    const novo = `id-${vistos.size}`
    vistos.set(id, novo)
    return novo
  })
}

function limparSecoesLembradas(): void {
  for (const chave of Object.keys(window.localStorage)) {
    if (chave.startsWith('lb-')) window.localStorage.removeItem(chave)
  }
}

describe('painel de propriedades — caracterização do HTML (Fase 3)', () => {
  let container: HTMLDivElement
  let root: Root

  beforeEach(() => {
    Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
    limparSecoesLembradas()
    useLivroDoMestreStore.setState({ pagina: 'ficha', recolhido: false, novoTokenAberto: false, subFicha: null })
    useFerramentaDaAgua.setState({ escolhida: null })
    useMapStore.setState({
      map: { ...createEmptyMap('m1', 'Casa', 30, 20, 64), regions: [SALA], tokens: [GUARDA], walls: [PORTA], stairs: [ESCADA], aguas: [LAGO] },
      camera: { x: 0, y: 0, scale: 1 },
      selection: EMPTY_SELECTION,
      past: [],
      future: [],
    })
    container = document.createElement('div')
    document.body.appendChild(container)
    root = createRoot(container)
  })

  afterEach(() => {
    act(() => root.unmount())
    container.remove()
  })

  /** A página Ficha, que é onde o corpo do painel muda; as outras páginas, só no primeiro caso. */
  function html(props: PainelProps): string {
    act(() => root.render(<PropertiesPanel {...props} />))
    return normalizarIds(container.querySelector('.gr-folha[data-pagina="ficha"]')?.outerHTML ?? '')
  }

  it('Selecionar na mão e nada selecionado (o painel inteiro, com as páginas Cena, Aventura e Acervo)', () => {
    act(() => root.render(<PropertiesPanel {...propsDoPainel(null, { groups: relevantPropertyGroups('select') })} />))
    expect(normalizarIds(container.innerHTML)).toMatchSnapshot()
  })

  it('ferramenta Chão com as camadas do chão no cartão da ferramenta', () => {
    expect(html(propsDoPainel(null, { activeTool: 'floor', groups: relevantPropertyGroups('floor'), floorLayers: CAMADAS_DO_CHAO }))).toMatchSnapshot()
  })

  it('ferramenta Sala armada', () => {
    expect(html(propsDoPainel(null, { activeTool: 'room', groups: relevantPropertyGroups('room') }))).toMatchSnapshot()
  })

  it('ficha selecionada, com pisos', () => {
    expect(
      html(
        propsDoPainel(GUARDA, {
          selection: selecao({ kind: 'token', count: 1 }),
          tokenTransform: { onRotationChange: nada, onLockedChange: nada, onHiddenChange: nada, onSecretChange: nada },
          pisos: PISOS,
        }),
      ),
    ).toMatchSnapshot()
  })

  it('sala selecionada, com Avançado, Oculto, Gatilho e Perigo', () => {
    expect(
      html(
        propsDoPainel(null, {
          groups: relevantPropertyGroups('select', { region: true, regionIsRoom: true }),
          selectedRegion: SALA,
          selection: selecao({ kind: 'region', count: 1 }),
          regionStyle: { color: SALA.fillColor, onColorChange: nada, pattern: 'solid', onPatternChange: nada, strokeJoin: 'round', onStrokeJoinChange: nada, onSmoothRegion: nada },
          playerSecret: { secret: false, onSecretChange: nada },
          areaTrigger: { kind: null, revealed: false, onKindChange: nada, onRevealedChange: nada },
          perigoDaSala: <section className="lb-section" aria-label="Perigo" />,
          pisos: PISOS,
        }),
      ),
    ).toMatchSnapshot()
  })

  it('região que não é sala selecionada', () => {
    const regiao: Region = { ...SALA, id: 'mancha', room: undefined }
    expect(
      html(
        propsDoPainel(null, {
          groups: relevantPropertyGroups('select', { region: true }),
          selectedRegion: regiao,
          selection: selecao({ kind: 'region', count: 1 }),
          playerSecret: { secret: true, onSecretChange: nada },
          areaTrigger: { kind: null, revealed: false, onKindChange: nada, onRevealedChange: nada },
        }),
      ),
    ).toMatchSnapshot()
  })

  it('porta selecionada', () => {
    expect(
      html(propsDoPainel(null, { groups: relevantPropertyGroups('select', { wall: true, wallHasDoor: true }), selectedWall: PORTA, selection: selecao({ kind: 'wall', count: 1 }) })),
    ).toMatchSnapshot()
  })

  it('parede lisa selecionada', () => {
    expect(
      html(propsDoPainel(null, { groups: relevantPropertyGroups('select', { wall: true, wallHasDoor: false }), selectedWall: PAREDE, selection: selecao({ kind: 'wall', count: 1 }) })),
    ).toMatchSnapshot()
  })

  it('pino aberto', () => {
    const base = propsDoPainel(null)
    expect(
      html({
        ...base,
        groups: relevantPropertyGroups('select', { pin: true }),
        pinSelected: true,
        pin: { ...base.pin, pinId: 'aviso', description: 'Cuidado', nome: 'Aviso' },
        playerSecret: { secret: false, onSecretChange: nada },
      }),
    ).toMatchSnapshot()
  })

  it('escada selecionada, com pisos e transição', () => {
    expect(
      html(
        propsDoPainel(null, {
          groups: relevantPropertyGroups('select', { stair: true }),
          selectedStair: ESCADA,
          selection: selecao({ kind: 'stair', count: 1 }),
          playerSecret: { secret: false, onSecretChange: nada },
          pisos: PISOS,
        }),
      ),
    ).toMatchSnapshot()
  })

  it('várias fichas selecionadas', () => {
    expect(
      html(
        propsDoPainel(null, {
          groups: relevantPropertyGroups('select'),
          selection: { ...selecao({ kind: 'token', count: 3 }), secret: { state: 'mixed', count: 3, onChange: nada } },
        }),
      ),
    ).toMatchSnapshot()
  })

  it('água escolhida pela ferramenta Água', () => {
    useFerramentaDaAgua.setState({ escolhida: 'lago' })
    expect(html(propsDoPainel(null, { activeTool: 'agua', groups: relevantPropertyGroups('agua') }))).toMatchSnapshot()
  })

  it('"+ Token" aberto com uma ficha selecionada', () => {
    useLivroDoMestreStore.setState({ novoTokenAberto: true })
    expect(html(propsDoPainel(GUARDA, { selection: selecao({ kind: 'token', count: 1 }) }))).toMatchSnapshot()
  })
})
