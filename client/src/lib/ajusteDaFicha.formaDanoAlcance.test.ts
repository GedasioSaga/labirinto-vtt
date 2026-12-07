/**
 * Transformações, item 35: a forma ligada muda o Dano e o Alcance (a CA saiu por ordem do dono, 07/12). As duas leituras
 * vêm dos cartões ligados, como o atributo: desligar a forma tira tudo. Fichas e números inventados.
 */
import { describe, expect, it } from 'vitest'
import { alcanceDaForma, partesDoDanoDaForma } from './ajusteDaFicha'
import { novoCartao, novoPersonagem, type CartaoDaFicha, type Personagem } from './personagem'
import type { SistemaDeRpg } from './sistemaDeRpg'
import { SISTEMA_ONE_PIECE } from './sistemaOnePiece'

const OP = SISTEMA_ONE_PIECE

const FURIA: CartaoDaFicha = {
  ...novoCartao('Transformação'),
  id: 'furia',
  nome: 'Fúria',
  modificadores: [
    { atributo: 'dano', delta: 20 },
    { atributo: 'alcance', delta: 2 },
  ],
}
const BRASA: CartaoDaFicha = { ...novoCartao('Transformação'), id: 'brasa', nome: 'Brasa', modificadores: [{ atributo: 'dano', delta: 0, vezes: 150 }] }

function ruan(ligados: string[]): Personagem {
  const base = novoPersonagem(OP, 'jogador', 'Ruan')
  return { ...base, abas: { ...base.abas, transformacoes: [FURIA, BRASA] }, cartoesAtivos: ligados }
}

describe('a forma ligada muda o Dano e o Alcance', () => {
  it('soma o Dano, multiplica depois e põe o Alcance nas armas e nas técnicas (o item fica de fora)', () => {
    expect(partesDoDanoDaForma(ruan(['furia', 'brasa']), OP)).toEqual({ somas: [{ nome: 'Fúria', delta: 20 }], multiplicadores: [{ nome: 'Brasa', vezes: 150 }] })
    expect(alcanceDaForma(ruan(['furia']), OP)).toEqual([
      { nome: 'Fúria', alcance: { mexe: 'soma', n: 2, vale: 'armas' } },
      { nome: 'Fúria', alcance: { mexe: 'soma', n: 2, vale: 'habilidades' } },
    ])
  })

  it('a forma desligada não dá nada', () => {
    expect([partesDoDanoDaForma(ruan([]), OP), alcanceDaForma(ruan(['brasa']), OP)]).toEqual([{ somas: [], multiplicadores: [] }, []])
  })

  it('o sistema que tem um atributo "dano" ou "alcance" não conta duas vezes (o atributo já leva a forma)', () => {
    const [modelo] = OP.atributos
    if (modelo === undefined) throw new Error('o One Piece sem atributos')
    const comDano: SistemaDeRpg = { ...OP, atributos: [...OP.atributos, { ...modelo, id: 'dano', nome: 'Dano' }, { ...modelo, id: 'alcance', nome: 'Alcance' }] }
    expect([partesDoDanoDaForma(ruan(['furia', 'brasa']), comDano), alcanceDaForma(ruan(['furia']), comDano)]).toEqual([{ somas: [], multiplicadores: [] }, []])
  })
})
