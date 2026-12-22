import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { disco, pluginFsDeMentira } from '../lib/discoDeMentira.testkit'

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
const { duplicateMap, listSavedMaps } = await import('../lib/mapFileIO')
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

const nomes = (): string[] => useAdventureStore.getState().adventure?.scenes.map((cena) => cena.name) ?? []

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

  it('mapa que já existe aqui: pergunta. Cancelar e a cópia deixam o daqui como está; trocar guarda um ponto antes', async () => {
    const daqui = serializeMap({ ...mapaDaqui, pins: [PINO] })
    disco.textos.set(CAMINHO, daqui)
    disco.textos.set(`${PENDRIVE}/map.json`, serializeMap({ ...mapaDaqui, name: 'Mapa A velho' }))
    const importar = async (resposta: string): Promise<void> => {
      dialogo.resposta = resposta
      menuArquivo().handleImportFolder()
      await esperarODisco()
    }

    await importar('Cancelar')
    expect(dialogo.perguntas).toHaveLength(1)
    expect([disco.textos.get(CAMINHO) === daqui, useMapStore.getState().map.name]).toEqual([true, 'Vazio'])

    await importar('Guardar como cópia')
    expect(disco.textos.get(CAMINHO)).toBe(daqui)
    expect(useMapStore.getState().map.name).toBe('Mapa A velho (cópia)')
    expect(useMapStore.getState().map.id).not.toBe('map_a')

    nosPontos.length = 0
    await importar('Trocar o daqui')
    expect(nosPontos[0], 'o ponto é tirado com o mapa daqui ainda no disco').toBe(daqui)
    expect([useMapStore.getState().map.id, useMapStore.getState().map.name]).toEqual(['map_a', 'Mapa A velho'])
  })
})

describe('Exportar mapa (pasta)', () => {
  it('com a cena 2 aberta leva a aventura inteira, e noutro computador a cena 2 abre com o fundo dela', async () => {
    const { covil } = await salvarComDuasCenas()
    await menuArquivo().handleExportFolder()

    // O outro computador: só o que foi exportado, e o pendrive com outra letra.
    const noOutro = (caminho: string): string => caminho.replace('D:/', 'E:/')
    const textos = [...disco.textos].filter(([caminho]) => caminho.startsWith(PENDRIVE))
    const imagens = [...disco.binarios].filter(([caminho]) => caminho.startsWith(PENDRIVE))
    disco.limpar()
    for (const [caminho, texto] of textos) disco.textos.set(noOutro(caminho), texto)
    for (const [caminho, bytes] of imagens) disco.binarios.set(noOutro(caminho), bytes)
    fecharOMapa()
    dialogo.pasta = noOutro(PENDRIVE)
    menuArquivo().handleImportFolder()
    await esperarODisco()

    expect(nomes()).toEqual(['Mapa A', 'Covil'])
    useAdventureStore.getState().switchScene(covil)
    const { src } = useMapStore.getState().map.background
    expect(src.startsWith(`${MAPAS}/`), src).toBe(true)
    expect(disco.binarios.get(src)).toEqual(new Uint8Array([7]))
  })

  it('pasta que já guarda outro mapa: recusa sem tocar em nada e diz para escolher outra; a da própria aventura aceita de novo', async () => {
    const naPasta = (): [string, string][] => [...disco.textos].filter(([caminho]) => caminho.startsWith(PENDRIVE))
    const exportar = async () => {
      useToastStore.setState({ toasts: [] })
      await menuArquivo().handleExportFolder()
      return useToastStore.getState().toasts.map((aviso) => `${aviso.kind}: ${aviso.text}`)
    }
    await salvarComDuasCenas()
    await exportar()
    const exportou = [`info: Mapa exportado em ${PENDRIVE}`]
    expect(await exportar(), 'a cópia de sempre no mesmo pendrive').toEqual(exportou)
    // O exportado por um app antigo: só o map.json, sem a lista de cenas.
    disco.textos.delete(`${PENDRIVE}/adventure.json`)
    expect(await exportar(), 'o mesmo mapa').toEqual(exportou)

    // O outro mais parecido que existe: a cópia do Duplicar, com as cenas de mesmo id.
    const copia = await duplicateMap('map_a')
    menuArquivo().handleOpenSavedPath(copia.path)
    await esperarODisco()
    expect(useAdventureStore.getState().dir).toBe(`${MAPAS}/${copia.id}`)
    const recusa = [expect.stringMatching(/^instrucao: Não foi possível exportar o mapa: .*Escolha uma pasta vazia/)]
    const daAventuraA = naPasta()
    expect(await exportar()).toEqual(recusa)
    expect(naPasta()).toEqual(daAventuraA)

    disco.textos.delete(`${PENDRIVE}/adventure.json`)
    const soOMapa = naPasta()
    expect(await exportar()).toEqual(recusa)
    expect(naPasta()).toEqual(soOMapa)
  })

  it('a pasta do próprio mapa é aceita mesmo quando a lista de cenas de lá não diz: outra sessão, cortada, e a cena da raiz sumida daqui', async () => {
    const exportar = async () => {
      useToastStore.setState({ toasts: [] })
      await menuArquivo().handleExportFolder()
      return useToastStore.getState().toasts.map((aviso) => `${aviso.kind}: ${aviso.text}`)
    }
    await salvarComDuasCenas()
    await exportar()
    const exportou = [`info: Mapa exportado em ${PENDRIVE}`]
    const listaDeLa = `${PENDRIVE}/adventure.json`
    const inteira = disco.textos.get(listaDeLa) ?? ''

    // O mapa com portal antigo ganha um id de aventura a cada abertura: a lista de lá tem o da sessão passada.
    disco.textos.set(listaDeLa, JSON.stringify({ ...JSON.parse(inteira), id: 'adv_da_sessao_passada' }))
    expect(await exportar(), 'exportado noutra sessão').toEqual(exportou)
    disco.textos.set(listaDeLa, inteira.slice(0, inteira.length >> 1))
    expect(await exportar(), 'a lista de lá cortada').toEqual(exportou)

    // App antigo: só o map.json, e aqui a cena da raiz não abre mais.
    disco.textos.delete(listaDeLa)
    disco.textos.delete(CAMINHO)
    useAdventureStore.setState((estado) => ({ cache: Object.fromEntries(Object.entries(estado.cache).map(([id, cena]) => [id, cena.status === 'ok' && cena.map.id === 'map_a' ? { status: 'indisponivel' as const, reason: 'sumiu' } : cena])) }))
    expect(await exportar(), 'a cena da raiz sumiu daqui').toEqual([`instrucao: Mapa exportado em ${PENDRIVE}, menos o que não abriu do disco: Mapa A.`])

    // Mapa no editor sem aventura (o Recuperar de uma cópia sem arquivo): também não grava por cima do mapa de outro.
    fecharOMapa()
    const deLa = disco.textos.get(`${PENDRIVE}/map.json`)
    expect(await exportar(), 'mapa sem aventura').toEqual([expect.stringContaining('Escolha uma pasta vazia')])
    expect(disco.textos.get(`${PENDRIVE}/map.json`)).toBe(deLa)
  })

  it('a imagem que não coube no pendrive é dita, com a cena e o motivo; a que já não existe aqui não impede nada', async () => {
    await salvarComDuasCenas()
    const copiar = pluginFsDeMentira.copyFile
    const cheio = vi.spyOn(pluginFsDeMentira, 'copyFile').mockImplementation(async (de, para) => {
      if (para.startsWith(PENDRIVE) && para.endsWith('.png')) throw 'Espaço insuficiente no disco. (os error 112)'
      return copiar(de, para)
    })
    useToastStore.setState({ toasts: [] })
    await menuArquivo().handleExportFolder()
    cheio.mockRestore()
    expect(useToastStore.getState().toasts.map((aviso) => `${aviso.kind}: ${aviso.text}`)).toEqual([
      `instrucao: Mapa exportado em ${PENDRIVE}, mas sem todas as imagens de: Covil. Motivo: Espaço insuficiente no disco. (os error 112). Resolva e exporte de novo na mesma pasta.`,
    ])

    // Na própria pasta da aventura não há o que copiar: o Windows recusa o arquivo por cima dele mesmo, e isso não é falta.
    const porCimaDeSi = vi.spyOn(pluginFsDeMentira, 'copyFile').mockImplementation(async (de, para) => {
      if (de === para) throw 'O arquivo já está sendo usado por outro processo. (os error 32)'
      return copiar(de, para)
    })
    useToastStore.setState({ toasts: [] })
    dialogo.pasta = `${MAPAS}/map_a`
    await menuArquivo().handleExportFolder()
    porCimaDeSi.mockRestore()
    expect(useToastStore.getState().toasts.map((aviso) => `${aviso.kind}: ${aviso.text}`)).toEqual([`info: Mapa exportado em ${MAPAS}/map_a`])
  })
})

describe('Dois mapas soltos na mesma pasta', () => {
  it('o segundo não grava por cima da aventura do primeiro; o aviso fica na tela, e o caminho que ele ensina guarda o trabalho', async () => {
    const abrir = async (caminho: string): Promise<void> => {
      menuArquivo().handleOpenSavedPath(caminho)
      await esperarODisco()
      await perguntas.shift()?.run()
      await esperarODisco()
    }
    for (const nome of ['torre', 'ponte']) disco.textos.set(`D:/Mapas/${nome}.json`, serializeMap(createEmptyMap(`map_${nome}`, nome, 640, 640, 64)))
    await abrir('D:/Mapas/torre.json')
    useMapStore.getState().addPin({ ...PINO, description: 'na torre' })
    await menuArquivo().handleSave()
    const daTorre = disco.textos.get('D:/Mapas/adventure.json')

    await abrir('D:/Mapas/ponte.json')
    useMapStore.getState().addPin(PINO)
    await menuArquivo().handleSave()
    expect(disco.textos.get('D:/Mapas/adventure.json')).toBe(daTorre)
    const aviso = useToastStore.getState().toasts.at(-1)
    expect(aviso?.kind, 'some sozinho em 7 s antes de o mestre ler').toBe('instrucao')
    expect(aviso?.text).toContain('Arquivo > Exportar mapa (pasta)…')

    // O que o aviso manda fazer: exportar para uma pasta vazia e abrir o mapa de lá.
    dialogo.pasta = 'D:/Mapas/ponte'
    await menuArquivo().handleExportFolder()
    await abrir('D:/Mapas/ponte/map.json')
    expect(useMapStore.getState().map.pins.map((pino) => pino.description)).toEqual(['uma hora de trabalho'])
    useMapStore.getState().addPin({ ...PINO, id: 'pino2', description: 'depois' })
    useToastStore.setState({ toasts: [] })
    await menuArquivo().handleSave()
    expect(useToastStore.getState().toasts.map((toast) => toast.text)).toEqual(['Mapa salvo'])
    expect(disco.textos.get('D:/Mapas/ponte/map.json')).toContain('depois')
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

  it('recusado pelo disco só na hora de abrir: o Salvar ainda guarda ao lado a lista de cenas que não foi lida', async () => {
    await salvarComDuasCenas()
    const inteira = disco.textos.get(AVENTURA)
    fecharOMapa()
    const ler = pluginFsDeMentira.readTextFile
    const antivirus = vi.spyOn(pluginFsDeMentira, 'readTextFile').mockImplementation(async (caminho) => {
      if (caminho === AVENTURA) throw 'O arquivo já está sendo usado por outro processo. (os error 32)'
      return ler(caminho)
    })
    menuArquivo().handleOpenSavedPath(CAMINHO)
    await esperarODisco()
    antivirus.mockRestore()
    expect(nomes()).toEqual(['Mapa A'])

    useMapStore.getState().addPin(PINO)
    await menuArquivo().handleSave()
    const guardados = [...disco.textos].filter(([caminho]) => caminho.startsWith(`${AVENTURA}.danificado-`))
    expect(guardados.map(([, texto]) => texto)).toEqual([inteira])
  })
})
