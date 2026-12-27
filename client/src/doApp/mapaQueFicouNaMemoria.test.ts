import { isValidElement } from 'react'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { disco } from '../lib/discoDeMentira.testkit'

/**
 * O MAPA QUE FICOU NA MEMÓRIA (24/12/2026): voltar ao menu não esvazia as lojas
 * do editor. O link do Prelúdio reabria o apagado, trazia de volta o nome antigo
 * e o desenho descartado. Do menu, vale o disco; o trabalho não salvo é
 * perguntado, nunca perdido. Dados inventados (o repositório é público).
 */

const APPDATA = 'C:/appdata'
const pasta = (chave: string) => `${APPDATA}/maps/${chave}`

vi.mock('@tauri-apps/plugin-fs', async () => (await import('../lib/discoDeMentira.testkit')).pluginFsDeMentira)
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => APPDATA,
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
}))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({ ...(await importOriginal<typeof import('@tauri-apps/api/core')>()), isTauri: () => true, invoke: async () => null }))

const { acoesDoArquivo } = await import('./arquivoDoEditor')
const { createEmptyMap } = await import('../lib/mapFactory')
const { serializeMap } = await import('../lib/mapFile')
const { listSavedMaps, renameMap } = await import('../lib/mapFileIO')
const { usePainelAoLado } = await import('../preludio/aoLado/estado')
const { anotarRascunho } = await import('../preludio/estado/rascunhos')
const { contarMapaNaTela } = await import('../preludio/mesa/mapaNaTela')
const { useAdventureStore } = await import('../stores/adventureStore')
const { comecarColocacao, useColocacaoDoPreludio } = await import('../stores/colocacaoDoPreludio')
const { esquecerOMapa, semMapaAberto } = await import('../stores/mapaNaMemoria')
const { useMapStore } = await import('../stores/mapStore')
const { hasUnsavedWork } = await import('../stores/adventureStore')
const { subscribeToDirtyFlag } = await import('../stores/sessionStore')
type AberturaPendente = import('./arquivoDoEditor').AberturaPendente
type HostBridge = import('../net/hostBridge').HostBridge

const PINO = { id: 'pino', x: 1, y: 1, kind: 'exclamacao' as const, description: 'uma hora de trabalho', image: null }
const COLOCACAO = { pedido: 1, kind: 'exclamacao' as const, nome: 'Doca', coisa: { o: 'lugar' as const, texto: 'Texto da Doca', imagem: null } }

/** O App em miniatura: a tela, o caminho e a pergunta, com as ações de verdade. */
const SALA: Pick<HostBridge, 'room'> = { room: () => ({ code: 'PR12AB', urls: [], qrSvg: '' }) }
const app = { sala: false, caminho: { current: null as string | null }, editor: false, pergunta: null as AberturaPendente | null }
function acoes() {
  return acoesDoArquivo({
    map: useMapStore.getState().map,
    setBackground: () => undefined,
    setScreen: (tela) => {
      app.editor = tela === 'editor'
      contarMapaNaTela(app.editor, app.caminho.current)
    },
    // Só o `room` é perguntado por estas ações.
    hostBridgeRef: { current: app.sala ? (SALA as HostBridge) : null },
    currentMapPath: app.caminho.current,
    setCurrentMapPath: (caminho) => {
      app.caminho.current = typeof caminho === 'function' ? caminho(app.caminho.current) : caminho
      contarMapaNaTela(app.editor, app.caminho.current)
    },
    currentMapPathRef: app.caminho,
    pendingOpen: app.pergunta,
    setPendingOpen: (pergunta) => {
      app.pergunta = typeof pergunta === 'function' ? pergunta(app.pergunta) : pergunta
    },
    unsavedOpenerRef: { current: null },
    recoveryAutosaveRef: { current: null },
    setRecoveryCopy: () => undefined,
    // O canvas já está pronto: o link não espera por ele.
    imageExporterRef: { current: async () => new Uint8Array() },
    esperasDoMapaRef: { current: [] },
    setExportImageState: () => undefined,
  })
}
const andar = async () => {
  for (let vez = 0; vez < 20; vez++) await new Promise((pronto) => setTimeout(pronto, 0))
}
/** Aperta um botão da pergunta de trabalho não salvo. */
async function responder(botao: 'onSaveAndContinue' | 'onDiscardAndContinue') {
  const pergunta = acoes().unsavedDialog
  if (!isValidElement<Record<string, () => void>>(pergunta)) throw new Error('sem a pergunta de trabalho não salvo')
  pergunta.props[botao]()
  await andar()
}
const CAIS = { chave: 'map_cais', sceneId: '' }
const noDisco = async () => (await listSavedMaps()).map((mapa) => mapa.name).sort()
const pinos = () => useMapStore.getState().map.pins.map((pino) => pino.description)

let pararDeVigiar = (): void => undefined
beforeEach(async () => {
  disco.limpar()
  Object.assign(app, { sala: false, caminho: { current: null }, editor: false, pergunta: null })
  Reflect.set(globalThis, '__TAURI_INTERNALS__', {})
  pararDeVigiar = subscribeToDirtyFlag()
  esquecerOMapa()
  for (const [chave, nome] of [['map_cais', 'Cais'], ['map_torre', 'Torre']]) disco.textos.set(`${pasta(chave)}/map.json`, serializeMap(createEmptyMap(chave, nome, 640, 640, 64)))
  acoes().handleOpenSavedPath(`${pasta('map_cais')}/map.json`)
  await andar()
  await acoes().handleSave()
})
afterEach(() => {
  pararDeVigiar()
  esquecerOMapa()
  Reflect.deleteProperty(globalThis, '__TAURI_INTERNALS__')
})

it('do menu, o apagado não reabre e o renomeado abre com o nome novo; na tela do editor, o mapa segue o da memória', async () => {
  useMapStore.getState().addPin(PINO)
  expect(await acoes().abrirNaMesaPeloRoteiro(CAIS)).toEqual({ t: 'abriu' })
  expect(pinos(), 'na tela do editor o link não relê: o desenho está lá').toEqual(['uma hora de trabalho'])
  await acoes().handleSave()

  // O evento por salvar no Prelúdio ao lado do mapa iria embora com a tela: o mestre fica, com o painel aberto, até resolver.
  anotarRascunho('teste', 'Há um evento inventado por salvar.')
  acoes().handleGoHome()
  await andar()
  expect([app.editor, usePainelAoLado.getState().aberto]).toEqual([true, true])
  anotarRascunho('teste', null)

  acoes().handleGoHome()
  await andar()
  expect(app.editor).toBe(false)
  await renameMap('map_cais', 'Cais Novo')
  expect(await acoes().abrirNaMesaPeloRoteiro(CAIS, 'devolver')).toEqual({ t: 'abriu' })
  expect(useMapStore.getState().map.name).toBe('Cais Novo')
  await acoes().handleSave()
  expect(await noDisco()).toEqual(['Cais Novo', 'Torre'])

  acoes().handleGoHome()
  await andar()
  disco.apagar(pasta('map_cais'))
  expect(await acoes().abrirNaMesaPeloRoteiro(CAIS, 'devolver')).toMatchObject({ t: 'falhou', motivo: 'O mapa deste link não existe mais.' })
  expect(app.editor).toBe(false)
})

it('mapa mexido com o mestre no menu (a mesa aberta): pergunta antes, Salvar grava tudo e fica com o nome novo do card; apagado na lista, não volta pela metade', async () => {
  acoes().handleGoHome()
  await andar()
  useMapStore.getState().addPin(PINO)
  acoes().aoRenomearNoDisco('map_cais', await renameMap('map_cais', 'Cais Novo'))
  expect(await acoes().abrirNaMesaPeloRoteiro(CAIS, 'devolver')).toEqual({ t: 'decidir', mapa: 'Cais Novo' })
  expect([app.editor, pinos()]).toEqual([false, ['uma hora de trabalho']])

  expect(await acoes().abrirNaMesaPeloRoteiro(CAIS, 'salvar')).toEqual({ t: 'abriu' })
  expect([useMapStore.getState().map.name, pinos(), await noDisco()]).toEqual(['Cais Novo', ['uma hora de trabalho'], ['Cais Novo', 'Torre']])

  acoes().handleGoHome()
  await andar()
  useMapStore.getState().addPin({ ...PINO, id: 'outro' })
  disco.apagar(pasta('map_cais'))
  acoes().aoApagarDoDisco('map_cais')
  expect(hasUnsavedWork()).toBe(false)
  expect(await acoes().abrirNaMesaPeloRoteiro({ chave: 'map_torre', sceneId: '' }, 'devolver')).toEqual({ t: 'abriu' })
  expect(await noDisco()).toEqual(['Torre'])
})

it('"Descartar e sair" descarta: o desenho não volta, a pergunta não se repete, e o "Pôr no mapa" que esperava o clique acaba ali', async () => {
  useMapStore.getState().addPin(PINO)
  comecarColocacao(COLOCACAO)
  acoes().handleGoHome()
  expect(useColocacaoDoPreludio.getState().pendente, 'a pergunta ainda não foi respondida').not.toBeNull()
  await responder('onDiscardAndContinue')
  expect([app.editor, hasUnsavedWork(), useColocacaoDoPreludio.getState().pendente]).toEqual([false, false, null])

  expect(await acoes().abrirNaMesaPeloRoteiro(CAIS, 'devolver')).toEqual({ t: 'abriu' })
  expect(pinos()).toEqual([])

  // Abrir outro mapa por qualquer porta também acaba com a espera.
  comecarColocacao(COLOCACAO)
  acoes().handleOpenSavedPath(`${pasta('map_torre')}/map.json`)
  await andar()
  expect([useAdventureStore.getState().adventure?.name, useColocacaoDoPreludio.getState().pendente]).toEqual(['Torre', null])
})

it('com a mesa aberta, voltar do Prelúdio ao mesmo mapa volta pela memória, sem perguntar e sem perder o que os jogadores andaram', async () => {
  app.sala = true
  acoes().handleGoHome()
  await andar()
  // O que as jogadoras exploram também conta como "por salvar" (`mesaDaSalaNoApp.ts`), e o mestre não mexeu em nada.
  useMapStore.getState().addPin({ ...PINO, description: 'andaram até aqui' })
  expect(await acoes().abrirNaMesaPeloRoteiro(CAIS, 'devolver')).toEqual({ t: 'abriu' })
  expect([app.editor, pinos()]).toEqual([true, ['andaram até aqui']])
  // Outro mapa continua perguntando.
  acoes().handleGoHome()
  expect(await acoes().abrirNaMesaPeloRoteiro({ chave: 'map_torre', sceneId: '' }, 'devolver')).toMatchObject({ t: 'decidir' })
})

it('apagar pela lista o mapa em jogo: o mestre é avisado antes, e a sala fica sem mapa até ele abrir outro', async () => {
  expect(acoes().mapaEmJogo('map_cais'), 'sem a mesa aberta não há jogadores').toBe(false)
  app.sala = true
  expect([acoes().mapaEmJogo('map_cais'), acoes().mapaEmJogo('map_torre')]).toEqual([true, false])
  disco.apagar(pasta('map_cais'))
  acoes().aoApagarDoDisco('map_cais')
  expect(semMapaAberto()).toBe(true)
  acoes().handleOpenSavedPath(`${pasta('map_torre')}/map.json`)
  await andar()
  expect(semMapaAberto()).toBe(false)
})
