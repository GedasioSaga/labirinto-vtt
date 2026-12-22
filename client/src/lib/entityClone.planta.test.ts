/**
 * A PLANTA DA CASA NA CÓPIA (Cidade viva, parte 5, P0; `docs/planos/cidade-viva/PARTE-5-PLANTA.md` §5 e volta 2,
 * item 5). A marca nunca aponta para a casa ORIGINAL: o "Tirar a planta" dela não leva a cópia. A parede e o móvel
 * copiados sozinhos saem sem marca (são do dono); a casa copiada leva a planta inteira, com a marca na casa nova
 * (22/12/2026, bug 9: sem isso o Ctrl+X e Ctrl+V devolviam a casa vazia). A cópia da cena inteira faz o mesmo; a marca
 * de uma casa que não está no mapa não volta.
 */
import { describe, expect, it } from 'vitest'
import { useMapStore } from '../stores/mapStore'
import { cloneSceneMap } from './entityClone'
import { createEmptyMap } from './mapFactory'
import { EMPTY_SELECTION, selectionFromItems } from './selectionModel'
import type { MapData, Prop, Region, Wall } from '../types/map'

function sala(id: string, x: number, y: number, w: number, h: number, extra: Partial<Region> = {}): Region {
  return {
    id,
    points: [{ x, y }, { x: x + w, y }, { x: x + w, y: y + h }, { x, y: y + h }],
    tag: '',
    fillColor: '#5a4a3a',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'rect', name: id },
    ...extra,
  }
}

const PLANTA_DA_CASA: NonNullable<Region['planta']> = { tipo: 'familia', estrategia: 'hallCentral', vez: 1, comodos: [{ ancora: 0, uso: 'hall' }, { ancora: 9, uso: 'quarto' }] }

function parede(id: string, y1: number, y2: number, casa: string, porta: boolean): Wall {
  return { id, x1: 300, y1, x2: 300, y2, blocksLight: true, blocksMove: true, door: porta ? { open: false, locked: false, kind: 'normal' } : null, wallKind: 'interior', planta: { casa, assinatura: `ass-${id}` } }
}

const CAMA: Prop = { id: 'cama', src: '', x: 350, y: 250, width: 50, height: 100, linkedMapPath: null, mobilia: 'catre', planta: { casa: 'casa' } }

/** O quarteirão (sala) com a casa dentro (sub-sala, com a planta), a divisória com a porta, a cama e uma parede marcada de uma casa que não existe mais. */
function vila(): MapData {
  return {
    ...createEmptyMap('map_vila', 'Vila', 40, 20, 50),
    regions: [sala('quarteirao', 50, 50, 900, 600), sala('casa', 100, 100, 500, 400, { parentId: 'quarteirao', planta: PLANTA_DA_CASA })],
    walls: [parede('div', 100, 250, 'casa', false), parede('porta', 250, 300, 'casa', true), { ...parede('orfa', 550, 600, 'sumiu', false), x1: 700, x2: 700 }],
    props: [CAMA],
  }
}

const ORIGINAIS = new Set(['quarteirao', 'casa', 'div', 'porta', 'orfa', 'cama'])

/** As marcas das peças que nasceram agora (as que não são as originais). */
function marcasDasCopias(map: MapData): unknown[] {
  return [...map.regions, ...map.walls, ...map.props].filter((p) => !ORIGINAIS.has(p.id)).map((p) => p.planta)
}

function marcasDasOriginais(map: MapData): unknown[] {
  return [...map.regions, ...map.walls, ...map.props].filter((p) => ORIGINAIS.has(p.id)).map((p) => p.planta)
}

describe('a planta da casa na cópia', () => {
  it('a peça copiada sozinha sai sem marca; a casa copiada e a cópia da cena inteira levam a planta para a casa nova', () => {
    const marcasDeAntes = marcasDasOriginais(vila())
    useMapStore.setState({ map: vila(), past: [], future: [], selection: EMPTY_SELECTION, activeTool: 'select', clipboard: null })

    // Ctrl+C e Ctrl+V da divisória com a porta e da cama, sem a casa.
    const store = () => useMapStore.getState()
    store().setSelection(selectionFromItems([{ kind: 'wall', id: 'div' }, { kind: 'wall', id: 'porta' }, { kind: 'prop', id: 'cama' }]))
    expect(store().copySelected()).toBe(true)
    expect(store().pasteClipboardAt({ x: 1400, y: 300 })).toBe(true)
    const colada = marcasDasCopias(store().map)
    expect(colada, 'colar: as 2 paredes e a cama nascem sem marca').toEqual([undefined, undefined, undefined])

    // Duplicar o quarteirão leva a casa de dentro (sub-sala) com a planta, as 2 paredes e a cama, todas da casa nova.
    store().setSelection(selectionFromItems([{ kind: 'region', id: 'quarteirao' }]))
    store().duplicateSelected()
    const novaCasa = store().map.regions.find((r) => r.planta !== undefined && r.id !== 'casa')
    expect(novaCasa?.planta, 'duplicar: a planta da casa de dentro vem igual').toEqual(PLANTA_DA_CASA)
    expect(marcasDasCopias(store().map).filter((m) => m !== undefined && m !== novaCasa?.planta), 'duplicar: as peças são da casa nova').toEqual([
      { casa: novaCasa?.id, assinatura: 'ass-div' },
      { casa: novaCasa?.id, assinatura: 'ass-porta' },
      { casa: novaCasa?.id },
    ])
    expect(marcasDasOriginais(store().map), 'as originais continuam marcadas').toEqual(marcasDeAntes)

    // A cópia da cena inteira: a planta da sala fica, as paredes e a cama apontam para a casa nova, a órfã sai solta.
    const original = vila()
    const copia = cloneSceneMap(original, 'map_copia', 'Vila (cópia)', new Set())
    const casaNova = copia.regions.find((r) => r.planta !== undefined)
    expect(casaNova?.planta, 'a planta da sala vem igual').toEqual(PLANTA_DA_CASA)
    expect(casaNova?.id).not.toBe('casa')
    expect(copia.walls.map((w) => w.planta), 'as paredes de dentro com a casa nova e a mesma assinatura; a órfã solta').toEqual([
      { casa: casaNova?.id, assinatura: 'ass-div' },
      { casa: casaNova?.id, assinatura: 'ass-porta' },
      undefined,
    ])
    expect(copia.props.map((p) => p.planta), 'a cama com a casa nova').toEqual([{ casa: casaNova?.id }])
    expect(original, 'a cena de origem não muda').toEqual(vila())
  })
})
