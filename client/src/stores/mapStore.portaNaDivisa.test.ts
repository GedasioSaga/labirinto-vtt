import { beforeEach, describe, expect, it } from 'vitest'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { addRoom, createEmptyMap } from '../lib/mapFactory'
import { findSelectableAt } from '../lib/selectionHitTest'
import { useMapStore } from './mapStore'

/**
 * No mapa do mestre: duas salas coladas em x = 512 e a ferramenta Porta clicada na divisa. O arrasto passa pela porta,
 * tirar a porta fecha as DUAS paredes, o Ctrl+Z a devolve, e o Vão da mesma ferramenta abre os dois lados.
 */
function salas() {
  const oeste = buildRoomFromDraft('oeste', ['o0', 'o1', 'o2', 'o3'], { x: 0, y: 0 }, { x: 512, y: 384 })
  const leste = buildRoomFromDraft('leste', ['l0', 'l1', 'l2', 'l3'], { x: 512, y: 0 }, { x: 1024, y: 384 })
  const map = addRoom(addRoom(createEmptyMap('m-divisa-loja', 'Divisa', 20, 10, 64), oeste.region, oeste.walls), leste.region, leste.walls)
  return { ...map, tokens: [{ id: 'heroi', characterId: null, name: 'Herói', x: 416, y: 160, size: 1, image: null }] }
}

/** Arrasta o herói para a outra sala e o devolve ao começo; diz se ele passou. */
function passa(): boolean {
  const { map } = useMapStore.getState()
  useMapStore.getState().moveToken('heroi', 608, 160)
  const passou = useMapStore.getState().map.tokens[0]?.x === 608
  useMapStore.setState({ map })
  return passou
}

describe('mapStore: a porta na divisa de duas salas', () => {
  beforeEach(() => {
    useMapStore.setState({ map: salas(), selection: [], past: [], future: [] })
  })

  it('a porta deixa o arrasto passar; trancada segura; tirar a porta fecha as duas paredes e o desfazer a traz de volta', () => {
    const s = () => useMapStore.getState()
    const porta = () => s().map.walls.find((w) => w.door !== null)?.id ?? ''
    expect(passa()).toBe(false)
    s().addDoorOnWall('o1', { x: 512, y: 160 }, 'normal')
    expect(passa()).toBe(true)
    // O clique no vão pega a porta, e não a parede da outra sala que corre por baixo; ao lado dela, a parede.
    expect(findSelectableAt(s().map, { x: 512, y: 160 })).toMatchObject({ kind: 'wall', id: porta() })
    expect(findSelectableAt(s().map, { x: 512, y: 320 })?.id).not.toBe(porta())
    s().setDoorLocked(porta(), true)
    expect(passa()).toBe(false)
    s().setDoorLocked(porta(), false)
    s().tirarPorta(porta())
    expect(passa()).toBe(false)
    s().undo()
    expect(passa()).toBe(true)
    // O mapa que vai ao arquivo segue com a parede da outra sala inteira: nada foi regravado.
    expect(s().map.walls.find((w) => w.id === 'l3')).toMatchObject({ y1: 384, y2: 0 })
    s().tirarPorta(porta())
    s().addOpeningOnWall(s().map.walls.find((w) => w.regionId === 'oeste' && w.regionEdgeIndex === 1)?.id ?? '', { x: 512, y: 160 })
    expect(passa()).toBe(true)
  })
})
