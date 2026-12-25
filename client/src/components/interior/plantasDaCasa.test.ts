import { expect, it } from 'vitest'
import { separarOQueNaoCoube } from './plantasDaCasa'
import { textoDoQueNaoCoube } from './rotulosDaPlanta'

it('o que não coube em nenhuma planta se diz uma vez; o cartão fica só com o que falta nele', () => {
  expect(separarOQueNaoCoube([['jantar'], ['despensa', 'jantar'], ['jantar']])).toEqual({ emNenhuma: ['jantar'], porPlanta: [[], ['despensa'], []] })
  expect(separarOQueNaoCoube([['jantar'], []])).toEqual({ emNenhuma: [], porPlanta: [['jantar'], []] })
  expect(separarOQueNaoCoube([['jantar']])).toEqual({ emNenhuma: [], porPlanta: [['jantar']] })
  expect(separarOQueNaoCoube([])).toEqual({ emNenhuma: [], porPlanta: [] })
  // A casa grande de um quarto só, que completa a tela, diz o que falta nela.
  expect(textoDoQueNaoCoube(['segundoQuarto'])).toBe('Ficou sem: segundo quarto')
  expect(textoDoQueNaoCoube(['jantar', 'segundoQuarto'])).toBe('Ficou sem: sala de jantar, segundo quarto')
})
