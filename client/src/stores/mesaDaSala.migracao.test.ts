/**
 * A MESA DA SALA SAI DO LOCALSTORAGE (Fase 2, item 3): a aventura cujo
 * `adventure.json` ainda não tem a chave `mesa` traz donos, explorado e notas
 * do localStorage antigo uma vez; o Salvar os grava no arquivo, e dali em
 * diante só o arquivo é lido. O localStorage antigo não é apagado.
 */
import { beforeEach, describe, expect, it } from 'vitest'
import { ADVENTURE_VERSION, parseAdventure, serializeAdventure, type Adventure } from '../lib/adventure'
import {
  SAVED_MY_NOTES_VERSION,
  SAVED_TABLE_VERSION,
  savedMyNotesKey,
  savedTableKey,
  storeSavedMyNotes,
  storeSavedTable,
  type SavedMyNotes,
  type SavedTable,
} from '../lib/savedTable'
import { useAdventureStore } from './adventureStore'
import { aventuraComMesa } from './mesaDaSala'
import { gravarDonosDaMesa, lerDonosDaMesa, lerExploradoDaMesa, lerNotasDaMesa } from './mesaDaSalaNoApp'

const ID = 'adv_migracao'
/** O `adventure.json` de antes da Fase 2, item 3: sem a chave `mesa`. */
const ARQUIVO_DE_ANTES = serializeAdventure({
  version: ADVENTURE_VERSION,
  id: ID,
  name: 'Torre',
  startSceneId: 's_torre',
  scenes: [{ id: 's_torre', name: 'Torre', file: 'map.json' }],
})
const DONOS: SavedTable = { version: SAVED_TABLE_VERSION, code: 'ABCDEF', seats: [{ name: 'Ana', tokenIds: ['t_ana'], visionRadius: 5, sceneKey: 'map_torre' }] }
const NOTAS: SavedMyNotes = { version: SAVED_MY_NOTES_VERSION, seats: [{ name: 'Ana', notes: [{ id: 'n_1', mapId: 'map_torre', x: 10, y: 20, text: 'Escada podre' }] }] }

/** O que `useAdventureStore.open` deixa na store: a aventura como o arquivo a trouxe. */
function abrir(texto: string): void {
  useAdventureStore.setState({ adventure: parseAdventure(texto), structureDirty: false })
}

function aventuraAberta(): Adventure {
  const { adventure } = useAdventureStore.getState()
  if (adventure === null) throw new Error('nenhuma aventura aberta')
  return adventure
}

describe('a mesa da sala no arquivo da aventura', () => {
  beforeEach(() => {
    window.localStorage.clear()
    useAdventureStore.getState().reset()
  })

  it('aventura sem mesa no arquivo nem no localStorage grava o adventure.json igual a antes, sem a chave', () => {
    abrir(ARQUIVO_DE_ANTES)
    expect(lerDonosDaMesa(ID)).toBeNull()
    expect(serializeAdventure(aventuraComMesa(aventuraAberta()))).toBe(ARQUIVO_DE_ANTES)
  })

  it('migra do localStorage uma vez; depois do Salvar só o arquivo é lido, e o localStorage fica como cópia', () => {
    storeSavedTable(window.localStorage, ID, DONOS)
    storeSavedMyNotes(window.localStorage, ID, NOTAS)

    // Primeira abertura: o arquivo não tem a mesa, e ela vem do localStorage sem deixar nada por salvar.
    abrir(ARQUIVO_DE_ANTES)
    expect([lerDonosDaMesa(ID), lerExploradoDaMesa(ID), lerNotasDaMesa(ID)]).toEqual([DONOS, null, NOTAS])
    expect(useAdventureStore.getState().structureDirty).toBe(false)

    // O Salvar grava o que vai ao disco (`aventuraComMesa`, o mesmo do `flush`).
    const salvo = serializeAdventure(aventuraComMesa(aventuraAberta()))
    expect(JSON.parse(salvo)).toMatchObject({ mesa: { donos: DONOS, notas: NOTAS } })

    // O localStorage muda depois do Salvar: reabrir lê só o arquivo.
    const outroDono: SavedTable = { ...DONOS, code: 'ZZZZZZ' }
    storeSavedTable(window.localStorage, ID, outroDono)
    abrir(salvo)
    expect([lerDonosDaMesa(ID), lerNotasDaMesa(ID)]).toEqual([DONOS, NOTAS])

    // Gravar vai à mesa da aventura (por salvar), nunca ao localStorage antigo, que não é apagado.
    const novosDonos: SavedTable = { ...DONOS, seats: [...DONOS.seats, { name: 'Bia', tokenIds: ['t_bia'], visionRadius: null, sceneKey: null }] }
    gravarDonosDaMesa(ID, novosDonos)
    expect(lerDonosDaMesa(ID)).toEqual(novosDonos)
    expect(useAdventureStore.getState().structureDirty).toBe(true)
    expect([window.localStorage.getItem(savedTableKey(ID)), window.localStorage.getItem(savedMyNotesKey(ID))]).toEqual([JSON.stringify(outroDono), JSON.stringify(NOTAS)])
  })
})
