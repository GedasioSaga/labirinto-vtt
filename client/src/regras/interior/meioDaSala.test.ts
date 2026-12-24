import { describe, expect, it } from 'vitest'
import type { Prop } from '../../types/map'
import { ateAsParedes, EPOCAS, maisRepetida, mobiliada, parte, salasDoAceite, type SalaMobiliada } from './comodosDaMesa.testkit'
import { ehMovelDoChao } from '../../lib/doMobilia/catalogo'

/*
 * O ACEITE DO MEIO DA SALA (24/12/2026, item 17): a loja, a cozinha, a taverna e a sala de estar saem do clique com
 * alguma coisa no meio, e não só encostadas ("monte de objeto aleatório", o dono), e passam na régua do Mobiliar
 * (`regua/tabela.ts`) em 3 tamanhos, no L e sem nenhuma opção escolhida, como no primeiro clique.
 * Vermelho antes, com `comOMeioDaSala` devolvendo a sala como veio: sem falta em 6% a 79% por tamanho, e no L em 13% a 25%.
 */

const SEMENTES = 24
type DoMeio = 'loja' | 'cozinha' | 'taverna' | 'salaDeEstar'
const TAMANHOS: Readonly<Record<DoMeio, readonly (readonly [number, number])[]>> = {
  loja: [[5, 4], [7, 6], [9, 8]], cozinha: [[4, 4], [6, 5], [8, 6]], taverna: [[8, 6], [12, 9], [16, 12]], salaDeEstar: [[5, 4], [7, 5], [9, 7]],
}
const EM_L: Readonly<Record<DoMeio, readonly [number, number]>> = { loja: [9, 8], cozinha: [8, 7], taverna: [14, 11], salaDeEstar: [9, 8] }
const GALPAO = [9, 8] as const
const SEM_FALTA = 0.88
const SEM_FALTA_NO_L = 0.9
/** Quantas das 48 salas de um tamanho podem sair com os móveis nos mesmos lugares: na de 16 a 20 casas não há muito por onde variar. */
const REPETIDAS = 2
/** Da parede até a caixa do móvel, em casas: a partir disto ele está no meio, e não encostado. */
const SOLTO = 0.6
const COM_O_MEIO = 0.95

const noMeio = (s: SalaMobiliada, p: Prop): boolean => p.mobilia !== undefined && !ehMovelDoChao(p.mobilia) && ateAsParedes(s, p)[0] > SOLTO

describe('o meio da sala', () => {
  it('loja, cozinha, taverna, sala de estar e o depósito grande ganham o que falta no meio, passam na régua e não se repetem', { timeout: 240_000 }, () => {
    for (const modelo of ['loja', 'cozinha', 'taverna', 'salaDeEstar'] as const) {
      for (const tamanho of TAMANHOS[modelo]) {
        const salas = salasDoAceite(modelo, [tamanho], SEMENTES)
        const onde = `${modelo} ${tamanho.join('x')}`
        expect(parte(salas, (s) => s.faltas.length === 0), `${onde} sem falta`).toBeGreaterThanOrEqual(SEM_FALTA)
        expect(maisRepetida(salas), `${onde} repetida`).toBeLessThanOrEqual(REPETIDAS)
        if (tamanho !== TAMANHOS[modelo][0]) expect(parte(salas, (s) => s.moveis.some((p) => noMeio(s, p))), `${onde} com o meio`).toBeGreaterThanOrEqual(COM_O_MEIO)
      }
      const [largura, altura] = EM_L[modelo]
      const emL = Array.from({ length: SEMENTES }, (_, k) => mobiliada({ modelo, semente: k + 1, epoca: EPOCAS[k % 2], largura, altura, emL: { aresta: 0, casa: 1 + (k % 6) } }))
      expect(parte(emL, (s) => s.faltas.length === 0), `${modelo} no L`).toBeGreaterThanOrEqual(SEM_FALTA_NO_L)
      const meio = TAMANHOS[modelo][1]
      expect(mobiliada({ modelo, semente: 1, epoca: 'medieval', largura: meio[0], altura: meio[1], opcoes: {} }).faltas, `${modelo} no primeiro clique`).toEqual([])
    }
    // O depósito grande tem fileiras no meio, com o corredor em volta (24/12/2026; antes, 67% sem falta e 69% com o meio).
    const galpoes = salasDoAceite('deposito', [GALPAO], SEMENTES)
    expect(parte(galpoes, (s) => s.moveis.some((p) => noMeio(s, p))), 'depósito grande com o meio').toBeGreaterThanOrEqual(COM_O_MEIO)
    expect(parte(galpoes, (s) => s.faltas.length === 0), 'depósito grande sem falta').toBeGreaterThanOrEqual(COM_O_MEIO)
  })
})
