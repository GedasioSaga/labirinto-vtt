import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { hostWorldOf, useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Region } from '../../types/map'
import { createHostSession, type HostResult } from '../hostSession'
import { criarSomPelaPortaNaPonte, PASSO_DO_SOM_PELA_PORTA_MS, PAUSA_DO_SOM_PELA_PORTA_MS } from './somPelaPortaNaPonte'

/**
 * O som da sala com o mestre em OUTRA cena (grupo dividido): a Ana está na Casa, e ele abre a Praça no editor. O som
 * da Oficina tem de parar quando ela vai para longe e voltar quando ela volta, sem o mapa aberto mudar.
 */

const CODE = 'SP12AB'
const G = 50
const PERTO = 150
const LONGE = 1900
const OFICINA: Region = {
  id: 'r-oficina',
  points: [{ x: 0, y: 0 }, { x: 300, y: 0 }, { x: 300, y: 500 }, { x: 0, y: 500 }],
  tag: 'sala',
  fillColor: '#333333',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: 'Oficina' },
  som: { fonte: 'pronto:maquina', volume: 0.8, alcance: 8, texto: 'Marteladas' },
}
const casaComAnaEm = (x: number): MapData => ({
  ...createEmptyMap('m-casa', 'Casa', 40, 10, G),
  regions: [OFICINA],
  tokens: [{ id: 'tok-ana', characterId: null, name: 'Ana', x, y: 250, size: 1, image: null }],
})
const praca = createEmptyMap('m-praca', 'Praça', 20, 10, G)
const cenas = [{ id: 's-casa', name: 'Casa', file: 'casa.json' }, { id: 's-praca', name: 'Praça', file: 'praca.json' }]
const mundo = () => hostWorldOf(useAdventureStore.getState(), useMapStore.getState().map)
const deFundo = (map: MapData) => ({ status: 'ok' as const, map, past: [], future: [], camera: null })
const anaDeFundoEm = (x: number) => useAdventureStore.setState({ cache: { 's-casa': deFundo(casaComAnaEm(x)) } })

beforeEach(() => {
  vi.useFakeTimers()
})

afterEach(() => {
  vi.clearAllTimers()
  vi.useRealTimers()
  useAdventureStore.setState(useAdventureStore.getInitialState())
  useMapStore.setState(useMapStore.getInitialState())
})

it('o mestre abre outra cena no editor: o som da sala para quando a Ana vai para longe e volta quando ela volta', async () => {
  const adventure = { version: 1 as const, id: 'adv', name: 'Farol', startSceneId: 's-casa', scenes: cenas }
  useAdventureStore.setState({ adventure, activeSceneId: 's-casa', cache: { 's-praca': deFundo(praca) } })
  useMapStore.setState({ map: casaComAnaEm(PERTO) })

  const sessao = createHostSession({ code: CODE, visionRadius: 1400, now: () => 0, randomId: () => 'id-1' })
  const welcome = sessao.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo()).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  sessao.assignToken(welcome.playerId, 'tok-ana')
  sessao.broadcast(mundo())

  /** Cada lista que a Ana recebeu: as frases do que ela ouve ("" = silêncio). */
  const ouviu: string[] = []
  const dispatch = async (result: HostResult) => {
    for (const { msg } of result.outbound) if (msg.type === 'somPelaPorta') ouviu.push(msg.lista.map((item) => item.texto).join(', '))
  }
  criarSomPelaPortaNaPonte({ lerSessao: () => sessao, world: mundo, dispatch, reportError: (_onde, erro) => { throw erro } })
  const umaVolta = () => vi.advanceTimersByTimeAsync(PASSO_DO_SOM_PELA_PORTA_MS + PAUSA_DO_SOM_PELA_PORTA_MS)
  await umaVolta()
  expect(ouviu).toEqual(['Marteladas'])

  useAdventureStore.setState({ activeSceneId: 's-praca', cache: { 's-casa': deFundo(casaComAnaEm(PERTO)) } })
  useMapStore.setState({ map: praca })
  await umaVolta()
  expect(ouviu).toEqual(['Marteladas'])

  anaDeFundoEm(LONGE)
  await umaVolta()
  expect(ouviu).toEqual(['Marteladas', ''])
  anaDeFundoEm(PERTO)
  await umaVolta()
  expect(ouviu).toEqual(['Marteladas', '', 'Marteladas'])

  // Nenhuma cena com som de sala: o relógio desliga (nada roda à toa).
  useAdventureStore.setState({ cache: { 's-casa': deFundo({ ...casaComAnaEm(PERTO), regions: [] }) } })
  await umaVolta()
  expect(ouviu.at(-1)).toBe('')
  expect(vi.getTimerCount()).toBe(0)
})
