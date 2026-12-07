/**
 * Transformações, item 35 (E3): o host (`podeAgir`) aceita o alvo a 5 casas com a técnica de alcance 3 só com a forma
 * "Alcance +2" ligada; desligada, o pedido sem a confirmação cai no "Fora do alcance". Fichas e números inventados.
 */
import { describe, expect, it } from 'vitest'
import { novoCartao, type CartaoDaFicha } from '../personagem'
import { MOTIVO_FORA_DO_ALCANCE } from './alcance/doGolpe'
import { combateVazio, type PedidoDeAcao } from './combate'
import { ficha, sistema } from './fichasDaFatiaB.testkit'
import { podeAgir, type ContextoDoGolpe } from './golpe'
import { novaCarta, type TurnosDaCena } from './turnos'

const DISPARO: CartaoDaFicha = { ...novoCartao('Disparo de Teste'), id: 'tec_disparo', campos: { acao: 'Ação Simples', custo: '-', dano: 'Força + 10' }, alcance: { tipo: 'alvo', ate: 3 } }
const FURIA: CartaoDaFicha = { ...novoCartao('Fúria'), id: 'furia', modificadores: [{ atributo: 'alcance', delta: 2 }] }
const ALVO = ficha('Boneco de Teste', { forca: 10 }, { hp: 300, sp: 10, escudo: 0 }, {})

function contexto(ligados: string[]): ContextoDoGolpe {
  const personagem = ficha('Ruan de Teste', { forca: 50 }, { hp: 500, sp: 50, escudo: 0 }, { habilidades: [DISPARO], transformacoes: [FURIA] }, ligados)
  const carta = novaCarta('tok_ruan', personagem.id, personagem.nome)
  const outra = novaCarta('tok_boneco', ALVO.id, ALVO.nome)
  const turnos: TurnosDaCena = { cartas: [carta, outra], vez: carta.id, rodada: 1, desempate: 'd20', d20: {}, empates: {}, extras: {}, gastos: {}, combate: { [personagem.id]: combateVazio() } }
  return {
    turnos,
    carta,
    personagem,
    sistema,
    regras: null,
    autor: { tipo: 'mestre' },
    personagens: [personagem, ALVO],
    personagemDoToken: (tokenId) => (tokenId === 'tok_ruan' ? personagem.id : tokenId === 'tok_boneco' ? ALVO.id : undefined),
    pegadaDoToken: (tokenId) => (tokenId === 'tok_ruan' ? { col: 0, row: 0, tamanho: 1 } : tokenId === 'tok_boneco' ? { col: 5, row: 0, tamanho: 1 } : null),
  }
}

const DISPARAR: PedidoDeAcao = { tipo: 'habilidade', cartaoId: DISPARO.id, armaId: null, alvos: [{ tokenId: 'tok_boneco', dano: null }], surpresa: false, perfurante: false, custo: null, acao: null }

describe('o host com o Alcance da forma', () => {
  it('aceita o alvo a 5 casas só com a forma ligada', () => {
    expect([podeAgir(contexto(['furia']), DISPARAR), podeAgir(contexto([]), DISPARAR)]).toEqual([null, MOTIVO_FORA_DO_ALCANCE])
  })
})
