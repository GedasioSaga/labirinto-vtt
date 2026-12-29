/** E08: diminuir o mapa não apaga nada, diz o que ficou fora, e "Trazer todos" põe de volta com o arranjo, num Ctrl+Z só. */
import { beforeEach, describe, expect, it } from 'vitest'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { createEmptyMap, setMapSize } from '../lib/mapFactory'
import { conjuntosDeFora } from '../lib/foraDoMapa/conjuntos'
import { pecasDeFora } from '../lib/foraDoMapa/fora'
import { contaDasPecas } from '../lib/foraDoMapa/textos'
import type { MapData } from '../types/map'
import { useAdventureStore } from './adventureStore'
import { trazerNoMapa } from './mapa/trazerNoMapa'
import { useMapStore } from './mapStore'
import { useToastStore } from './toastStore'

const GRADE = 50

/** Uma casa de paredes soltas no canto direito, com cama, ficha e pino; e uma ficha longe dela, que fica no mapa. */
function mapaComCasa(id = 'mapa'): MapData {
  const vazio = createEmptyMap(id, 'Vila', 40, 40, GRADE)
  const parede = (n: number, x1: number, y1: number, x2: number, y2: number) => ({ id: `w${n}`, x1, y1, x2, y2, blocksLight: true, blocksMove: true, door: null })
  return {
    ...vazio,
    walls: [parede(1, 1500, 1500, 1800, 1500), parede(2, 1800, 1500, 1800, 1700), parede(3, 1800, 1700, 1500, 1700), parede(4, 1500, 1700, 1500, 1500)],
    props: [{ id: 'cama', src: '', x: 1575, y: 1575, width: 50, height: 100, linkedMapPath: null, mobilia: 'catre' }],
    tokens: [
      { id: 'dona', characterId: null, name: 'Dona da casa', x: 1675, y: 1625, size: 1, image: null },
      { id: 'longe', characterId: null, name: 'Viajante', x: 125, y: 125, size: 1, image: null },
    ],
    pins: [{ id: 'pino', x: 1725, y: 1575, kind: 'exclamacao', description: 'Carta na mesa', image: null }],
  }
}

const lugares = (map: MapData) => ({
  parede: { x: map.walls[0].x1, y: map.walls[0].y1 },
  cama: { x: map.props[0].x, y: map.props[0].y },
  dona: { x: map.tokens[0].x, y: map.tokens[0].y },
  pino: { x: map.pins[0].x, y: map.pins[0].y },
})
/** Onde cada coisa está em relação ao canto da casa. */
const arranjo = (map: MapData) => {
  const { parede, ...resto } = lugares(map)
  return Object.values(resto).map(({ x, y }) => [x - parede.x, y - parede.y])
}
const conta = (map: MapData) => contaDasPecas(pecasDeFora(map).fora.map((peca) => peca.item.kind))

describe('o que fica fora do mapa', () => {
  beforeEach(() => {
    useToastStore.setState({ toasts: [] })
    useMapStore.setState({ map: mapaComCasa(), past: [], future: [] })
  })

  it('diminuir conta a casa inteira, trazer a põe de volta com o arranjo e um Ctrl+Z desfaz', () => {
    const antes = useMapStore.getState().map
    useMapStore.getState().setMapSize(20, 20)
    const pequeno = useMapStore.getState().map

    expect(useToastStore.getState().toasts.map((t) => t.text)).toEqual(['Ficou fora do mapa: 1 pino, 1 ficha, 1 móvel, 4 paredes. Nada foi apagado.'])
    expect(pequeno.walls).toBe(antes.walls)
    const conjuntos = conjuntosDeFora(pequeno, pecasDeFora(pequeno).fora)
    // A casa é UMA linha, com o nome de quem mora nela; a ficha que ficou no mapa não entra.
    expect(conjuntos.map((c) => [c.nome, c.detalhe])).toEqual([['Dona da casa', 'e mais 1 pino, 1 móvel, 4 paredes (Carta na mesa)']])

    useMapStore.getState().trazerParaDentro(conjuntos.flatMap((c) => c.itens))
    const trazido = useMapStore.getState().map
    expect(conta(trazido)).toBe('')
    expect(arranjo(trazido)).toEqual(arranjo(antes))
    expect(lugares(trazido).parede).toEqual({ x: 700, y: 800 })
    expect(trazido.tokens[1]).toBe(antes.tokens[1])
    expect(useMapStore.getState().past).toHaveLength(2)

    useMapStore.getState().undo()
    expect(lugares(useMapStore.getState().map)).toEqual(lugares(antes))

    // A borda no meio da casa: a parede do lado de fora é da casa, e trazê-la sozinha a desmancharia.
    const cortada = setMapSize(antes, 33, 40)
    expect(conta(cortada)).toBe('1 pino, 1 ficha')
    expect(contaDasPecas(pecasDeFora(cortada).cortadas.map((peca) => peca.item.kind))).toBe('3 paredes')

    // A sala entra pelo nome que o mestre deu; a região comum, que não tem nome, pela conta.
    const sala = buildRoomFromDraft('sala', ['a', 'b', 'c', 'd'], { x: 500, y: 100 }, { x: 700, y: 300 }, undefined, undefined, 'Cozinha')
    const comum = { ...sala.region, id: 'comum', room: undefined, points: sala.region.points.map(({ x, y }) => ({ x, y: y + 400 })) }
    const comSalas = { ...createEmptyMap('salas', 'Salas', 5, 20, GRADE), regions: [sala.region, comum], walls: sala.walls }
    expect(conjuntosDeFora(comSalas, pecasDeFora(comSalas).fora).map((c) => c.nome)).toEqual(['Cozinha', '1 sala'])
  })

  it('na cena de fundo, cada mudança é um passo no desfazer dela e a cena aberta não sente', () => {
    const cripta = mapaComCasa('mapa-cripta')
    useAdventureStore.setState({ cache: { cripta: { status: 'ok', map: cripta, past: [], future: [], camera: null } }, dirty: {} })
    const daCripta = () => {
      const slot = useAdventureStore.getState().cache.cripta
      if (slot.status !== 'ok') throw new Error('a cripta devia estar carregada')
      return slot
    }
    const aberta = useMapStore.getState().map

    const passo = useAdventureStore.getState().passoNaCenaDeFundo
    passo('cripta', (map) => setMapSize(map, 20, 20))
    expect(conta(daCripta().map)).toBe('1 pino, 1 ficha, 1 móvel, 4 paredes')
    passo('cripta', (map) => trazerNoMapa(map, pecasDeFora(map).fora.map((peca) => peca.item)).map)

    expect(conta(daCripta().map)).toBe('')
    expect(daCripta().past.map((m) => m.width)).toEqual([40, 20])
    expect(useMapStore.getState().map).toBe(aberta)
  })
})
