// @vitest-environment node
/**
 * Transformações, rodada 2, Fechamento (docs/design/transformacoes/PLANO.md, pendência 26): a frase do topo do editor da forma
 * ("O que o app vai fazer") diz também o "Para ligar" do cartão, que antes ficava só na linha. Sem requisitos, a frase de antes.
 */
import { describe, expect, it } from 'vitest'
import { pecasDoCartao } from '../../../../lib/batalha/mecanica/leitura'
import { formaMontada, kaelDragao } from '../../../../lib/laboratorio/personas.testkit'
import { fraseDaForma } from './tiposDaForma'

const KAEL = kaelDragao.ficha
const CONCENTRACAO_2 = { v: 1, usar: { todos: [{ id: 'rcarga', tipo: 'concentracao', n: 2, gasta: true }] } }

function frase(requisitos?: typeof CONCENTRACAO_2): string {
  const cartao = formaMontada('Modo Sábio', KAEL, { dura: 3 })
  const mecanica = pecasDoCartao(cartao)
  const peca = mecanica?.pecas?.find((candidata) => candidata.tipo === 'transformacao')
  if (mecanica === null || peca === undefined || peca.tipo !== 'transformacao') throw new Error('a forma não leu')
  const arredores = { cartao: { id: cartao.id, nome: cartao.nome }, personagem: KAEL, ...(requisitos === undefined ? {} : { requisitosDoCartao: requisitos }) }
  return fraseDaForma(peca, mecanica, arredores).join(' ')
}

describe('Fechamento da rodada 2 (pendência 26): o "Para ligar" na frase do topo', () => {
  it('a Carregada diz "Para ligar: concentração 2 ou mais, gasta 2"; sem requisitos, nada de "Para ligar"', () => {
    expect([frase(CONCENTRACAO_2).includes('Para ligar: concentração 2 ou mais, gasta 2.'), frase().includes('Para ligar')]).toEqual([true, false])
  })
})
