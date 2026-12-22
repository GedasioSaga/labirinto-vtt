import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { APPDATA, arquivos, criarPastasAte, fsFalso, limparDisco } from '../sons/discoFalso.fixture'

/**
 * QUEM PEDE UM PONTO (0.6.40): cada caminho do app que grava a campanha, com o
 * disco e o Rust de mentira. O Salvar é a peça inteira de `doApp/arquivoDoEditor.tsx`.
 */

const pedidos: string[] = []
/** O que o Rust responde a `pontos_criar`. */
let responder: () => Promise<unknown> = async () => null

vi.mock('@tauri-apps/plugin-fs', async () => (await import('../sons/discoFalso.fixture')).fsFalso)
vi.mock('@tauri-apps/api/path', async () => (await import('../sons/discoFalso.fixture')).pathFalso)
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: async () => 'D:/pendrive/mapa', save: async () => null, ask: async () => true }))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tauri-apps/api/core')>()),
  isTauri: () => true,
  invoke: async (comando: string, args: { motivo: string }) => {
    if (comando !== 'pontos_criar') return null
    pedidos.push(args.motivo)
    return responder()
  },
}))

const { acoesDoArquivo } = await import('../../doApp/arquivoDoEditor')
const { createEmptyMap } = await import('../mapFactory')
const { duplicateMap, openMapFileFirst, renameMap, saveMapToAppData } = await import('../mapFileIO')
const { criarPasta, gravarRpgDaPasta, mudarIndiceDasPastas } = await import('../pastasDeMapas')
const { useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { useToastStore } = await import('../../stores/toastStore')
const { editarRpgDaPasta } = await import('../../stores/rpgDaPasta')
const { MAP_SAVED_TEXT } = await import('../../doApp/ajudantesDoEditor')

const CALMARIA = 1000
const MAPA = createEmptyMap('map_a', 'Mapa A', 640, 640, 64)
const CAMINHO = `${APPDATA}/maps/map_a/map.json`
const avisos = () => useToastStore.getState().toasts.map((aviso) => `${aviso.kind}: ${aviso.text}`)

/** As ações do menu Arquivo com o mapa solto aberto (todo campo opcional do contexto ausente). */
function menuArquivo() {
  return acoesDoArquivo({
    map: MAPA,
    setBackground: () => undefined,
    setScreen: () => undefined,
    hostBridgeRef: { current: null },
    currentMapPath: CAMINHO,
    setCurrentMapPath: () => undefined,
    currentMapPathRef: { current: CAMINHO },
    pendingOpen: null,
    setPendingOpen: () => undefined,
    unsavedOpenerRef: { current: null },
    recoveryAutosaveRef: { current: null },
    setRecoveryCopy: () => undefined,
    imageExporterRef: { current: null },
    esperasDoMapaRef: { current: [] },
    setExportImageState: () => undefined,
  })
}

beforeEach(async () => {
  limparDisco()
  // O disco de mentira só copia binário; aqui o que se copia é o `map.json`.
  fsFalso.copyFile.mockImplementation(async (de, para) => void arquivos.set(para, arquivos.get(de) ?? ''))
  criarPastasAte(`${APPDATA}/maps`)
  pedidos.length = 0
  responder = async () => null
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
  await saveMapToAppData(MAPA)
  useToastStore.setState({ toasts: [] })
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap(MAPA)
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  vi.useFakeTimers()
})

afterEach(async () => {
  // Nenhum pedido deste teste cai no próximo.
  await vi.advanceTimersByTimeAsync(CALMARIA * 2)
  vi.useRealTimers()
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
})

describe('o Salvar e o ponto', () => {
  it('o "Mapa salvo" sai com o ponto ainda por fazer, e o ponto só é pedido com o mapa já no disco', async () => {
    arquivos.delete(CAMINHO)
    let noDisco = false
    // Um ponto que nunca termina: o Salvar seguinte também não pode esperar por ele.
    let terminar: (valor: null) => void = () => undefined
    responder = () => {
      noDisco = arquivos.has(CAMINHO)
      return new Promise((pronto) => (terminar = pronto))
    }
    await menuArquivo().handleSave()
    expect([avisos(), pedidos]).toEqual([[`info: ${MAP_SAVED_TEXT}`], []])
    await vi.advanceTimersByTimeAsync(CALMARIA)
    expect([pedidos, noDisco]).toEqual([['salvar'], true])
    useToastStore.setState({ toasts: [] })
    await menuArquivo().handleSave()
    expect(avisos()).toEqual([`info: ${MAP_SAVED_TEXT}`])
    responder = async () => null
    terminar(null)
  })

  it('o ponto que falha não vira falha do Salvar', async () => {
    responder = async () => Promise.reject({ codigo: 'mudando', mensagem: 'A campanha mudou durante a cópia.' })
    await menuArquivo().handleSave()
    await vi.advanceTimersByTimeAsync(CALMARIA)
    expect([pedidos, avisos()]).toEqual([['salvar'], [`info: ${MAP_SAVED_TEXT}`]])
  })
})

describe('os outros caminhos que gravam a campanha', () => {
  it('cada um pede um ponto; gravar sem mudar a campanha do mestre (o gravador de baixo) não pede', async () => {
    const { pastas } = await mudarIndiceDasPastas((atual) => criarPasta(atual, 'Campanha').indice)
    await vi.advanceTimersByTimeAsync(CALMARIA)
    expect(pedidos, 'organizar as pastas').toEqual(['salvar'])
    const pastaId = pastas[0]?.id ?? ''

    const caminhos: [string, () => Promise<unknown>, number][] = [
      ['a ficha mudada na pasta', () => editarRpgDaPasta(pastaId, (rpg) => ({ ...rpg, sistemaDeRpg: 'one-piece' })), 1],
      ['renomear', () => renameMap('map_a', 'Outro nome'), 1],
      ['duplicar', () => duplicateMap('map_a'), 1],
      ['o gravador de baixo, que o do Lobby também usa', () => gravarRpgDaPasta(pastaId, { sistemaDeRpg: 'one-piece', personagens: [] }), 0],
      ['abrir um mapa', () => openMapFileFirst(CAMINHO, true), 0],
    ]
    for (const [nome, gravar, quantos] of caminhos) {
      pedidos.length = 0
      await gravar()
      await vi.advanceTimersByTimeAsync(CALMARIA)
      expect(pedidos, nome).toHaveLength(quantos)
    }
  })

  it('importar a pasta de um mapa pede um ponto: ele já está na campanha sem ninguém ter salvado', async () => {
    criarPastasAte('D:/pendrive/mapa')
    arquivos.set('D:/pendrive/mapa/map.json', String(arquivos.get(CAMINHO)).replace('"map_a"', '"map_b"'))
    menuArquivo().handleImportFolder()
    await vi.advanceTimersByTimeAsync(CALMARIA)
    expect(avisos()).toEqual([])
    expect(pedidos).toEqual(['salvar'])
  })
})
