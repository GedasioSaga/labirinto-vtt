import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import { sentaDaArea } from '../lib/vida/gente/area'
import type { MapData, Region } from '../types/map'
import { SENTA_LIGADO } from '../types/mapa/genteDeFundo'
import { useMapStore } from './mapStore'

/**
 * A ÁREA NOVA NASCE SENTANDO (volta 1 do conselho da V2, 18/12/2026): o dono mobiliava a loja, punha gente e ninguém
 * sentava, porque o Senta nascia desligado. A área criada agora grava `senta` ligado no arquivo; a área do mapa de antes,
 * sem o campo, abre e regrava igual, desligada, e trocar o nível dela não liga o Senta.
 */
const GRADE = 50

function sala(id: string, nome: string, x: number): Region {
  return { id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x, y: 0 }, { x: x + 400, y: 0 }, { x: x + 400, y: 300 }, { x, y: 300 }] }
}

/** O mapa de antes: a taverna com gente sem o campo `senta`, e a loja ainda sem gente. */
function mapaDeAntes(): MapData {
  return { ...createEmptyMap('m_senta', 'Senta', 20, 10, GRADE), regions: [sala('taverna', 'Taverna', 0), sala('loja', 'Loja', 500)], gente: [{ id: 'gente-taverna', sala: 'taverna', quantidade: 12 }] }
}

describe('Gente de fundo: a área nova nasce com o Senta ligado; a de antes fica como estava', () => {
  it('a loja nova ganha senta ligado no arquivo, num passo só do Ctrl+Z; a taverna de antes abre, muda de nível e regrava sem senta', () => {
    const arquivoDeAntes = serializeMap(mapaDeAntes())
    useMapStore.getState().loadMap(deserializeMap(arquivoDeAntes))
    // O mapa de antes abre e regrava igual, com a área desligada.
    expect(JSON.parse(serializeMap(useMapStore.getState().map))).toEqual(JSON.parse(arquivoDeAntes))
    const velha = () => useMapStore.getState().map.gente?.find((a) => a.sala === 'taverna')
    const antiga = velha()
    if (antiga === undefined) throw new Error('a área de antes não abriu')
    expect(antiga.senta).toBeUndefined()
    expect(sentaDaArea(antiga).ligado).toBe(false)

    // A área nova: o Senta ligado com os números de fábrica, gravado no arquivo.
    const passosAntes = useMapStore.getState().past.length
    useMapStore.getState().porGenteNaSala('loja', 'media')
    const nova = useMapStore.getState().map.gente?.find((a) => a.sala === 'loja')
    expect(nova?.senta).toEqual(SENTA_LIGADO)
    expect(useMapStore.getState().past.length).toBe(passosAntes + 1)
    const relida = deserializeMap(serializeMap(useMapStore.getState().map)).gente?.find((a) => a.sala === 'loja')
    expect(relida?.senta).toEqual(SENTA_LIGADO)

    // Trocar o nível da área de antes não liga o Senta dela.
    useMapStore.getState().porGenteNaSala('taverna', 'cheia')
    expect(velha()?.quantidade).toBe(40)
    expect(velha()?.senta).toBeUndefined()

    // Um Ctrl+Z por clique: o primeiro devolve o nível, o segundo tira a área nova inteira (com o Senta junto).
    useMapStore.getState().undo()
    useMapStore.getState().undo()
    expect(JSON.parse(serializeMap(useMapStore.getState().map))).toEqual(JSON.parse(arquivoDeAntes))
  })
})
