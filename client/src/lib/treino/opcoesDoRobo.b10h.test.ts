// @vitest-environment node
/**
 * B10h do balanceador (docs/design/balanceador-completo/PLANO.md, "Ficou da B10f" (d) e "Fica para a publicação" (2)): a
 * frase da Esperta no menu "O que considerar" diz tudo o que ela faz além da Simples, um trecho por coisa que o robô sabe.
 */
import { describe, expect, it } from 'vitest'
import { ESTRATEGIAS_NO_MENU } from './opcoesDoRobo'

/** Os trechos que a frase precisa ter (o mapa, as formas, o gasto na hora, o abate, a tabela à mão, o "Só se"). */
const TRECHOS = ['troca de lugar', 'Resgate', 'Muralha', 'armadilha', 'saltos', 'ordem das cartas', 'troca e desfaz a forma', 'acumulador', 'principal', 'tabela à mão', '"Só se"', 'Escudo']

describe('B10h (d): a frase da Esperta no menu', () => {
  it('cita o terreno, os saltos, as formas, o gasto na hora, o abate pelo principal, a tabela à mão, o "Só se" e o Escudo', () => {
    const frase = ESTRATEGIAS_NO_MENU.find((uma) => uma.estrategia === 'esperta')?.frase ?? ''
    expect(TRECHOS.filter((trecho) => !frase.includes(trecho))).toEqual([])
  })
})
