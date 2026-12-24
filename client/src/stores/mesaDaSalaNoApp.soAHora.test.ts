/**
 * A hora em que cada jogadora foi vista anda sozinha enquanto a mesa está aberta (`sessao/nevoaDoGrupoNaSessao.ts` grava
 * a de agora para quem está conectada). Ela entra na mesa viva, mas sozinha não é mudança do mestre: criar um mapa no
 * Prelúdio com a mesa aberta fazia o app perguntar pelas "alterações não salvas" de um mapa em que ninguém mexeu.
 */
import { beforeEach, expect, it } from 'vitest'
import { ADVENTURE_VERSION, parseAdventure, serializeAdventure } from '../lib/adventure'
import { SAVED_EXPLORATION_VERSION, type SavedExploration } from '../lib/savedTable'
import { useAdventureStore } from './adventureStore'
import { gravarExploradoDaMesa, lerExploradoDaMesa } from './mesaDaSalaNoApp'

const ID = 'adv_hora'

function explorado(em: number, nomes: readonly string[], pendentes?: string[]): SavedExploration {
  return {
    version: SAVED_EXPLORATION_VERSION,
    seats: [],
    grupo: { cenas: [], saidas: nomes.map((name) => ({ name, em, ...(pendentes === undefined ? {} : { pendentes }) })) },
  }
}

const porSalvar = (): boolean => useAdventureStore.getState().structureDirty

beforeEach(() => {
  window.localStorage.clear()
  useAdventureStore.getState().reset()
  const texto = serializeAdventure({ version: ADVENTURE_VERSION, id: ID, name: 'Torre', startSceneId: 's', scenes: [{ id: 's', name: 'Torre', file: 'map.json' }] })
  useAdventureStore.setState({ adventure: parseAdventure(texto), structureDirty: false })
})

it('a hora nova é guardada sem deixar a aventura por salvar; jogadora nova ou cena pendente deixa', () => {
  gravarExploradoDaMesa(ID, explorado(1_000, ['Ana', 'Bia']))
  expect(porSalvar()).toBe(true)

  useAdventureStore.setState({ structureDirty: false })
  gravarExploradoDaMesa(ID, explorado(9_000, ['Ana', 'Bia']))
  expect(lerExploradoDaMesa(ID)?.grupo?.saidas.map((s) => s.em)).toEqual([9_000, 9_000])
  expect(porSalvar()).toBe(false)

  gravarExploradoDaMesa(ID, explorado(9_500, ['Ana', 'Bia'], ['map_torre']))
  expect(porSalvar()).toBe(true)

  useAdventureStore.setState({ structureDirty: false })
  gravarExploradoDaMesa(ID, explorado(9_500, ['Ana', 'Bia', 'Caio'], ['map_torre']))
  expect(porSalvar()).toBe(true)
})
