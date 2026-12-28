/**
 * OS TRENS NA IMAGEM EXPORTADA (28/12/2026): a dos jogadores é a mesma com e sem o trem que eles não podem ver, e do que está meio à
 * vista só sai o pedaço de fora. A do mestre leva todos.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Region, RegionPoint, Token, Trilho } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { createEmptyMap } from './mapFactory'
import { mapForImageExport } from './mapImageExport'
import { trensDaImagem } from './trensDaImagem'

const G = 50
const linha = (extra: Partial<Trilho> = {}): Trilho => ({ id: 'linha', nome: 'Rota do porto velho', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 64 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })), ...extra })
const caixa = (x1: number, x2: number): RegionPoint[] => [[x1, 3], [x2, 3], [x2, 9], [x1, 9]].map(([x, y]) => ({ x: x * G, y: y * G }))
const sala = (extra: Partial<Region>): Region => ({ id: 'sala', points: caixa(2, 60), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Depósito' }, ...extra })
const ficha = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: 6 * G, size: 1, image: null, ...extra })
/** A frente do trem a `pos` casas do começo da linha; a locomotiva e o vagão ficam atrás dela. */
const trem = (pos: number, extra: Partial<Trem> = {}): Trem => ({ id: 'trem', trilho: 'linha', pos, sentido: 1, velocidade: 6, vagoes: [{ id: 'v_loco', tipo: 'diesel' }, { id: 'v_fechado', tipo: 'fechado' }], ...extra })
const cena = (extra: Partial<MapData>): MapData => ({ ...createEmptyMap('m', 'Pátio', 70, 20, G), trilhos: [linha()], trens: [trem(30)], ...extra })

describe('trensDaImagem', () => {
  it('na dos jogadores só sai o que está à mostra, e a do mestre leva todos', () => {
    const TUNEL: Trilho = linha({ trechos: [{ jeito: 'tunel', de: 21, ate: 45 }] })
    const semTrem = (m: MapData): MapData => ({ ...m, trens: undefined })
    const escondidos: Record<string, MapData> = {
      'o trem oculto': cena({ trens: [trem(30, { secret: true })] }),
      'a linha oculta': cena({ trilhos: [linha({ secret: true })] }),
      'dentro do túnel': cena({ trilhos: [TUNEL], trens: [trem(43)], tokens: [ficha('bia', 38, { noTunel: 'trem' })] }),
      'a zona oculta': cena({ concealZones: [{ id: 'z', name: 'Depósito', points: caixa(2, 60), revealed: false }] }),
      'a sala secreta': cena({ regions: [sala({ secret: true })] }),
      'o telhado fechado': cena({ regions: [sala({ room: { shape: 'rect', name: 'Galpão', roof: true } })] }),
      'o terreno escondido deles': cena({ ocultasDoJogador: ['terreno'] }),
    }
    for (const [caso, mapa] of Object.entries(escondidos)) {
      expect(trensDaImagem(mapa, 0, true), caso).toEqual([])
      expect(trensDaImagem(mapa, 0, false).map(({ carro }) => carro.vagao.id), caso).toEqual(['v_loco', 'v_fechado'])
      // Quem vai nele por dentro do morro também não sai: a ficha no lugar contaria o trem.
      const deles = mapForImageExport(mapa, { grid: true, masterOnly: false })
      expect(semTrem(deles), caso).toEqual(semTrem(mapForImageExport({ ...semTrem(mapa), tokens: [] }, { grid: true, masterOnly: false })))
    }
    expect(mapForImageExport(escondidos['dentro do túnel'], { grid: true, masterOnly: true }).tokens.map((t) => t.id)).toEqual(['bia'])

    const pedacos = (mapa: MapData) => trensDaImagem(mapa, 0, true).map(({ carro, parte }) => [carro.vagao.id, parte])
    expect(pedacos(cena({}))).toEqual([['v_loco', [0, 16]], ['v_fechado', [0, 16]]])
    // Na boca do túnel, e na beira da zona, sai só o pedaço de fora do vagão; a locomotiva, já lá dentro, nem é contada.
    expect(pedacos(cena({ trilhos: [TUNEL], trens: [trem(31.5)] }))).toEqual([['v_fechado', [0, 14]]])
    const [cortado, ...resto] = pedacos(cena({ trens: [trem(31.5)], concealZones: [{ id: 'z', name: 'Mina', points: caixa(21, 60), revealed: false }] }))
    expect(resto).toEqual([])
    expect(cortado?.[0]).toBe('v_fechado')
    expect(cortado?.[1]?.[0]).toBe(0)
    expect(cortado?.[1]?.[1]).toBeLessThan(14)
    // Noutro andar não há trem.
    expect(trensDaImagem(cena({}), 1, false)).toEqual([])
  })
})
