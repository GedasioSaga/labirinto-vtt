import { expect, it } from 'vitest'
import { criarGastoDaSombra } from './orcamento'

it('a sombra gasta uma parte do quadro: 5 ms na tela lisa, mais no mapa que abre devagar, nunca além do teto nem depois de uma pausa', () => {
  let agora = 0
  const gastar = criarGastoDaSombra(() => agora)
  /** Os ms que a pintura recebe `passou` ms depois da anterior. */
  const recebe = (passou: number, sobraCoisa: boolean): number => {
    agora += passou
    let recebido = 0
    expect(gastar((ms) => ((recebido = ms), sobraCoisa))).toBe(sobraCoisa)
    return recebido
  }
  expect(recebe(0, true)).toBe(5)
  expect(recebe(16, true)).toBe(5)
  expect(recebe(30, true)).toBeCloseTo(9)
  expect(recebe(400, false)).toBe(12)
  // Terminou no quadro de antes: a próxima vez começa do mínimo, por mais que demore.
  expect(recebe(9000, true)).toBe(5)
})
