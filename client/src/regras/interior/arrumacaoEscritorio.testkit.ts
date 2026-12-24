import { expect } from 'vitest'
import { ateAsParedes, ehMesa, EPOCAS, maisRepetida, mobiliada, parte, salasDoAceite } from './comodosDaMesa.testkit'

/*
 * O ACEITE DA ARRUMAÇÃO DO ESCRITÓRIO (22/12/2026, item 17; `docs/design/referencias-casas/escritorio.md`): a sala passa
 * na régua do Mobiliar, a mesa de quem trabalha sai da parede na sala que tem lugar (EC-1), e 20 sementes não se repetem.
 * Vermelho antes, com o sorteio peça a peça: 80%, 53% e 20% sem falta, a mesa solta em 3% das salas de 9x7, e o L em 35%.
 */

const SEMENTES = 20
const TAMANHOS = [[4, 4], [6, 5], [9, 7]] as const
const SEM_FALTA = 0.9
/** O resto são os copistas em fileira e a repartição, que encostam mesas de propósito. */
const MESA_SOLTA_NA_GRANDE = 0.55
const SEM_FALTA_NO_L = 0.8

/** Põe a mesa solta com quem visita diante dela, passa na régua em 3 tamanhos e no L, e não se repete. */
export function aceiteDoEscritorio(): void {
  for (const tamanho of TAMANHOS) {
    const salas = salasDoAceite('escritorio', [tamanho], SEMENTES)
    expect(parte(salas, (s) => s.faltas.length === 0), `${tamanho.join('x')} sem falta`).toBeGreaterThanOrEqual(SEM_FALTA)
    expect(maisRepetida(salas), `${tamanho.join('x')} repetida`).toBe(1)
  }
  const grandes = salasDoAceite('escritorio', [[9, 7]], SEMENTES)
  expect(parte(grandes, (s) => s.moveis.some((p) => ehMesa(p) && ateAsParedes(s, p)[0] > 0.6))).toBeGreaterThanOrEqual(MESA_SOLTA_NA_GRANDE)

  const emL = Array.from({ length: SEMENTES }, (_, k) => mobiliada({ modelo: 'escritorio', semente: k + 1, epoca: EPOCAS[k % 2], largura: 8, altura: 7, emL: { aresta: 0, casa: 1 + (k % 6) } }))
  expect(parte(emL, (s) => s.faltas.length === 0), 'o L').toBeGreaterThanOrEqual(SEM_FALTA_NO_L)

  // Sem riqueza nem quantidade escolhidas, como no primeiro clique.
  expect(mobiliada({ modelo: 'escritorio', semente: 1, epoca: 'moderno', largura: 9, altura: 7, opcoes: {} }).faltas).toEqual([])
}
