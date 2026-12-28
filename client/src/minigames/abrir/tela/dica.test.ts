// @vitest-environment node
/**
 * DICA DE OBJETIVO (METAS.md do estúdio, ajuste 2; porte de vitrine/dica.test.ts):
 * texto curto que diz como ganhar e uma área livre para ela em cada jogo,
 * dentro da tela, longe da vela e da boca e, no baú, junto das barrinhas que
 * ela explica (28/12/2026: no alto da parede ela ficava longe dos fechos).
 */
import { describe, expect, it } from 'vitest'
import { FIM_DAS_BARRINHAS } from '../../bau/arte'
import { JOGO_BAU } from '../../bau/jogo'
import { VELA_X } from '../cenario'
import { H, W } from '../desenho'
import { MAX_CARACTERES_DA_DICA } from '../tipos'
import { JOGOS_NA_TELA } from './jogos'

/** O halo da vela vai de VELA_X - 14 a VELA_X + 14 (cenario.ts). */
const HALO_DA_VELA = 14

/** Frases: trechos que terminam em ponto, exclamação ou interrogação. */
const frases = (s: string): number => (s.match(/[.!?](\s|$)/g) ?? []).length

describe('dica de objetivo', () => {
  for (const jogo of Object.values(JOGOS_NA_TELA)) {
    describe(jogo.nome, () => {
      it(`texto curto: até ${MAX_CARACTERES_DA_DICA} caracteres e 2 frases`, () => {
        expect(jogo.objetivo.trim()).toBe(jogo.objetivo)
        expect(jogo.objetivo.length).toBeGreaterThan(20)
        expect(jogo.objetivo.length).toBeLessThanOrEqual(MAX_CARACTERES_DA_DICA)
        expect(frases(jogo.objetivo)).toBeGreaterThanOrEqual(1)
        expect(frases(jogo.objetivo)).toBeLessThanOrEqual(2)
      })

      it('área inteira dentro da tela, à esquerda do halo da vela e sem a boca do recipiente', () => {
        const [x, y, w, h] = jogo.areaDaDica
        for (const v of [x, y, w, h]) expect(Number.isInteger(v)).toBe(true)
        expect(x).toBeGreaterThanOrEqual(0)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(x + w).toBeLessThanOrEqual(W)
        expect(y + h).toBeLessThanOrEqual(H)
        expect(x + w).toBeLessThanOrEqual(VELA_X - HALO_DA_VELA)
        const [bx, by] = jogo.boca
        expect(bx >= x && bx < x + w && by >= y && by < y + h).toBe(false)
      })
    })
  }

  it('baú: a dica fica no meio e logo abaixo das barrinhas, sem tapar nenhuma', () => {
    const [x, y, w] = JOGO_BAU.areaDaDica
    expect(x + w / 2).toBe(W / 2)
    // Um pixel é o contorno da barrinha.
    expect(y).toBeGreaterThan(FIM_DAS_BARRINHAS + 1)
    expect(y - FIM_DAS_BARRINHAS).toBeLessThanOrEqual(12)
  })
})
