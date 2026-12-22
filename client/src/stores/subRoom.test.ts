import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import type { MapData } from '../types/map'
import * as mapFactory from '../lib/mapFactory'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { moveAreaSelection } from '../lib/areaSelection'
import { placeNewRoom } from '../lib/roomNesting'
import { EMPTY_SELECTION, selectionOfItem } from '../lib/selectionModel'

/** Casa 0..640 com quarto no canto (topo e esquerda sobre a casa) e armário dentro do quarto, com porta no quarto. */
function houseMap(): MapData {
  let map = mapFactory.createEmptyMap('m', 'M', 30, 20, 64)
  const casa = buildRoomFromDraft('casa', ['c0', 'c1', 'c2', 'c3'], { x: 0, y: 0 }, { x: 640, y: 640 }, '#445566')
  map = mapFactory.addRoom(map, casa.region, casa.walls)
  const outra = buildRoomFromDraft('outra', ['o0', 'o1', 'o2', 'o3'], { x: 1000, y: 0 }, { x: 1200, y: 200 })
  map = mapFactory.addRoom(map, outra.region, outra.walls)
  const quartoDraft = buildRoomFromDraft('quarto', ['q0', 'q1', 'q2', 'q3'], { x: 0, y: 0 }, { x: 320, y: 320 })
  const quarto = placeNewRoom(map.regions, map.walls, quartoDraft, null)
  map = mapFactory.addRoom(map, quarto.region, quarto.walls)
  map = { ...map, walls: map.walls.map((w) => (w.id === 'q1' ? { ...w, door: { open: false, locked: false, kind: 'normal' } } : w)) }
  const armarioDraft = buildRoomFromDraft('armario', ['a0', 'a1', 'a2', 'a3'], { x: 64, y: 64 }, { x: 128, y: 128 })
  const armario = placeNewRoom(map.regions, map.walls, armarioDraft, null)
  return mapFactory.addRoom(map, armario.region, armario.walls)
}

describe('mapFactory com sub-salas', () => {
  it('addRoom põe a filha logo depois da subárvore da mãe, e ela herda a cor', () => {
    const map = houseMap()
    expect(map.regions.map((r) => r.id)).toEqual(['casa', 'quarto', 'armario', 'outra'])
    expect(map.regions.find((r) => r.id === 'quarto')?.fillColor).toBe('#445566')
    // Topo e esquerda do quarto estão sobre a casa: só 2 paredes próprias.
    expect(map.walls.filter((w) => w.regionId === 'quarto').map((w) => w.id)).toEqual(['q1', 'q2'])
  })

  it('moveRegion da casa move quarto, armário e as paredes (com a porta); não mexe na outra', () => {
    const map = houseMap()
    const moved = mapFactory.moveRegion(map, 'casa', 64, 32)
    for (const id of ['casa', 'quarto', 'armario']) {
      const before = map.regions.find((r) => r.id === id)?.points[0]
      expect(moved.regions.find((r) => r.id === id)?.points[0]).toEqual({ x: (before?.x ?? 0) + 64, y: (before?.y ?? 0) + 32 })
    }
    expect(moved.walls.find((w) => w.id === 'q1')).toMatchObject({ x1: 320 + 64, y1: 32, door: { kind: 'normal' } })
    expect(moved.regions.find((r) => r.id === 'outra')).toBe(map.regions.find((r) => r.id === 'outra'))
  })

  it('moveRegion do quarto não move a casa', () => {
    const moved = mapFactory.moveRegion(houseMap(), 'quarto', 10, 0)
    expect(moved.regions.find((r) => r.id === 'casa')?.points[0]).toEqual({ x: 0, y: 0 })
    expect(moved.regions.find((r) => r.id === 'armario')?.points[0]).toEqual({ x: 74, y: 64 })
  })

  it('removeRegion da casa apaga a subárvore e as paredes vinculadas', () => {
    const removed = mapFactory.removeRegion(houseMap(), 'casa')
    expect(removed.regions.map((r) => r.id)).toEqual(['outra'])
    expect(removed.walls.every((w) => w.regionId === 'outra')).toBe(true)
  })

  it('mover por área com casa e quarto selecionados não move o quarto duas vezes', () => {
    const map = houseMap()
    const moved = moveAreaSelection(
      map,
      { tokens: [], walls: ['q1', 'c0'], lights: [], regions: ['quarto', 'casa'], stairs: [], props: [], drawings: [], floor: [] } as never,
      8,
      0,
    )
    expect(moved.regions.find((r) => r.id === 'quarto')?.points[0]).toEqual({ x: 8, y: 0 })
    expect(moved.regions.find((r) => r.id === 'armario')?.points[0]).toEqual({ x: 72, y: 64 })
    expect(moved.walls.find((w) => w.id === 'q1')?.x1).toBe(328)
    expect(moved.walls.find((w) => w.id === 'c0')?.x1).toBe(8)
  })
})

describe('mapStore com sub-salas', () => {
  beforeEach(() => {
    useMapStore.setState({ map: houseMap(), past: [], future: [], selection: EMPTY_SELECTION, activeTool: 'select', pendingParentRoomId: null })
  })

  it('apagar a casa selecionada apaga tudo e um Ctrl+Z traz tudo de volta', () => {
    const before = useMapStore.getState().map
    useMapStore.getState().setSelection(selectionOfItem({ kind: 'region', id: 'casa' }))
    useMapStore.getState().removeSelected()
    expect(useMapStore.getState().map.regions.map((r) => r.id)).toEqual(['outra'])
    expect(useMapStore.getState().past).toHaveLength(1)
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toBe(before)
  })

  it('mover a casa é uma entrada de histórico e Ctrl+Z volta as filhas', () => {
    const before = useMapStore.getState().map
    useMapStore.getState().moveRegion('casa', 64, 0)
    expect(useMapStore.getState().map.regions.find((r) => r.id === 'armario')?.points[0]).toEqual({ x: 128, y: 64 })
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toBe(before)
  })

  it('Ctrl+D na casa copia casa, quarto e armário com paredes, porta e hierarquia nova', () => {
    const before = useMapStore.getState().map
    useMapStore.getState().setSelection(selectionOfItem({ kind: 'region', id: 'casa' }))
    useMapStore.getState().duplicateSelected()
    const { map, selection } = useMapStore.getState()
    // casa, quarto, armário, outra + cópia de casa, quarto e armário.
    expect(map.regions).toHaveLength(7)
    const copyId = selection[0]?.id
    const copies = map.regions.slice(4)
    const copyCasa = copies.find((r) => r.id === copyId)
    const copyQuarto = copies.find((r) => r.parentId === copyId)
    const copyArmario = copies.find((r) => r.parentId === copyQuarto?.id)
    // Sala na seleção: a cópia vai para a direita pela largura (640) + 1 célula, sem descer.
    expect(copyCasa?.points[0]).toEqual({ x: 704, y: 0 })
    expect(copyQuarto?.room?.name).toBe(before.regions[1].room?.name)
    expect(copyArmario?.points[0]).toEqual({ x: 768, y: 64 })
    expect(map.walls.filter((w) => w.regionId === copyQuarto?.id)).toHaveLength(2)
    expect(map.walls.find((w) => w.regionId === copyQuarto?.id && w.regionEdgeIndex === 1)?.door).toEqual({ open: false, locked: false, kind: 'normal' })
    expect(useMapStore.getState().past).toHaveLength(1)
    useMapStore.getState().undo()
    expect(useMapStore.getState().map).toBe(before)
  })

  it('Ctrl+D com casa e quarto selecionados não copia o quarto duas vezes', () => {
    useMapStore.getState().setSelection([{ kind: 'region', id: 'casa' }, { kind: 'region', id: 'quarto' }])
    useMapStore.getState().duplicateSelected()
    expect(useMapStore.getState().map.regions).toHaveLength(7)
  })

  it('Alt+arrastar (insertClonedEntityLive) leva as filhas', () => {
    const casa = useMapStore.getState().map.regions[0]
    useMapStore.getState().insertClonedEntityLive({ kind: 'region', entity: { ...casa, id: 'casa-copia' } }, 'casa')
    const { map } = useMapStore.getState()
    expect(map.regions.filter((r) => r.parentId === 'casa-copia')).toHaveLength(1)
    expect(map.walls.filter((w) => w.regionId === 'casa-copia')).toHaveLength(4)
  })

  it('Ctrl+D de algo que não é Sala continua deslocando 1 célula nos dois eixos', () => {
    useMapStore.getState().addLight({ id: 'luz', x: 100, y: 100, radius: 50, color: '#fff', intensity: 1 })
    useMapStore.getState().setSelection(selectionOfItem({ kind: 'light', id: 'luz' }))
    useMapStore.getState().duplicateSelected()
    const copy = useMapStore.getState().map.lights.find((l) => l.id !== 'luz')
    expect(copy).toMatchObject({ x: 164, y: 164 })
  })

  it('porta na parede da Casa: mover leva a porta, Ctrl+D copia a porta e apagar não deixa pedaço solto', () => {
    useMapStore.getState().addDoorOnWall('c2', { x: 320, y: 640 }, 'normal')
    const doorOf = (regionId: string | undefined) =>
      useMapStore.getState().map.walls.find((w) => w.regionId === regionId && w.door !== null && w.regionEdgeIndex === 2)
    const door = doorOf('casa')
    expect(door).toMatchObject({ x1: 336, x2: 304, y1: 640 })

    useMapStore.getState().moveRegion('casa', 0, 64)
    expect(useMapStore.getState().map.walls.filter((w) => w.y1 === 640 && w.y2 === 640)).toHaveLength(0)
    expect(doorOf('casa')).toMatchObject({ x1: 336, x2: 304, y1: 704, y2: 704 })

    useMapStore.getState().setSelection(selectionOfItem({ kind: 'region', id: 'casa' }))
    useMapStore.getState().duplicateSelected()
    const copyId = useMapStore.getState().selection[0]?.id
    expect(doorOf(copyId)).toMatchObject({ x1: 336 + 704, y1: 704 })

    useMapStore.getState().removeRegion('casa')
    expect(useMapStore.getState().map.walls.filter((w) => w.regionId === undefined)).toHaveLength(0)
  })

  it('largura no painel mantém a porta na mesma posição proporcional da parede', () => {
    useMapStore.getState().addDoorOnWall('c2', { x: 160, y: 640 }, 'normal')
    useMapStore.getState().resizeRoomDimensions('casa', 1280, 640)
    const door = useMapStore.getState().map.walls.find((w) => w.regionId === 'casa' && w.door !== null)
    // Centro a 1/4 da aresta de baixo (que corre da direita para a esquerda) e porta com o dobro do tamanho.
    expect(door).toMatchObject({ y1: 640, y2: 640 })
    expect(((door?.x1 ?? 0) + (door?.x2 ?? 0)) / 2).toBeCloseTo(320)
    expect(Math.abs((door?.x1 ?? 0) - (door?.x2 ?? 0))).toBeCloseTo(64)
  })

  it('mover o quarto para fora da casa vira sala de topo; mover a outra para dentro vira filha, sem trocar a cor', () => {
    useMapStore.getState().moveRegion('quarto', 1400, 0)
    let regions = useMapStore.getState().map.regions
    expect(regions.find((r) => r.id === 'quarto')?.parentId).toBeUndefined()
    // O armário andou junto e continua filho do quarto.
    expect(regions.find((r) => r.id === 'armario')?.parentId).toBe('quarto')
    // Topo e esquerda do quarto não tinham parede (estavam sobre a casa): fora dela, ganham.
    const quartoEdges = useMapStore.getState().map.walls.filter((w) => w.regionId === 'quarto').map((w) => w.regionEdgeIndex)
    expect([...new Set(quartoEdges)].sort()).toEqual([0, 1, 2, 3])
    expect(useMapStore.getState().map.walls.find((w) => w.regionId === 'quarto' && w.regionEdgeIndex === 0)).toMatchObject({ x1: 1400, y1: 0, x2: 1720, y2: 0 })
    expect(useMapStore.getState().past).toHaveLength(1)

    useMapStore.getState().moveRegion('outra', -800, 300)
    regions = useMapStore.getState().map.regions
    const outra = regions.find((r) => r.id === 'outra')
    expect(outra?.parentId).toBe('casa')
    // A cor com que ela nasceu (padrão de buildRoomFromDraft), não a da mãe.
    expect(outra?.fillColor).toBe('#3a7ad0')
    expect(regions.map((r) => r.id)).toEqual(['casa', 'outra', 'quarto', 'armario'])
  })

  it('seta do teclado (moveSelectionBy) também recalcula a mãe', () => {
    useMapStore.getState().setSelection(selectionOfItem({ kind: 'region', id: 'quarto' }))
    useMapStore.getState().moveSelectionBy(1400, 0)
    expect(useMapStore.getState().map.regions.find((r) => r.id === 'quarto')?.parentId).toBeUndefined()
  })

  it('reparentAfterMoveLive sem mudança não troca o mapa (commitDragHistory não grava entrada vazia)', () => {
    const before = useMapStore.getState().map
    useMapStore.getState().reparentAfterMoveLive(before, ['quarto', 'casa'])
    expect(useMapStore.getState().map).toBe(before)
    expect(mapFactory.reparentRoom(before, 'nao-existe')).toBe(before)
  })

  it('pendente de "Criar sala dentro" some ao trocar para ferramenta que não cria Sala', () => {
    useMapStore.getState().setActiveTool('room')
    useMapStore.getState().setPendingParentRoom('casa')
    useMapStore.getState().setActiveTool('roomCircle')
    expect(useMapStore.getState().pendingParentRoomId).toBe('casa')
    useMapStore.getState().setActiveTool('wall')
    expect(useMapStore.getState().pendingParentRoomId).toBeNull()
  })
})

/**
 * PRÉDIO DE DOIS PISOS: a Sala de fora é do MESMO piso. O 1º piso repete a planta do térreo, e a conta de x/y achava a
 * casa de baixo em volta do quarto de cima: mover a casa o levava, e apagá-la o apagava sem aviso.
 */
describe('sub-salas em prédio de dois pisos', () => {
  const s = () => useMapStore.getState()
  const sala = (id: string) => s().map.regions.find((r) => r.id === id)
  const abrir = (map: MapData, pisoAtivo: number) =>
    useMapStore.setState({ map, past: [], future: [], selection: EMPTY_SELECTION, activeTool: 'select', pendingParentRoomId: null, pisoAtivo })
  afterEach(() => useMapStore.setState({ pisoAtivo: 0 }))

  it('arrastar a sala do 1º piso por cima da casa do térreo não a prende: apagar a casa não a leva', () => {
    const base = houseMap()
    abrir({ ...base, regions: base.regions.map((r) => (r.id === 'outra' ? { ...r, piso: 1 } : r)), walls: base.walls.map((w) => (w.regionId === 'outra' ? { ...w, piso: 1 } : w)) }, 1)
    const antes = s().map
    s().moveRegionLive('outra', -800, 300)
    s().reparentAfterMoveLive(antes, ['outra'])
    expect(sala('outra')?.parentId).toBeUndefined()

    s().setPisoAtivo(0)
    s().setSelection(selectionOfItem({ kind: 'region', id: 'casa' }))
    s().removeSelected()
    expect(s().map.regions.map((r) => r.id)).toEqual(['outra'])
    expect(s().map.walls.map((w) => w.id).sort()).toEqual(['o0', 'o1', 'o2', 'o3'])
  })

  it('"Levar ao piso" de um cômodo o solta da casa que ficou, fechado dos quatro lados; o que vai dentro dele continua dentro', () => {
    abrir(houseMap(), 0)
    s().setSelection(selectionOfItem({ kind: 'region', id: 'quarto' }))
    s().moverSelecaoAoPiso(1)
    expect(sala('quarto')).toMatchObject({ piso: 1 })
    expect(sala('quarto')?.parentId).toBeUndefined()
    expect(sala('armario')).toMatchObject({ piso: 1, parentId: 'quarto' })
    // Topo e esquerda usavam a parede da casa, que ficou no térreo: nascem no piso do quarto.
    const doQuarto = s().map.walls.filter((w) => w.regionId === 'quarto')
    expect([...new Set(doQuarto.map((w) => w.regionEdgeIndex))].sort()).toEqual([0, 1, 2, 3])
    expect(doQuarto.every((w) => w.piso === 1)).toBe(true)

    s().setPisoAtivo(0)
    s().setSelection(selectionOfItem({ kind: 'region', id: 'casa' }))
    s().removeSelected()
    expect(s().map.regions.map((r) => r.id).sort()).toEqual(['armario', 'outra', 'quarto'])
    expect(s().map.walls.filter((w) => w.regionId === 'quarto')).toHaveLength(doQuarto.length)
  })

  it('o cômodo que sobe e desce pelo "Levar ao piso" volta a ser da casa: ela o leva junto de novo', () => {
    abrir(houseMap(), 0)
    s().setSelection(selectionOfItem({ kind: 'region', id: 'quarto' }))
    s().moverSelecaoAoPiso(1)
    s().moverSelecaoAoPiso(0)
    expect(sala('quarto')?.parentId).toBe('casa')
    expect(s().map.regions.map((r) => r.id)).toEqual(['casa', 'quarto', 'armario', 'outra'])

    s().moveRegion('casa', 64, 0)
    expect(sala('quarto')?.points[0]).toEqual({ x: 64, y: 0 })
    expect(sala('armario')?.points[0]).toEqual({ x: 128, y: 64 })
  })

  it('a porta da casa no lado do cômodo segue livre depois de ele subir e descer, ou de sair arrastado e voltar', () => {
    abrir(mapFactory.addDoorOnWall(houseMap(), 'c0', { x: 160, y: 0 }, 32, 'normal'), 0)
    const naLinhaDaPorta = () => s().map.walls.filter((w) => (w.piso ?? 0) === 0 && w.y1 === 0 && w.y2 === 0 && w.regionId !== 'outra').map((w) => [w.regionId, w.x1, w.x2, w.door !== null])
    const antes = naLinhaDaPorta()
    expect(antes.map(([dona, , , porta]) => [dona, porta])).toEqual([['casa', false], ['casa', true], ['casa', false]])

    s().setSelection(selectionOfItem({ kind: 'region', id: 'quarto' }))
    s().moverSelecaoAoPiso(1)
    s().moverSelecaoAoPiso(0)
    expect(naLinhaDaPorta(), 'subiu e desceu').toEqual(antes)

    s().moveRegion('quarto', 1400, 0)
    s().moveRegion('quarto', -1400, 0)
    expect(naLinhaDaPorta(), 'saiu e voltou').toEqual(antes)
    expect(s().map.walls.filter((w) => w.regionId === 'quarto').map((w) => w.id), 'a porta do próprio cômodo e a parede dele').toEqual(['q1', 'q2'])

    // A parede que o mestre mexeu (grossa) é escolha dele: fica, mesmo encostada na da casa.
    s().moveRegion('quarto', 1400, 0)
    useMapStore.setState((e) => ({ map: { ...e.map, walls: e.map.walls.map((w) => (w.regionId === 'quarto' && w.regionEdgeIndex === 3 ? { ...w, thickness: 'thick' as const } : w)) } }))
    s().moveRegion('quarto', -1400, 0)
    expect(s().map.walls.filter((w) => w.regionId === 'quarto').map((w) => w.regionEdgeIndex)).toEqual([1, 2, 3])
  })

  it('colar no andar de cima um cômodo copiado do térreo: a Sala de fora é a do andar em que ele cai, não a casa de baixo', () => {
    const base = houseMap()
    const andar = buildRoomFromDraft('andar', ['p0', 'p1', 'p2', 'p3'], { x: 0, y: 0 }, { x: 640, y: 640 })
    abrir(mapFactory.addRoom(base, { ...andar.region, piso: 1 }, andar.walls.map((w) => ({ ...w, piso: 1 }))), 0)
    const colarNoPiso = (piso: number) => {
      s().setPisoAtivo(piso)
      expect(s().pasteClipboardAt({ x: 160, y: 160 })).toBe(true)
      const id = s().selection[0].id
      const lados = s().map.walls.filter((w) => w.regionId === id)
      expect(lados.every((w) => w.piso === piso)).toBe(true)
      return { sala: sala(id), lados: [...new Set(lados.map((w) => w.regionEdgeIndex))].sort() }
    }
    s().setSelection(selectionOfItem({ kind: 'region', id: 'quarto' }))
    s().copySelected()
    // No 1º piso há uma sala em volta, com parede no topo e à esquerda do cômodo; no 2º, nada.
    const noPrimeiro = colarNoPiso(1)
    expect([noPrimeiro.sala?.piso, noPrimeiro.sala?.parentId, noPrimeiro.lados]).toEqual([1, 'andar', [1, 2]])
    const noSegundo = colarNoPiso(2)
    expect([noSegundo.sala?.piso, noSegundo.sala?.parentId, noSegundo.lados]).toEqual([2, undefined, [0, 1, 2, 3]])
  })

  it('mapa antigo, com o quarto de cima gravado preso à casa do térreo: arrastar e duplicar a casa não mexem no andar de cima', () => {
    const base = houseMap()
    const deCima = new Set(['quarto', 'armario'])
    abrir({
      ...base,
      regions: base.regions.map((r) => (deCima.has(r.id) ? { ...r, piso: 1 } : r)),
      walls: base.walls.map((w) => (deCima.has(w.regionId ?? '') ? { ...w, piso: 1 } : w)),
    }, 0)
    const antes = s().map
    const noAndar = (map: MapData, piso: number) => ({ salas: map.regions.filter((r) => (r.piso ?? 0) === piso), paredes: map.walls.filter((w) => (w.piso ?? 0) === piso) })
    expect(noAndar(antes, 1).salas.map((r) => r.parentId)).toEqual(['casa', 'quarto'])

    s().moveRegionLive('casa', 64, 0)
    s().reparentAfterMoveLive(antes, ['casa'])
    expect(sala('casa')?.points[0]).toEqual({ x: 64, y: 0 })
    expect(noAndar(s().map, 1)).toEqual(noAndar(antes, 1))

    s().setSelection(selectionOfItem({ kind: 'region', id: 'casa' }))
    s().duplicateSelected()
    expect(noAndar(s().map, 1)).toEqual(noAndar(antes, 1))
    // Entrou a cópia da casa, com as quatro paredes dela, e nenhum quarto do andar de cima caiu no térreo.
    expect(noAndar(s().map, 0).salas).toHaveLength(3)
    expect(noAndar(s().map, 0).paredes).toHaveLength(12)
  })
})
