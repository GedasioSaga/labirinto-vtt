import { expect } from 'vitest'
import { ateAsParedes, ehMesa, EPOCAS, maisRepetida, mobiliada, parte, salasDoAceite } from './comodosDaMesa.testkit'

/*
 * O ACEITE DA ARRUMAÇÃO DA DELEGACIA (22/12/2026, item 17; `docs/design/referencias-casas/delegacia.md`): a sala passa na
 * régua do Mobiliar, a mesa dos guardas fica no meio, com lugar em volta (PG-1), e 20 sementes não se repetem.
 * Vermelho antes, com o sorteio peça a peça: 93%, 45% e 20% sem falta, a mesa solta em metade das de 10x8, e o L em 45%.
 */

const SEMENTES = 20
const TAMANHOS = [[5, 4], [7, 6], [10, 8]] as const
const SEM_FALTA = 0.88
/** O resto são o alojamento, com a mesa entre as camas, e a recepção. */
const MESA_SOLTA_NA_GRANDE = 0.7
const SEM_FALTA_NO_L = 0.95

/** Põe a mesa da guarda no meio e as armas na parede, passa na régua em 3 tamanhos e no L, e não se repete. */
export function aceiteDaDelegacia(): void {
  for (const tamanho of TAMANHOS) {
    const salas = salasDoAceite('delegacia', [tamanho], SEMENTES)
    expect(parte(salas, (s) => s.faltas.length === 0), `${tamanho.join('x')} sem falta`).toBeGreaterThanOrEqual(SEM_FALTA)
    expect(maisRepetida(salas), `${tamanho.join('x')} repetida`).toBe(1)
  }
  const grandes = salasDoAceite('delegacia', [[10, 8]], SEMENTES)
  expect(parte(grandes, (s) => s.moveis.some((p) => ehMesa(p) && ateAsParedes(s, p)[0] > 0.6))).toBeGreaterThanOrEqual(MESA_SOLTA_NA_GRANDE)

  const emL = Array.from({ length: SEMENTES }, (_, k) => mobiliada({ modelo: 'delegacia', semente: k + 1, epoca: EPOCAS[k % 2], largura: 8, altura: 7, emL: { aresta: 0, casa: 1 + (k % 6) } }))
  expect(parte(emL, (s) => s.faltas.length === 0), 'o L').toBeGreaterThanOrEqual(SEM_FALTA_NO_L)

  // Sem riqueza nem quantidade escolhidas, como no primeiro clique.
  expect(mobiliada({ modelo: 'delegacia', semente: 1, epoca: 'moderno', largura: 10, altura: 8, opcoes: {} }).faltas).toEqual([])
}
