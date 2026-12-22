import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { disco } from '../lib/discoDeMentira.testkit'

/**
 * O MENU ARQUIVO NÃO PERDE TRABALHO CALADO (caça de 22/12/2026), com o disco
 * em memória e as mesmas funções que os botões chamam.
 */

const APPDATA = 'C:/appdata'
const PENDRIVE = 'D:/pendrive/mapa'

vi.mock('@tauri-apps/plugin-fs', async () => (await import('../lib/discoDeMentira.testkit')).pluginFsDeMentira)
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => APPDATA,
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: async () => PENDRIVE,
  save: async () => null,
  ask: async () => true,
}))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => true,
  invoke: async () => null,
}))

const { acoesDoArquivo } = await import('./arquivoDoEditor')
const { createEmptyMap } = await import('../lib/mapFactory')
const { serializeMap } = await import('../lib/mapFile')
const { useAdventureStore } = await import('../stores/adventureStore')
const { useMapStore } = await import('../stores/mapStore')
const { subscribeToDirtyFlag, useSessionStore } = await import('../stores/sessionStore')
type AberturaPendente = import('./arquivoDoEditor').AberturaPendente
type AcoesDoArquivo = import('./arquivoDoEditor').AcoesDoArquivo

const PINO = { id: 'pino', x: 1, y: 1, kind: 'exclamacao' as const, description: 'uma hora de trabalho', image: null }

let perguntas: (AberturaPendente | null)[] = []
let pararDeVigiar = (): void => undefined

function menuArquivo(): AcoesDoArquivo {
  return acoesDoArquivo({
    map: useMapStore.getState().map,
    setBackground: () => undefined,
    setScreen: () => undefined,
    hostBridgeRef: { current: null },
    currentMapPath: null,
    setCurrentMapPath: () => undefined,
    currentMapPathRef: { current: null },
    pendingOpen: null,
    setPendingOpen: (pergunta) => void perguntas.push(typeof pergunta === 'function' ? pergunta(null) : pergunta),
    unsavedOpenerRef: { current: null },
    recoveryAutosaveRef: { current: null },
    setRecoveryCopy: () => undefined,
    imageExporterRef: { current: null },
    esperasDoMapaRef: { current: [] },
    setExportImageState: () => undefined,
  })
}

/** Deixa andar tudo o que o clique começou (o disco em memória só espera microtarefa). */
async function esperarODisco(): Promise<void> {
  for (let vez = 0; vez < 20; vez++) await new Promise((pronto) => setTimeout(pronto, 0))
}

function fecharOMapa(): void {
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(createEmptyMap('map_vazio', 'Vazio', 640, 640, 64))
  useSessionStore.getState().markSaved()
}

beforeEach(() => {
  disco.limpar()
  perguntas = []
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  pararDeVigiar = subscribeToDirtyFlag()
  fecharOMapa()
})

afterEach(() => {
  pararDeVigiar()
  fecharOMapa()
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
})

describe('Importar mapa (pasta)', () => {
  it('com trabalho não salvo pergunta antes, e o mapa aberto fica até o mestre responder', async () => {
    disco.textos.set(`${PENDRIVE}/map.json`, serializeMap(createEmptyMap('map_b', 'Mapa B', 640, 640, 64)))
    useMapStore.getState().addPin(PINO)

    menuArquivo().handleImportFolder()
    await esperarODisco()

    expect(perguntas).toHaveLength(1)
    expect(useMapStore.getState().map.pins.map((pino) => pino.description)).toEqual(['uma hora de trabalho'])
    // "Descartar e abrir": só agora o importado entra.
    await perguntas[0]?.run()
    expect(useMapStore.getState().map.name).toBe('Mapa B')
  })
})
