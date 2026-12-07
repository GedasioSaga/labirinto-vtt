// @vitest-environment node
/**
 * Dados 3D, E2 (tmp/dado-de-teste/plano.md, D-2 e D-3): o teste contra CD deixou de fingir ser reação. A palavra
 * não viaja no fio: a tela a calcula da origem, do lado de quem rola e do `passou`. Um efeito por origem e por
 * lote, com até 8 testes dentro.
 */
import { describe, expect, it } from 'vitest'
import { TESTES_POR_EFEITO_MAX, type TesteNaTela } from './combate'
import { efeitosDosTestes } from './efeitoDoTeste'
import { palavraDoTeste } from './palavraDoTeste'

describe('Dados 3D, E2: a palavra do teste', () => {
  it('cada origem diz a sua palavra, e a origem de outra versão diz Passou / Não passou', () => {
    expect([palavraDoTeste('marca', 'quemUsa', true), palavraDoTeste('marca', 'quemUsa', false)]).toEqual(['Marcado', 'Não marcou'])
    expect([palavraDoTeste('sairDoSelo', 'alvo', true), palavraDoTeste('fimDaVez', 'alvo', false)]).toEqual(['Saiu', 'Não saiu'])
    expect([palavraDoTeste('seloNoAcerto', 'quemUsa', true), palavraDoTeste('seloNoAcerto', 'alvo', false)]).toEqual(['Pegou', 'Não resistiu'])
    expect([palavraDoTeste('disputa', 'quemUsa', false), palavraDoTeste('requisito', 'quemUsa', false), palavraDoTeste('mover', 'alvo', false)]).toEqual(['Perdeu', 'Falhou', 'Foi movido'])
    expect([palavraDoTeste('outro', 'alvo', true), palavraDoTeste('outro', 'alvo', false)]).toEqual(['Passou', 'Não passou'])
  })

  it('9 testes da mesma origem viram 2 efeitos (8 + 1), na ordem em que rolaram; nenhum teste, nenhum efeito', () => {
    const teste = (d20: number): TesteNaTela => ({ tokenId: `tok_${d20}`, lado: 'alvo', atributo: 'Força', d20, modificador: 2, total: d20 + 2, contra: { tipo: 'cd', cd: 12 }, passou: d20 + 2 >= 12 })
    const testes = [1, 2, 3, 4, 5, 6, 7, 8, 9].map(teste)
    const efeitos = efeitosDosTestes('zona', testes)
    expect(efeitos.map((efeito) => [efeito.tipo, efeito.origem, efeito.testes.length])).toEqual([
      ['teste', 'zona', TESTES_POR_EFEITO_MAX],
      ['teste', 'zona', 1],
    ])
    expect(efeitos.flatMap((efeito) => efeito.testes.map((um) => um.d20))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9])
    expect(efeitosDosTestes('marca', [])).toEqual([])
  })
})
