/**
 * VISUAL NOVO EM TODOS OS MAPAS (pedido de 23/12/2026: "deixa o ligar visual novo como padrão sempre ativado"). O mapa
 * antigo abre com ele em todas as cenas, sem virar trabalho não salvo; e o que o mestre desligou numa cena continua
 * desligado depois de salvar e reabrir.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData } from '../types/map'

const arquivos = new Map<string, string>()

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async (path: string, data: string) => {
    arquivos.set(path, data)
  }),
  rename: vi.fn(async (from: string, to: string) => {
    const conteudo = arquivos.get(from)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${from}`)
    arquivos.set(to, conteudo)
    arquivos.delete(from)
  }),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async (path: string) => arquivos.has(path)),
  readTextFile: vi.fn(async (path: string) => {
    const conteudo = arquivos.get(path)
    if (conteudo === undefined) throw new Error(`arquivo não existe: ${path}`)
    return conteudo
  }),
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

const { useAdventureStore, hasUnsavedWork } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { saveOpenMap, subscribeToDirtyFlag } = await import('./sessionStore')
const { restoreRecoveryCopy } = await import('./recoveryAutosave')
const { useVisualNovoSempre } = await import('./visualNovoSempreStore')
const { definirVisualNovoSempre } = await import('./visualNovo')
const { openMapFile, openMapFileFirst, saveMapToPath } = await import('../lib/mapFileIO')
const { createEmptyMap } = await import('../lib/mapFactory')
const { comVisualNovo, faltaVisualNovo } = await import('../lib/mapaNovo')
const { serializeMap } = await import('../lib/mapFile')
const { serializeAdventure } = await import('../lib/adventure')

subscribeToDirtyFlag()

const PASTA = 'C:/appdata/maps/map_vale'
const VALE = `${PASTA}/map.json`

/** Os dois mapas de antes de 22/12/2026, sem nenhum campo do visual novo: o Vale (aberto) e a Cripta (de fundo). */
function gravarAventuraDeAntes(): Map<string, string> {
  arquivos.set(VALE, serializeMap(createEmptyMap('map_vale', 'Vale', 30, 20, 64)))
  arquivos.set(`${PASTA}/scenes/s_cripta/map.json`, serializeMap(createEmptyMap('map_cripta', 'Cripta', 30, 20, 64)))
  const scenes = [
    { id: 's_vale', name: 'Vale', file: 'map.json' },
    { id: 's_cripta', name: 'Cripta', file: 'scenes/s_cripta/map.json' },
  ]
  arquivos.set(`${PASTA}/adventure.json`, serializeAdventure({ version: 1, id: 'adv', name: 'Vale', startSceneId: 's_vale', scenes }))
  return new Map(arquivos)
}

async function abrir(): Promise<void> {
  await useAdventureStore.getState().open(await openMapFileFirst(VALE))
}

const aberto = (): MapData => useMapStore.getState().map

function deFundo(): MapData {
  const slot = useAdventureStore.getState().cache.s_cripta
  if (slot?.status !== 'ok') throw new Error('a Cripta chegou do disco')
  return slot.map
}

beforeEach(() => {
  arquivos.clear()
  useAdventureStore.getState().reset()
  useVisualNovoSempre.getState().definir(true)
})

describe('visual novo em todos os mapas', () => {
  it('o mapa antigo abre com ele em todas as cenas, sem "não salvo", sem passo e sem tocar no arquivo; a chave desligada abre como antes', async () => {
    const noDisco = gravarAventuraDeAntes()

    await abrir()
    expect([aberto(), deFundo()].map(faltaVisualNovo), 'a cena aberta e a de fundo').toEqual([false, false])
    expect([aberto().sombras?.ligado, aberto().visualDasFichas?.ligado]).toEqual([true, true])
    expect([hasUnsavedWork(), useMapStore.getState().past.length], 'abrir não é editar').toEqual([false, 0])
    expect(arquivos, 'nada foi gravado').toEqual(noDisco)
    // Só aparência: o que muda a luz com a hora ou a regra do jogo segue com a chave de cada um.
    expect([useAdventureStore.getState().adventure?.agenda, aberto().movement?.terreno, aberto().efeitosNasFichas]).toEqual([undefined, undefined, undefined])

    // Recuperar depois de uma queda: a cópia é de antes, e a cena aberta e a de fundo voltam com ele.
    const semVisual = (id: string): MapData => createEmptyMap(id, 'Recuperado', 30, 20, 64)
    await restoreRecoveryCopy({ savedAtMs: 1, mapPath: VALE, map: semVisual('map_vale'), scenes: { s_cripta: semVisual('map_cripta') } }, openMapFile)
    expect([aberto(), deFundo()].map((m) => [m.name, faltaVisualNovo(m)])).toEqual([['Recuperado', false], ['Recuperado', false]])

    definirVisualNovoSempre(false)
    await abrir()
    expect([aberto(), deFundo()].map(faltaVisualNovo), 'com a chave desligada, o botão da cena volta a aparecer').toEqual([true, true])
    // Religar vale na hora para o que já está aberto, como na abertura: sem passo e sem "não salvo".
    definirVisualNovoSempre(true)
    expect([aberto(), deFundo()].map(faltaVisualNovo)).toEqual([false, false])
    expect([hasUnsavedWork(), useMapStore.getState().past.length]).toEqual([false, 0])
  })

  it('o que o mestre desligou na cena continua desligado depois de salvar e reabrir', async () => {
    gravarAventuraDeAntes()
    await abrir()
    const loja = useMapStore.getState()
    loja.mudarSombras({ ligado: false })
    loja.setLuzViva({ realce: { ligado: false, valor: 60 }, brilho: { ligado: false, valor: 50 } })
    loja.definirBordas({ beira: { ligado: false, valor: 60 } })
    loja.mudarCoberturas({ telhado: { ligado: false }, copa: { ligada: false } })
    loja.mudarVisualDasFichas({ ligado: false })
    const desligado = aberto()
    const campos = Object.keys(comVisualNovo(createEmptyMap('vazio', 'Vazio', 1, 1, 64))).filter((campo) => !(campo in createEmptyMap('vazio', 'Vazio', 1, 1, 64)))
    expect(campos.sort(), 'campo novo no visual novo entra neste teste').toEqual(['bordas', 'coberturas', 'luzViva', 'sombras', 'visualDasFichas'])

    await saveOpenMap((map) => saveMapToPath(map, VALE))
    await abrir()

    const { sombras, luzViva, bordas, coberturas, visualDasFichas } = aberto()
    expect([sombras?.ligado, luzViva?.realce?.ligado, luzViva?.brilho?.ligado, bordas?.beira?.ligado, coberturas?.telhado?.ligado, coberturas?.copa?.ligada, visualDasFichas?.ligado]).toEqual(
      Array.from({ length: 7 }, () => false),
    )
    expect({ sombras, luzViva, bordas, coberturas, visualDasFichas }, 'e o resto da escolha volta igual').toEqual({
      sombras: desligado.sombras,
      luzViva: desligado.luzViva,
      bordas: desligado.bordas,
      coberturas: desligado.coberturas,
      visualDasFichas: desligado.visualDasFichas,
    })
    expect(hasUnsavedWork()).toBe(false)
  })
})
