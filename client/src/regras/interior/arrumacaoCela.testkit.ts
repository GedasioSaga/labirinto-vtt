import { expect } from 'vitest'
import { ateAsParedes, ehCama, EPOCAS, maisRepetida, mobiliada, parte, salasDoAceite } from './comodosDaMesa.testkit'

/*
 * O ACEITE DA ARRUMAÇÃO DA CELA (22/12/2026, item 17; `docs/design/referencias-casas/cela.md`): a sala passa na régua do
 * Mobiliar, onde se dorme fica no canto (CE-1), e as sementes não se repetem na cela que tem lugar para variar.
 * Vermelho antes, com o sorteio peça a peça: 47% sem falta na 5x5 e 10% no L.
 */

const SEMENTES = 20
const NOVE_CASAS = [3, 3] as const
const TAMANHOS = [[4, 3], [5, 5]] as const
const SEM_FALTA = 0.95
const NO_CANTO = 0.75
const DO_CANTO = 0.45
/** Na 4x3 cabem poucos jeitos: até 3 das 40 salas saem iguais. */
const IGUAIS_NA_PEQUENA = 3

/** Põe a cama no canto, passa na régua em 3 tamanhos e no L, e varia. */
export function aceiteDaCela(): void {
  // Cela sem cama não é cela, nem com as portas em paredes vizinhas (24/12/2026: antes, 31 das 240 da régua sem onde deitar).
  const apertadas = salasDoAceite('cela', [NOVE_CASAS], SEMENTES)
  expect(parte(apertadas, (s) => s.moveis.some(ehCama)), '3x3 com onde deitar').toBe(1)
  expect(parte(apertadas, (s) => s.faltas.length === 0), '3x3 sem falta').toBeGreaterThanOrEqual(SEM_FALTA)
  for (const tamanho of TAMANHOS) {
    const salas = salasDoAceite('cela', [tamanho], SEMENTES)
    expect(parte(salas, (s) => s.faltas.length === 0), `${tamanho.join('x')} sem falta`).toBeGreaterThanOrEqual(SEM_FALTA)
    expect(maisRepetida(salas), `${tamanho.join('x')} repetida`).toBeLessThanOrEqual(tamanho[0] === 4 ? IGUAIS_NA_PEQUENA : 1)
  }
  // As 2 paredes mais perto da cama são as do canto dela.
  const grandes = salasDoAceite('cela', [[5, 5]], SEMENTES)
  expect(parte(grandes, (s) => s.moveis.some((p) => ehCama(p) && ateAsParedes(s, p)[1] < DO_CANTO)), 'cama no canto').toBeGreaterThanOrEqual(NO_CANTO)

  const emL = Array.from({ length: SEMENTES }, (_, k) => mobiliada({ modelo: 'cela', semente: k + 1, epoca: EPOCAS[k % 2], largura: 8, altura: 7, emL: { aresta: 0, casa: 1 + (k % 6) } }))
  expect(parte(emL, (s) => s.faltas.length === 0), 'o L').toBeGreaterThanOrEqual(SEM_FALTA)

  // Sem riqueza nem quantidade escolhidas, como no primeiro clique.
  expect(mobiliada({ modelo: 'cela', semente: 1, epoca: 'moderno', largura: 5, altura: 5, opcoes: {} }).faltas).toEqual([])
}
