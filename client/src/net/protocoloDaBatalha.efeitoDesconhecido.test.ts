/**
 * Dados 3D, E0 (docs/design/dados-3d/PLANO.md, decisão D-4): o host de versão mais nova manda um efeito de tipo que este
 * jogador não conhece. O leitor pula só aquele efeito e fica com o resto do lote (antes a mensagem inteira caía e o golpe
 * e o dano do lote sumiam). O tipo CONHECIDO torto continua recusando a mensagem (forjado), e o `seq` segue estritamente
 * crescente contando também o efeito pulado.
 */
import { describe, expect, it } from 'vitest'
import { parseBatalhaEfeitos } from './protocoloDaBatalha'

const golpe = { seq: 5, tipo: 'golpe', golpeId: 'golpe_1', atacanteTokenId: 'tok_vincent', nome: 'Corte', alvos: ['tok_juggernaut'], surpresa: false, overload: false }
const futuro = { seq: 6, tipo: 'futuro', qualquerCampo: { aninhado: true } }
const dano = { seq: 7, tipo: 'dano', tokenId: 'tok_juggernaut', valor: 12, saida: 'direto' }

/** Os efeitos lidos do lote; `null` = mensagem recusada. */
function efeitosLidos(efeitos: unknown[]): unknown[] | null {
  return parseBatalhaEfeitos({ type: 'batalha.efeitos', efeitos })?.efeitos ?? null
}

describe('E0 dos dados 3D: o efeito de tipo desconhecido sai sozinho do lote', () => {
  it('fica com o golpe e o dano; o golpe torto, o tipo que não é texto curto e o seq fora de ordem no pulado ainda recusam', () => {
    expect([
      efeitosLidos([golpe, futuro, dano]),
      efeitosLidos([futuro]),
      efeitosLidos([{ ...golpe, alvos: [] }, futuro, dano]),
      efeitosLidos([golpe, { ...futuro, tipo: 42 }, dano]),
      efeitosLidos([golpe, { ...futuro, tipo: 'x'.repeat(200) }, dano]),
      efeitosLidos([golpe, { ...futuro, seq: 5 }, dano]),
      efeitosLidos([golpe, { ...futuro, seq: 0 }, dano]),
    ]).toEqual([[golpe, dano], [], null, null, null, null, null])
  })
})
