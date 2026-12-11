/**
 * DADO SALVO COM VERSÃO DE VERDADE (docs/planos/arrumacao-2026-12/PLANO.md,
 * Fase 2, item 3), parte da aventura e do mapa: o arquivo gravado por um app
 * mais novo abre, e o Salvar não grava por cima (gravar apagaria os campos que
 * esta versão não conhece). O Salvar é o `flush` da aventura, o mesmo do App.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ADVENTURE_VERSION, parseAdventure, serializeAdventure, type Adventure } from './adventure'
import { openMapFileFirst } from './mapFileIO'
import { createEmptyMap } from './mapFactory'
import { serializeMap } from './mapFile'
import { parseRecoveryCopy, serializeRecoveryCopy } from './recoveryCopy'
import { disco } from './discoDeMentira.testkit'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'

vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/appdata',
  join: async (...partes: string[]) => partes.join('/'),
  dirname: async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/')),
  sep: () => '/',
}))
vi.mock('@tauri-apps/api/core', async (importOriginal) => ({ ...(await importOriginal<typeof import('@tauri-apps/api/core')>()), invoke: async () => undefined }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: async () => null, open: async () => null }))
vi.mock('@tauri-apps/plugin-fs', async () => (await import('./discoDeMentira.testkit')).pluginFsDeMentira)

const PASTA = 'C:/appdata/maps/adv_futuro'
const ARQUIVO_DA_AVENTURA = `${PASTA}/adventure.json`
const ARQUIVO_DO_MAPA = `${PASTA}/map.json`
/** Um formato que nenhuma versão deste app conhece. */
const FORMATO_DO_FUTURO = 999

function aventura(version: number): Adventure {
  return { version, id: 'adv_futuro', name: 'Ilha do Futuro', startSceneId: 's_praia', scenes: [{ id: 's_praia', name: 'Praia', file: 'map.json' }] }
}

/** Grava os dois arquivos como um app mais novo gravaria: com o número e um campo que esta versão não conhece. */
function gravarNoDisco(versaoDaAventura: number, versaoDoMapa: number | null): { aventura: string; mapa: string } {
  const mapa = JSON.parse(serializeMap(createEmptyMap('map_praia', 'Praia', 640, 640, 64))) as Record<string, unknown>
  const textoDoMapa = JSON.stringify(versaoDoMapa === null ? mapa : { ...mapa, versaoDoFormato: versaoDoMapa, campoDoFuturo: { mares: 3 } })
  const textoDaAventura = JSON.stringify({ ...aventura(versaoDaAventura), campoDoFuturo: ['luas'] }, null, 2)
  disco.pastas.add(PASTA)
  disco.textos.set(ARQUIVO_DA_AVENTURA, textoDaAventura)
  disco.textos.set(ARQUIVO_DO_MAPA, textoDoMapa)
  return { aventura: textoDaAventura, mapa: textoDoMapa }
}

async function abrirComoOApp(): Promise<void> {
  await useAdventureStore.getState().open(await openMapFileFirst(ARQUIVO_DO_MAPA, true), null)
}

beforeEach(() => {
  disco.limpar()
  useAdventureStore.getState().reset()
})

describe('adventure.json com número de formato', () => {
  it('caracterização: a aventura de hoje grava o número conhecido e volta igual', () => {
    const texto = serializeAdventure(aventura(ADVENTURE_VERSION))
    expect(JSON.parse(texto).version).toBe(ADVENTURE_VERSION)
    expect(parseAdventure(texto)).toEqual(aventura(ADVENTURE_VERSION))
  })

  it('versão 999: abre, e o Salvar é recusado sem tocar em nenhum arquivo', async () => {
    const antes = gravarNoDisco(FORMATO_DO_FUTURO, null)
    await abrirComoOApp()
    expect(useAdventureStore.getState().adventure?.scenes.map((cena) => cena.id)).toEqual(['s_praia'])
    await expect(useAdventureStore.getState().flush([])).rejects.toThrow(/versão mais nova/)
    expect(disco.textos.get(ARQUIVO_DA_AVENTURA)).toBe(antes.aventura)
    expect(disco.textos.get(ARQUIVO_DO_MAPA)).toBe(antes.mapa)
  })
})

describe('map.json com número de formato', () => {
  it('caracterização: mapa sem campo novo continua sem o número', () => {
    expect(JSON.parse(serializeMap(createEmptyMap('m', 'M', 640, 640, 64)))).not.toHaveProperty('versaoDoFormato')
  })

  it('versão 999: abre, o Salvar é recusado e o arquivo fica intacto; a cópia de recuperação guarda o número', async () => {
    const antes = gravarNoDisco(ADVENTURE_VERSION, FORMATO_DO_FUTURO)
    await abrirComoOApp()
    const aberto = useMapStore.getState().map
    expect(aberto.id).toBe('map_praia')
    await expect(useAdventureStore.getState().flush([])).rejects.toThrow(/versão mais nova/)
    expect(disco.textos.get(ARQUIVO_DO_MAPA)).toBe(antes.mapa)
    expect(disco.textos.get(ARQUIVO_DA_AVENTURA)).toBe(antes.aventura)
    // Recuperar não pode virar a porta dos fundos: o mapa recuperado continua marcado como de app mais novo.
    const copia = parseRecoveryCopy(serializeRecoveryCopy({ savedAtMs: 1, mapPath: ARQUIVO_DO_MAPA, map: aberto, scenes: {} }))
    expect(copia?.map.versaoDoFormato).toBe(FORMATO_DO_FUTURO)
  })
})
