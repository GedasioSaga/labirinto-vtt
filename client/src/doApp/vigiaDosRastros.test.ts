import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { marcarPasso, rastrosDe } from '../regras/rastros'
import type { MapData, Token } from '../types/map'
import { passosDasFichas } from './vigiaDosRastros'

/** O VIGIA DOS RASTROS: a ficha que os jogadores não veem não deixa a pegada que contaria onde ela anda. */
const GRID = 50
const praca = (x: number, extra: Partial<Token>, doMapa: Partial<MapData> = {}): MapData => ({
  ...createEmptyMap('m', 'Praça', 40, 16, GRID),
  tokens: [{ id: 'npc', characterId: null, name: 'Espião', x, y: 325, size: 1, image: null, ...extra }],
  rastros: { ligado: true, duracaoMin: 20, pegadas: true, quem: 'todos' },
  ...doMapa,
})
/** Quantas marcas ficam quando o mestre arrasta o NPC 4 casas. */
const marcas = (extra: Partial<Token>, doMapa: Partial<MapData> = {}): number => {
  const depois = praca(725, extra, doMapa)
  return passosDasFichas(praca(525, extra, doMapa), depois).reduce(
    (soma, passo) => soma + marcarPasso([], passo, rastrosDe(depois.rastros), { grid: GRID, agora: 1, proximoId: 1, molhada: null }).marcas.length,
    0,
  )
}

describe('o vigia dos rastros', () => {
  it('com "Todos", o NPC à vista marca as 4 casas; o escondido, o secreto e o de camada que os jogadores não veem, nenhuma', () => {
    expect(marcas({})).toBe(4)
    expect(marcas({ hidden: true }), 'escondido').toBe(0)
    expect(marcas({ secret: true }), 'secreto').toBe(0)
    expect(marcas({}, { ocultasDoJogador: ['tokens'] }), 'camada').toBe(0)
  })
})
