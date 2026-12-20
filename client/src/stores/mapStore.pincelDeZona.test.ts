import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region } from '../types/map'
import { QUANTIDADE_DO_NIVEL, SENTA_LIGADO } from '../types/mapa/genteDeFundo'
import { useMapStore } from './mapStore'

/**
 * O PINCEL DE ZONA (Cidade viva, B4): a pincelada sobre 2 salas é UM passo do Ctrl+Z, e o desfazer devolve as duas ao
 * que eram; a sala com gente só aponta para a zona pelo id, e desde a parte 6 (fatia c) a sala sem gente ganha a área
 * da zona na mesma pincelada (Média, com o Senta ligado).
 */
const GRADE = 50

function sala(id: string, nome: string, x: number): Region {
  return { id, tag: 'sala', fillColor: '#8a6a44', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: nome }, points: [{ x, y: 0 }, { x: x + 400, y: 0 }, { x: x + 400, y: 300 }, { x, y: 300 }] }
}

function mapa(): MapData {
  return {
    ...createEmptyMap('m_zona', 'Zona', 30, 10, GRADE),
    regions: [sala('cais', 'Cais', 0), sala('armazem', 'Armazém', 500), sala('beco', 'Beco', 1000)],
    gente: [
      { id: 'g-cais', sala: 'cais', quantidade: 24, fazer: 'assiste' },
      { id: 'g-armazem', sala: 'armazem', quantidade: 12 },
    ],
  }
}

describe('o pincel de zona na store do mapa', () => {
  it('a pincelada sobre 3 salas é 1 passo; a sala sem gente ganha a área da zona; o desfazer devolve as 3', () => {
    useMapStore.getState().loadMap(mapa())
    const antes = useMapStore.getState().map.gente
    const passos = useMapStore.getState().past.length

    const novas = useMapStore.getState().pintarZonaNasSalas(['cais', 'armazem', 'beco', 'cais'], 'z-porto')
    expect(novas).toEqual(['beco'])
    expect(useMapStore.getState().past.length).toBe(passos + 1)
    const depois = useMapStore.getState().map.gente ?? []
    expect(depois.map((a) => a.zona)).toEqual(['z-porto', 'z-porto', 'z-porto'])
    // Só o id: o que a área já tinha fica guardado (volta no "Só esta área").
    expect(depois[0]).toEqual({ id: 'g-cais', sala: 'cais', quantidade: 24, fazer: 'assiste', zona: 'z-porto' })
    expect(depois[2]).toEqual({ id: 'gente-beco-1', sala: 'beco', quantidade: QUANTIDADE_DO_NIVEL.media, zona: 'z-porto', senta: { ...SENTA_LIGADO } })

    // A mesma pincelada de novo não gasta passo.
    useMapStore.getState().pintarZonaNasSalas(['cais', 'armazem', 'beco'], 'z-porto')
    expect(useMapStore.getState().past.length).toBe(passos + 1)

    useMapStore.getState().undo()
    expect(useMapStore.getState().map.gente).toEqual(antes)
    expect(useMapStore.getState().past.length).toBe(passos)
  })

  it('"Só esta área" solta uma área da zona num passo e deixa a outra na zona', () => {
    useMapStore.getState().loadMap(mapa())
    useMapStore.getState().pintarZonaNasSalas(['cais', 'armazem'], 'z-porto')
    const passos = useMapStore.getState().past.length
    useMapStore.getState().soltarDaZona('g-cais')
    expect(useMapStore.getState().past.length).toBe(passos + 1)
    const gente = useMapStore.getState().map.gente ?? []
    expect(gente[0]).toEqual({ id: 'g-cais', sala: 'cais', quantidade: 24, fazer: 'assiste' })
    expect(gente[1]?.zona).toBe('z-porto')
  })
})
