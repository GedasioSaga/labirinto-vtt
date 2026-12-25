import { expect, it } from 'vitest'
import { lugarDaPilula } from './lugarDaPilula'

/** O motivo da recusa ("Fora do alcance") sai em cima do anel da mira e desvia da barra e da carta do tiro. */
const TELA = { largura: 1280, altura: 720 }
const ANEL = { x: 640, y: 170 }

it('o motivo da mira sai em cima do anel; com a barra ou a carta ali, vai para onde se lê', () => {
  const onde = (caixas: Parameters<typeof lugarDaPilula>[4], anel = ANEL, raio = 40) => lugarDaPilula(anel, raio, 120, TELA, caixas)
  expect(onde([])).toEqual({ x: 640, y: 108 })
  // A barra em cima: embaixo do anel.
  const barra = { x: 430, y: 70, largura: 420, altura: 60 }
  expect(onde([barra])).toEqual({ x: 640, y: 232 })
  // A barra e a carta tomam os dois lugares: logo abaixo da última caixa.
  const carta = { x: 430, y: 138, largura: 420, altura: 240 }
  expect(onde([barra, carta])).toEqual({ x: 640, y: 398 })
  // Na beira da tela, o texto inteiro cabe nela.
  expect(onde([], { x: 1275, y: 20 })).toEqual({ x: 1212, y: 82 })
})
