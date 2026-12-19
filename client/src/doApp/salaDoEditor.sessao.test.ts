/**
 * A SESSÃO DA CAMPANHA (Cidade viva, parte 2, B2; decisão 5 do plano `docs/planos/cidade-viva/PARTE-2-ZONAS-POPULACAO-CONTINENTE.md`):
 * o "Abrir sala" sem retomar sobe `Adventure.populacao.sessao` uma vez, depois que a sala abriu; o "Retomar" não sobe.
 * O ponto de teste é `acoesDaSala` (`salaDoEditor.tsx`), com a ponte e o Lobby de mentira: sem montar o App.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { HostBridge, RoomInfo } from '../net/hostBridge'
import type { SalaNoLobby } from '../net/nuvem/salaNoLobby'
import type { ContextoDaSala } from './salaDoEditor'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => ''),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))

const { acoesDaSala } = await import('./salaDoEditor')
const { NO_MASTER_CHAT } = await import('./ajudantesDoEditor')
const { useAdventureStore } = await import('../stores/adventureStore')
const { parseAdventure } = await import('../lib/adventure')

const SALA: RoomInfo = { code: 'ABCD', urls: [], qrSvg: '' }

function aventuraNaSessao(sessao: number) {
  const cidade = { id: 'cid_vila', nome: 'Vila', semente: 'vila', epoca: 'medieval', moradores: 5000, zonas: [], consultados: [], cenas: [] }
  return parseAdventure(JSON.stringify({ version: 1, id: 'adv_vila', name: 'Vila', startSceneId: 'vila', scenes: [{ id: 'vila', name: 'Vila', file: 'scenes/vila/map.json' }], populacao: { sessao, cidades: [cidade] } }))
}

/** O contexto da sala com a ponte e o Lobby de mentira; `aoAbrir` conta as salas que abriram. */
function contexto(aoAbrir: () => void): ContextoDaSala {
  const ponte: Pick<HostBridge, 'start' | 'tableKey'> = { start: async () => SALA, tableKey: () => 'mesa' }
  const lobby: Pick<SalaNoLobby, 'abrir'> = { abrir: async () => undefined }
  const nada = () => undefined
  return {
    roomTableIdRef: { current: null },
    hostBridge: () => ponte as unknown as HostBridge, // dublê: abrirSalaPeloLivro só chama start e tableKey da ponte
    hostBridgeRef: { current: null },
    salaNoLobby: () => lobby as unknown as SalaNoLobby, // dublê: abrirSalaPeloLivro só chama abrir do Lobby
    roomPanelWorld: () => {
      throw new Error('abrir a sala não lê o mundo')
    },
    room: null,
    setRoom: aoAbrir,
    roomPlayers: [],
    setRoomPlayers: nada,
    setTableKey: nada,
    setTableScene: nada,
    setSceneAlarm: nada,
    setPausedScenes: nada,
    travelLog: [],
    secretReveals: {},
    masterChat: NO_MASTER_CHAT,
    setMasterChat: nada,
    rightOpen: false,
    paginaDaMesa: 'grupo',
    setChatUnread: nada,
  }
}

const sessao = () => useAdventureStore.getState().adventure?.populacao?.sessao

describe('a sessão da campanha no "Abrir sala" (B2)', () => {
  beforeEach(() => {
    useAdventureStore.setState({ adventure: aventuraNaSessao(2), structureDirty: false, historicoDaPopulacao: null })
  })

  it('abrir a sala nova (sem retomar) sobe a sessão uma vez, depois que a sala abriu', async () => {
    let abertas = 0
    acoesDaSala(contexto(() => (abertas += 1))).abrirSalaPeloLivro(false)
    await vi.waitFor(() => expect(abertas).toBe(1))
    expect(sessao()).toBe(3)
    expect(useAdventureStore.getState().structureDirty, 'a sessão nova pede Salvar').toBe(true)
  })

  it('retomar a mesa não sobe a sessão', async () => {
    let abertas = 0
    acoesDaSala(contexto(() => (abertas += 1))).abrirSalaPeloLivro(true)
    await vi.waitFor(() => expect(abertas).toBe(1))
    expect(sessao()).toBe(2)
  })
})
