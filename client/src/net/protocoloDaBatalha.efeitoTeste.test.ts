/**
 * Dados 3D, E2 (docs/design/dados-3d/PLANO.md): o efeito 'teste' (o teste contra CD, que antes ia como 'reacao' e a tela
 * dizia "Esquivou") no fio do jogador. O leitor confere cada teste; acima de 8 testes num efeito é forjado; a origem de
 * uma versão mais nova vira 'outro' (a tela diz Passou / Não passou). O recorte do jogador só leva o teste de quem ele vê.
 */
import { describe, expect, it } from 'vitest'
import type { EfeitoDaBatalha } from '../lib/batalha/combate'
import { efeitosParaJogador } from '../lib/batalha/vistaDoJogador'
import { parseBatalhaEfeitos } from './protocoloDaBatalha'

const golpe = { seq: 5, tipo: 'golpe', golpeId: 'golpe_1', atacanteTokenId: 'tok_vincent', nome: 'Corte', alvos: ['tok_juggernaut'], surpresa: false, overload: false }
const daMarca = { tokenId: 'tok_vincent', lado: 'quemUsa', atributo: 'Percepção', d20: 15, modificador: 0, total: 15, contra: { tipo: 'cd', cd: 15 }, passou: true }
const teste = { seq: 6, tipo: 'teste', origem: 'marca', testes: [daMarca] }
const dano = { seq: 7, tipo: 'dano', tokenId: 'tok_juggernaut', valor: 12, saida: 'direto' }

/** Os efeitos lidos do lote; `null` = mensagem recusada. */
function efeitosLidos(efeitos: unknown[]): unknown[] | null {
  return parseBatalhaEfeitos({ type: 'batalha.efeitos', efeitos })?.efeitos ?? null
}

describe('Dados 3D, E2: o efeito teste no fio', () => {
  it('lê o teste contra CD e o resistido; 9 testes, lado torto e total que não bate recusam; origem nova vira outro', () => {
    const resistido = { ...daMarca, tokenId: 'tok_hector', lado: 'alvo', atributo: 'Força', d20: 9, modificador: 3, total: 12, passou: false, contra: { tipo: 'rolagem', tokenId: 'tok_jugg', atributo: 'Força', d20: 14, modificador: 4, total: 18 } }
    expect(efeitosLidos([golpe, teste, dano])).toEqual([golpe, teste, dano])
    expect(efeitosLidos([{ ...teste, origem: 'fimDaVez', testes: [resistido, { ...daMarca, outro: 3 }] }])).toEqual([{ ...teste, origem: 'fimDaVez', testes: [resistido, { ...daMarca, outro: 3 }] }])
    expect(efeitosLidos([{ ...teste, origem: 'dancaNova' }])).toEqual([{ ...teste, origem: 'outro' }])
    expect([
      efeitosLidos([golpe, { ...teste, testes: Array.from({ length: 9 }, () => daMarca) }, dano]),
      efeitosLidos([{ ...teste, testes: [] }]),
      efeitosLidos([{ ...teste, testes: [{ ...daMarca, lado: 'meio' }] }]),
      efeitosLidos([{ ...teste, testes: [{ ...daMarca, total: 16 }] }]),
      efeitosLidos([{ ...teste, testes: [{ ...daMarca, contra: { tipo: 'cd' } }] }]),
      efeitosLidos([{ ...teste, testes: [{ ...daMarca, atributo: 'x'.repeat(33) }] }]),
    ]).toEqual([null, null, null, null, null, null])
  })

  it('o recorte do jogador: só o teste de quem ele vê; quem resiste fora da tela vira null; atributo no teto; sem teste visível, nada', () => {
    const longo = 'Percepção Aguçadíssima do Mar do Norte'
    const efeito: EfeitoDaBatalha = {
      seq: 8,
      tipo: 'teste',
      origem: 'fimDaVez',
      testes: [
        { tokenId: 'tok_hector', lado: 'alvo', atributo: longo, d20: 9, modificador: 3, total: 12, contra: { tipo: 'rolagem', tokenId: 'tok_escondido', atributo: longo, d20: 14, modificador: 4, total: 18 }, passou: false },
        { tokenId: 'tok_escondido', lado: 'alvo', atributo: 'Força', d20: 2, modificador: 0, total: 2, contra: { tipo: 'cd', cd: 10 }, passou: false },
      ],
    }
    expect(efeitosParaJogador([efeito], 0, new Set(['tok_hector']))).toEqual([
      {
        seq: 8,
        tipo: 'teste',
        origem: 'fimDaVez',
        testes: [{ tokenId: 'tok_hector', lado: 'alvo', atributo: longo.slice(0, 32), d20: 9, modificador: 3, total: 12, contra: { tipo: 'rolagem', tokenId: null, atributo: longo.slice(0, 32), d20: 14, modificador: 4, total: 18 }, passou: false }],
      },
    ])
    expect(efeitosParaJogador([efeito], 0, new Set(['tok_outro']))).toEqual([])
  })
})
