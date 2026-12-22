import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { disco } from '../lib/discoDeMentira.testkit'

/**
 * O MENU ARQUIVO NÃO PERDE TRABALHO CALADO (caça de 22/12/2026): importar,
 * exportar e abrir com o disco em memória e as mesmas funções que os botões
 * chamam. Cada caso é um jeito que já custou mapa, cena ou imagem ao mestre.
 */

const APPDATA = 'C:/appdata'
const MAPAS = `${APPDATA}/maps`
const CAMINHO = `${MAPAS}/map_a/map.json`
const AVENTURA = `${MAPAS}/map_a/adventure.json`
const PENDRIVE = 'D:/pendrive/mapa'

const dialogo = vi.hoisted(() => ({ pasta: '', resposta: 'Cancelar', perguntas: [] as string[] }))
/** O `map.json` daqui na hora em que o Rust recebeu o pedido de um ponto da campanha. */
const nosPontos: (string | undefined)[] = []

vi.mock('@tauri-apps/plugin-fs', async () => (await import('../lib/discoDeMentira.testkit')).pluginFsDeMentira)
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => APPDATA,
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({
  open: async () => dialogo.pasta,
  save: async () => null,
  ask: async () => true,
  message: async (texto: string) => {
    dialogo.perguntas.push(texto)
    return dialogo.resposta
  },
}))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => true,
  invoke: async (comando: string) => {
    if (comando === 'pontos_criar') nosPontos.push(disco.textos.get(CAMINHO))
    return null
  },
}))

const { acoesDoArquivo } = await import('./arquivoDoEditor')
const { createEmptyMap } = await import('../lib/mapFactory')
const { serializeMap } = await import('../lib/mapFile')
const { listSavedMaps } = await import('../lib/mapFileIO')
const { useAdventureStore } = await import('../stores/adventureStore')
const { useMapStore } = await import('../stores/mapStore')
const { subscribeToDirtyFlag, useSessionStore } = await import('../stores/sessionStore')
const { useToastStore } = await import('../stores/toastStore')
type AberturaPendente = import('./arquivoDoEditor').AberturaPendente
type AcoesDoArquivo = import('./arquivoDoEditor').AcoesDoArquivo

const PINO = { id: 'pino', x: 1, y: 1, kind: 'exclamacao' as const, description: 'uma hora de trabalho', image: null }
const mapaDaqui = createEmptyMap('map_a', 'Mapa A', 640, 640, 64)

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

/** `map_a` aberto e salvo como aventura de duas cenas; a segunda, "Covil", fica aberta, com imagem de fundo. */
async function salvarComDuasCenas(): Promise<{ covil: string }> {
  disco.textos.set(CAMINHO, serializeMap(mapaDaqui))
  menuArquivo().handleOpenSavedPath(CAMINHO)
  await esperarODisco()
  const covil = useAdventureStore.getState().createScene('Covil', null)
  const fundo = `${MAPAS}/${useMapStore.getState().map.id}/background_original.png`
  disco.binarios.set(fundo, new Uint8Array([7]))
  useMapStore.getState().setBackground({ type: 'image', src: fundo })
  await menuArquivo().handleSave()
  return { covil }
}

beforeEach(() => {
  disco.limpar()
  perguntas = []
  nosPontos.length = 0
  dialogo.perguntas = []
  dialogo.pasta = PENDRIVE
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  pararDeVigiar = subscribeToDirtyFlag()
  fecharOMapa()
  useToastStore.setState({ toasts: [] })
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

describe('Abrir com o adventure.json danificado', () => {
  it.each([
    ['cortado no meio', (inteiro: string) => inteiro.slice(0, inteiro.length >> 1)],
    ['com 0 byte', () => ''],
  ])('%s: o card e a abertura avisam, e o Salvar guarda o arquivo antigo ao lado antes de trocar', async (_como, estragar) => {
    await salvarComDuasCenas()
    const estragado = estragar(disco.textos.get(AVENTURA) ?? '')
    disco.textos.set(AVENTURA, estragado)
    fecharOMapa()
    useToastStore.setState({ toasts: [] })

    const card = (await listSavedMaps()).find((mapa) => mapa.path === CAMINHO)
    expect([card?.name, card?.aventuraDanificada]).toEqual(['Mapa A', true])
    menuArquivo().handleOpenSavedPath(CAMINHO)
    await esperarODisco()
    expect(useToastStore.getState().toasts.filter((aviso) => aviso.text.includes('adventure.json'))).toHaveLength(1)

    useMapStore.getState().addPin(PINO)
    await menuArquivo().handleSave()
    expect(disco.textos.get(CAMINHO)).toContain('uma hora de trabalho')
    const guardados = [...disco.textos].filter(([caminho]) => caminho.startsWith(`${AVENTURA}.danificado-`))
    expect(guardados.map(([, texto]) => texto)).toEqual([estragado])
  })
})
