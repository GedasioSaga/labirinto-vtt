/**
 * Transformações, item 35 (E5): o letreiro de quando a forma liga mostra o Dano e o Alcance que ela muda no golpe,
 * como mostra os atributos. A CA saiu por ordem do dono (07/12). Fichas e números inventados.
 */
import { describe, expect, it } from 'vitest'
import { novoCartao, novoPersonagem, type CartaoDaFicha } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import { ativarForma } from './transformacao'

const OP = SISTEMA_ONE_PIECE
const FURIA: CartaoDaFicha = {
  ...novoCartao('Fúria'),
  id: 'furia',
  modificadores: [
    { atributo: 'dano', delta: 20 },
    { atributo: 'dano', delta: 0, vezes: 150 },
    { atributo: 'alcance', delta: 2 },
  ],
}

describe('o letreiro da forma com Dano e Alcance', () => {
  it('diz "Dano 0 → 20", "Dano (%) 100 → 150" e "Alcance 0 → 2"', () => {
    const base = novoPersonagem(OP, 'jogador', 'Ruan')
    const ligou = ativarForma({ ...base, abas: { ...base.abas, transformacoes: [FURIA] } }, OP, 'furia', '', 0)
    expect(ligou?.numeros).toEqual([
      { rotulo: 'Dano', de: 0, para: 20 },
      { rotulo: 'Dano (%)', de: 100, para: 150 },
      { rotulo: 'Alcance', de: 0, para: 2 },
    ])
  })
})
