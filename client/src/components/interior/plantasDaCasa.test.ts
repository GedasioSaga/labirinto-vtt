import { expect, it } from 'vitest'
import { separarOQueNaoCoube } from './plantasDaCasa'

it('o que não coube em nenhuma planta se diz uma vez; o cartão fica só com o que falta nele', () => {
  expect(separarOQueNaoCoube([['jantar'], ['despensa', 'jantar'], ['jantar']])).toEqual({ emNenhuma: ['jantar'], porPlanta: [[], ['despensa'], []] })
  expect(separarOQueNaoCoube([['jantar'], []])).toEqual({ emNenhuma: [], porPlanta: [['jantar'], []] })
  expect(separarOQueNaoCoube([['jantar']])).toEqual({ emNenhuma: [], porPlanta: [['jantar']] })
  expect(separarOQueNaoCoube([])).toEqual({ emNenhuma: [], porPlanta: [] })
})
