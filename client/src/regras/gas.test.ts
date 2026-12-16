/**
 * GÁS PINTADO, a regra (`regras/gas.ts`): pintar, apagar e a ENTRADA de uma
 * ficha (uma pergunta por entrada: ficar dentro não conta, sair e voltar conta).
 */
import { describe, expect, it } from 'vitest'
import type { GasDaCena } from '../types/mapa/gas'
import { casasDoPincel, comPincelada, entrouNoGas, gasEm, quantasCasas, type PinceladaDeGas } from './gas'

const CASA = 50
const MEDIDA = { casa: CASA, largura: 1000, altura: 500 }
const VERDE = '#6fa452'
const ROXO = '#8a4fc4'
let proximo = 0
const novoId = (): string => `gas-${(proximo += 1)}`
const centro = (x: number, y: number) => ({ x: x * CASA + CASA / 2, y: y * CASA + CASA / 2 })

function pintar(gas: GasDaCena | undefined, pincelada: Partial<PinceladaDeGas> & Pick<PinceladaDeGas, 'casas'>): GasDaCena | undefined {
  const nova = comPincelada(gas, { modo: 'pincel', cor: VERDE, piso: 0, ...pincelada }, MEDIDA, novoId)
  if (nova === null) throw new Error('a pincelada não mudou nada')
  return nova
}

describe('Gás pintado: pincel, borracha e entrada', () => {
  it('o pincel põe as casas, outra cor vira outro gás e toma a casa, a borracha tira e o vazio some', () => {
    const tres = pintar(undefined, { casas: [[2, 2], [3, 2], [4, 2]] })
    expect(tres?.gases).toHaveLength(1)
    expect(gasEm(tres, centro(3, 2), 0)?.cor).toBe(VERDE)
    expect(gasEm(tres, centro(5, 2), 0)).toBeNull()
    // Outro andar não tem gás.
    expect(gasEm(tres, centro(3, 2), 1)).toBeNull()
    // Pintar de novo onde já há gás da mesma cor não é passo do desfazer.
    expect(comPincelada(tres, { casas: [[3, 2]], modo: 'pincel', cor: VERDE, piso: 0 }, MEDIDA, novoId)).toBeNull()

    const comRoxo = pintar(tres, { casas: [[4, 2]], cor: ROXO })
    expect(comRoxo?.gases).toHaveLength(2)
    expect(gasEm(comRoxo, centro(4, 2), 0)?.cor).toBe(ROXO)
    const verde = comRoxo?.gases.find((g) => g.cor === VERDE)
    expect(comRoxo !== undefined && verde !== undefined ? quantasCasas(comRoxo, verde, 0) : -1).toBe(2)

    const apagado = comPincelada(comRoxo, { casas: [[2, 2], [3, 2], [4, 2]], modo: 'borracha', cor: VERDE, piso: 0 }, MEDIDA, novoId)
    expect(apagado).toBeUndefined()
    // Borracha onde não há gás: nada mudou.
    expect(comPincelada(tres, { casas: [[9, 9]], modo: 'borracha', cor: VERDE, piso: 0 }, MEDIDA, novoId)).toBeNull()
  })

  it('o pincel de 1 é a casa do ponto; o de 3 cobre 3 x 3 em volta dela', () => {
    expect(casasDoPincel(centro(5, 5), 1, CASA)).toEqual([[5, 5]])
    expect(casasDoPincel(centro(5, 5), 3, CASA)).toHaveLength(9)
    expect(casasDoPincel(centro(5, 5), 3, CASA)).toContainEqual([4, 4])
  })

  it('pergunta na entrada, não enquanto fica dentro, e de novo quando sai e volta', () => {
    const gas = pintar(undefined, { casas: [[2, 2], [3, 2]] })
    const fora = centro(0, 2)
    const dentro = centro(2, 2)
    const maisDentro = centro(3, 2)
    const cores = (gases: readonly { cor: string }[]) => gases.map((g) => g.cor)
    expect(cores(entrouNoGas(fora, dentro, gas, 0))).toEqual([VERDE])
    expect(entrouNoGas(dentro, maisDentro, gas, 0)).toEqual([])
    expect(entrouNoGas(maisDentro, maisDentro, gas, 0)).toEqual([])
    expect(entrouNoGas(maisDentro, fora, gas, 0)).toEqual([])
    expect(cores(entrouNoGas(fora, maisDentro, gas, 0))).toEqual([VERDE])
    // Outro andar: a ficha lá em cima não entra no gás do térreo.
    expect(entrouNoGas(fora, dentro, gas, 1)).toEqual([])
  })

  it('quem ATRAVESSA o corredor de gás num passo só também é perguntado, uma vez por gás', () => {
    // Corredor de 2 casas (2 e 3) e um gás roxo na casa 6: a ficha vai da casa 1 à 4, e depois da 1 à 7.
    const corredor = pintar(pintar(undefined, { casas: [[2, 2], [3, 2]] }), { casas: [[6, 2]], cor: ROXO })
    expect(entrouNoGas(centro(1, 2), centro(4, 2), corredor, 0).map((g) => g.cor)).toEqual([VERDE])
    expect(entrouNoGas(centro(1, 2), centro(7, 2), corredor, 0).map((g) => g.cor)).toEqual([VERDE, ROXO])
    // Saindo de dentro do verde e passando pelo roxo: só o roxo.
    expect(entrouNoGas(centro(3, 2), centro(7, 2), corredor, 0).map((g) => g.cor)).toEqual([ROXO])
  })
})
