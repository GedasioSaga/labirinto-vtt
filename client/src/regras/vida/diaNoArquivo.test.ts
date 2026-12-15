import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { deserializeMap, serializeMap } from '../../lib/mapFile'
import type { MapData, Token } from '../../types/map'
import type { DiaDaFicha } from '../../types/mapa/diaDaFicha'

/** O jeito e o dia do `Token.vida` no arquivo (R2.1): ficha antiga lê igual, e torto sai sem levar a vida junto. */

const ficha = (id: string, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: 100, y: 100, size: 1, image: null, ...extra })

const DIA_DO_GUARDA: DiaDaFicha = {
  dia: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x: 100, y: 100 }, { x: 300, y: 100 }, { x: 300, y: 300 }] } },
  tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x: 100, y: 100 }, { x: 300, y: 100 }] } },
  noite: { faz: 'fica', onde: { t: 'ponto', x: 100, y: 100 } },
}

const idaEVolta = (map: MapData): MapData => deserializeMap(serializeMap(map))

describe('o jeito e o dia no arquivo (R2.1)', () => {
  it('a ficha sem vida e a do R0 voltam idênticas; a ficha com jeito e dia vai e volta igual', () => {
    const mapa: MapData = {
      ...createEmptyMap('m', 'Mapa', 20, 20, 50),
      tokens: [
        ficha('antiga'),
        ficha('do-r0', { vida: { sala: 'r1' } }),
        ficha('guarda', { vida: { jeito: 'guarda', dia: DIA_DO_GUARDA } }),
        ficha('vendedor', {
          vida: {
            jeito: 'vendedor',
            dia: {
              sempreIgual: true,
              dia: { faz: 'atende', onde: { t: 'movel', id: 'p-balcao', x: 220, y: 140 } },
              tarde: { faz: 'atende', onde: { t: 'movel', id: 'p-balcao', x: 220, y: 140 } },
              noite: { faz: 'dorme', onde: { t: 'ponto', x: 100, y: 100 } },
            },
          },
        }),
        ficha('bicho', { vida: { jeito: 'bicho', dia: { dia: { faz: 'passeia', onde: { t: 'perto', x: 1, y: 2, raio: 6 } }, tarde: { faz: 'passeia', onde: { t: 'sala', id: 'r1' } }, noite: { faz: 'dorme', onde: { t: 'ponto', x: 1, y: 2 } } } } }),
      ],
    }
    const volta = idaEVolta(mapa)
    expect(volta.tokens).toEqual(mapa.tokens)
    // Sem chave nova na ficha antiga, e a segunda volta grava igual à primeira.
    expect('vida' in (volta.tokens[0] ?? {})).toBe(false)
    expect(serializeMap(idaEVolta(volta))).toBe(serializeMap(volta))
  })

  it('torto sai sozinho: o jeito ou o dia torto some, e a vida e o resto da ficha ficam', () => {
    const torto = (vida: unknown): Token => ({ ...ficha('t'), vida } as unknown as Token) // o disco pode trazer qualquer coisa
    const ler = (vida: unknown): Token | undefined => idaEVolta({ ...createEmptyMap('m', 'M', 10, 10, 50), tokens: [torto(vida)] }).tokens[0]
    expect(ler({ jeito: 'dragao', dia: DIA_DO_GUARDA })?.vida).toEqual({ dia: DIA_DO_GUARDA })
    // Uma hora torta tira o dia inteiro (meio dia não vale); a ronda de um ponto só é torta.
    expect(ler({ jeito: 'guarda', dia: { ...DIA_DO_GUARDA, tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: [{ x: 1, y: 1 }] } } } })?.vida).toEqual({ jeito: 'guarda' })
    expect(ler({ jeito: 'morador', dia: { ...DIA_DO_GUARDA, noite: { faz: 'voa', onde: { t: 'ponto', x: 1, y: 1 } } } })?.vida).toEqual({ jeito: 'morador' })
    // A vida torta inteira (sala que não é id) sai, como no R0, e a ficha volta a ser a de sempre.
    const semVida = ler({ sala: 42, jeito: 'guarda' })
    expect(semVida?.name).toBe('t')
    expect(semVida !== undefined && 'vida' in semVida).toBe(false)
  })
})
