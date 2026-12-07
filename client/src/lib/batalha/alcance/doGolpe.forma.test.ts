/**
 * Transformações, item 35 (E3): o Alcance da forma ligada soma no alcance da arma e da técnica de quem age, com o
 * aviso da mira; o item de uso fica de fora (D35-3). Fichas e números inventados.
 */
import { describe, expect, it } from 'vitest'
import { novoCartao, novoPersonagem, type CartaoDaFicha } from '../../personagem'
import { SISTEMA_ONE_PIECE } from '../../sistemaOnePiece'
import { alcanceDoGolpe, mudancasDoAlcanceDeQuemAge } from './doGolpe'

const OP = SISTEMA_ONE_PIECE
const FURIA: CartaoDaFicha = { ...novoCartao('Fúria'), id: 'furia', modificadores: [{ atributo: 'alcance', delta: 2 }] }
const DISPARO: CartaoDaFicha = { ...novoCartao('Disparo de Teste'), id: 'tec_disparo', alcance: { tipo: 'alvo', ate: 3 } }

function ruan(ligados: string[]) {
  const base = novoPersonagem(OP, 'jogador', 'Ruan')
  return { ...base, abas: { ...base.abas, transformacoes: [FURIA], habilidades: [DISPARO] }, cartoesAtivos: ligados }
}

describe('o Alcance da forma ligada no golpe', () => {
  it('a técnica de 3 vai a 5 com o aviso da forma; o item não muda', () => {
    const mudancas = mudancasDoAlcanceDeQuemAge(undefined, 'tok_ruan', ruan(['furia']), OP)
    const tecnica = alcanceDoGolpe(DISPARO, 'habilidades', mudancas)
    const item = alcanceDoGolpe(DISPARO, 'itens', mudancas)
    expect([tecnica?.forma, tecnica?.aviso, item?.forma, item?.aviso]).toEqual([{ tipo: 'alvo', ate: 5 }, expect.stringMatching(/3 → 5 \(Fúria\)/u), { tipo: 'alvo', ate: 3 }, null])
  })
})
