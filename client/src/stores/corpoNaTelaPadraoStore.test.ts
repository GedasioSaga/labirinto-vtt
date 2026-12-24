/**
 * O CORPO NA TELA LIGADO POR PADRÃO (pedido de 24/12/2026): vale em toda aventura que ainda não escolheu os efeitos dela,
 * nova ou antiga, sem virar trabalho não salvo; a que escolheu fica com o dela.
 */
import { beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { CorpoNaTela } from '../regras/corpoNaTela'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))

const { hasUnsavedWork, useAdventureStore } = await import('./adventureStore')
const { subscribeToDirtyFlag } = await import('./sessionStore')
const { corpoNaTelaQueVale, criarCorpoPorPadraoStore, useCorpoPorPadrao } = await import('./corpoNaTelaPadraoStore')

subscribeToDirtyFlag()

const ESCOLHAS: CorpoNaTela = { vidaBaixa: { ligado: true, forca: 80, limiar: 35 }, bebado: { ligado: true, forca: 40 } }
const DELA: CorpoNaTela = { veneno: { ligado: true, forca: 20 } }
const PASTA = 'C:/appdata/maps/map_torre'

function abrir(corpoNaTela?: CorpoNaTela): void {
  const cenas = [{ id: 'salao', name: 'Salão', file: 'map.json' }]
  const salao = createEmptyMap('map_salao', 'Salão', 20, 16, 64)
  void useAdventureStore.getState().open({
    path: `${PASTA}/map.json`,
    map: salao,
    adventure: { version: 1, id: 'adv_torre', name: 'Torre', startSceneId: 'salao', scenes: cenas, ...(corpoNaTela === undefined ? {} : { corpoNaTela }) },
    adventureDir: PASTA,
    activeSceneId: 'salao',
    scenes: cenas.map((entry) => ({ entry, status: 'ok' as const, map: salao })),
    changedSceneIds: [],
    adventureChanged: false,
    legacySources: [],
  })
}

const queVale = () => corpoNaTelaQueVale(useAdventureStore.getState().adventure)

beforeEach(() => {
  useCorpoPorPadrao.getState().esquecer()
  useAdventureStore.getState().reset()
})

it('vale em toda aventura que não escolheu, sem acender "não salvo"; quem escolheu fica com o dela; esquecer volta ao de fábrica', () => {
  useCorpoPorPadrao.getState().guardar(ESCOLHAS)
  abrir()
  expect(queVale()).toEqual(ESCOLHAS)
  expect(useAdventureStore.getState().adventure?.corpoNaTela).toBeUndefined()
  expect(hasUnsavedWork()).toBe(false)

  abrir(DELA)
  expect(queVale()).toEqual(DELA)

  // Programa fechado e aberto de novo: o que ficou guardado neste computador continua valendo, e esquecer apaga de lá.
  const guardado = new Map<string, string>()
  const armazem = { getItem: (k: string) => guardado.get(k) ?? null, setItem: (k: string, v: string) => void guardado.set(k, v), removeItem: (k: string) => void guardado.delete(k) }
  criarCorpoPorPadraoStore(armazem).getState().guardar(ESCOLHAS)
  expect(criarCorpoPorPadraoStore(armazem).getState().padrao).toEqual(ESCOLHAS)
  criarCorpoPorPadraoStore(armazem).getState().esquecer()
  expect(criarCorpoPorPadraoStore(armazem).getState().padrao).toBeNull()

  abrir()
  useCorpoPorPadrao.getState().esquecer()
  expect(queVale()).toBeUndefined()
})
