import { beforeEach, expect, it, vi } from 'vitest'

/** A ILHA É UM OBJETO SÓ (27/12/2026): em Jogos, no mapa e no convite ela é a ilha, e não uma máquina moderna. */
vi.mock('../../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))

const { useMapStore } = await import('../../stores/mapStore')
const { createEmptyMap } = await import('../../lib/mapFactory')
const { textosDoJogoDoSelo } = await import('../textosDoCartao')

beforeEach(() => useMapStore.getState().loadMap(createEmptyMap('m', 'Salão', 1000, 1000, 50)))

it('a ilha nasce com o nome dela, e a máquina sozinha com o da máquina', () => {
  const { addProp } = useMapStore.getState()
  addProp({ id: 'ilha', src: '', x: 200, y: 200, width: 150, height: 100, rotation: 0, linkedMapPath: null, mobilia: 'ilhaDeCacaNiqueis' })
  addProp({ id: 'so', src: '', x: 500, y: 200, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'cacaNiquelModerno' })
  const nomes = (useMapStore.getState().map.desafios ?? []).map(({ nome, minigame }) => {
    if (minigame.jogo !== 'cassino') throw new Error('não é do cassino')
    const { jogo, peca, npc } = minigame
    return [nome, textosDoJogoDoSelo({ jogo, peca, npc, entrada: 'pino' }).titulo]
  })
  expect(nomes).toEqual([
    ['Ilha de caça-níqueis', 'Ilha de caça-níqueis'],
    ['Caça-níquel moderno', 'Caça-níquel moderno'],
  ])
})
