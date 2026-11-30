/**
 * O TETO DE ALVOS DA ARMA DO ITEM (bugs abertos de 28/11/2026, tmp/rel-bugs-batalha/notas.md, rodada 3):
 * o golpe da Híbrida passa a ter o "Alvos" dele (o item de antes, sem o campo, segue o Alvos do tiro), e
 * a arma convertida do cartão antigo, que não dizia quantos alvos, fica com o teto da batalha, como antes.
 * No máximo 2 testes por caso.
 */
import { describe, expect, it } from 'vitest'
import { blocosDaArma } from '../itens/conversao/ficha'
import { blocosDoItemLidos } from '../itens/leitura'
import { novoCartao, novoPersonagem } from '../personagem'
import { SISTEMA_ONE_PIECE } from '../sistemaOnePiece'
import type { CarriedItem } from '../../types/map'
import { ALVOS_MAX } from './combate'
import { armasDe, SUFIXO_DO_GOLPE } from './leituraDaFicha'

const ATAQUE = { dano: 20, soma: '', acao: 'Ação Simples', alvos: 3 }

function hibrida(id: string, golpe: Record<string, unknown>): CarriedItem {
  return { id, nome: `Gunblade ${id}`, equipado: true, tipo: 'hibrida', regra: blocosDoItemLidos({ ataque: ATAQUE, golpe }) }
}

describe('o golpe da Híbrida tem teto de alvos', () => {
  it('o Alvos do golpe vale no golpe; o item de antes, sem o campo, segue o Alvos do tiro', () => {
    const ficha = { ...novoPersonagem(SISTEMA_ONE_PIECE, 'jogador', 'Aira'), mochila: [hibrida('nova', { dano: 15, soma: '', acao: 'Ação Simples', alvos: 1 }), hibrida('antiga', { dano: 15, soma: '', acao: 'Ação Simples' })] }
    const golpes = armasDe(ficha).filter((arma) => arma.id.endsWith(SUFIXO_DO_GOLPE))
    expect(golpes.map((arma) => [arma.nome, arma.alvos])).toEqual([
      ['Gunblade nova (golpe)', 1],
      ['Gunblade antiga (golpe)', 3],
    ])
  })
})

describe('a arma convertida do cartão antigo', () => {
  it('sem número de alvos no cartão, fica com o teto da batalha (como o Atacar de antes) e um Confira', () => {
    const cartao = { ...novoCartao('Arma'), nome: 'Espada Velha', campos: { dano: '30' } }
    const { blocos, confira } = blocosDaArma(cartao, 'corpo', [], 'cartão Armas: Aira / Espada Velha')
    expect(blocos.ataque?.alvos).toBe(ALVOS_MAX)
    expect(confira.some((linha) => linha.texto.includes('alvos'))).toBe(true)
  })
})
