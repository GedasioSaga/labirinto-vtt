/**
 * ABRIR NÃO SUJA (24/12/2026): um mapa antigo abria já pedindo para salvar, por causa do que a própria leitura completa.
 * Os dados são inventados (repositório público).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Adventure } from '../lib/adventure'
import { createEmptyMap } from '../lib/mapFactory'
import type { OpenedMapFile } from '../lib/mapFileIO'
import type { PastaAberta } from '../lib/pastasDeMapas'
import { novoPersonagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { hasUnsavedWork, useAdventureStore } from './adventureStore'
import { garantirMigracao } from './fichasNoAcervo'
import { useMapStore } from './mapStore'
import { subscribeToDirtyFlag } from './sessionStore'
import { useTokenLibraryStore } from './tokenLibraryStore'

const loja = () => useAdventureStore.getState()

/** Uma aventura de duas cenas, como a leitura a entrega; `mudou`: a conversão do portal antigo mexeu nas duas e na lista. */
function abertura(mudou: boolean): OpenedMapFile {
  const [praca, torre] = [createEmptyMap('map_praca', 'Praça', 12, 10, 50), createEmptyMap('map_torre', 'Torre', 12, 10, 50)]
  const adventure: Adventure = {
    version: 1,
    id: 'adv_antiga',
    name: 'Vila antiga',
    startSceneId: 's_praca',
    scenes: [
      { id: 's_praca', name: 'Praça', file: 'map.json' },
      { id: 's_torre', name: 'Torre', file: 'scenes/s_torre/map.json' },
    ],
  }
  return {
    path: 'C:/mapas/vila/map.json',
    map: praca,
    adventure,
    adventureDir: 'C:/mapas/vila',
    activeSceneId: 's_praca',
    scenes: [
      { entry: adventure.scenes[0], status: 'ok', map: praca },
      { entry: adventure.scenes[1], status: 'ok', map: torre },
    ],
    changedSceneIds: mudou ? ['s_praca', 's_torre'] : [],
    adventureChanged: mudou,
    legacySources: [],
  }
}

describe('abrir um mapa antigo não pede para salvar', () => {
  // Quem diz se o mapa ABERTO mudou é a assinatura que o app liga ao nascer (`App.tsx`).
  let desligar: () => void = () => undefined
  beforeAll(() => {
    desligar = subscribeToDirtyFlag()
  })
  afterAll(() => desligar())

  it('a ficha de NPC que ganha lugar no acervo ao abrir entra no próximo Salvar, e só', async () => {
    const pasta: PastaAberta = { chave: 'vila', pastaId: 'pasta_antiga', nome: 'Pasta antiga', proprio: false, sistemaDeRpg: SISTEMA_ONE_PIECE.id, personagens: [{ ...novoPersonagem(SISTEMA_ONE_PIECE, 'npc', 'Guarda da ponte'), id: 'p_guarda' }] }
    await loja().open(abertura(false), pasta)
    useTokenLibraryStore.setState({ podeOrganizar: true, pastas: [], itens: [] })
    expect(await garantirMigracao()).toBe(true)

    expect(loja().pasta?.fichasNoAcervo, 'a leitura completou a pasta').toBeDefined()
    expect(loja().pastaSuja, 'e o próximo Salvar a grava').toBe(true)
    expect(hasUnsavedWork(), 'mas ninguém mexeu em nada').toBe(false)

    loja().ajustarPersonagens(['p_guarda'], (ficha) => ({ ...ficha, nome: 'Guarda do cais' }))
    expect(hasUnsavedWork(), 'a mudança do mestre pede').toBe(true)
  })

  it('o portal antigo que virou cena também não, na cena aberta, na de fundo e na lista', async () => {
    await loja().open(abertura(true))
    expect(loja().dirty, 'as duas vão no próximo Salvar').toEqual({ s_praca: true, s_torre: true })
    expect(hasUnsavedWork()).toBe(false)

    loja().switchScene('s_torre')
    expect(hasUnsavedWork(), 'passear pelas cenas também não').toBe(false)
    const antes = useMapStore.getState().map
    useMapStore.getState().setMapSize(20, 15)
    expect(useMapStore.getState().map, 'o mestre mexeu mesmo').not.toBe(antes)
    expect(hasUnsavedWork(), 'a mudança do mestre pede').toBe(true)
    loja().switchScene('s_praca')
    expect(hasUnsavedWork(), 'a mudança segue por salvar depois de trocar de cena').toBe(true)
  })
})
