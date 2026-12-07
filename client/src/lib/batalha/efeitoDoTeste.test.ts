// @vitest-environment node
/**
 * Dados 3D, E3: o teste de uma disputa já rolada vira o teste da tela (sem rolar nada), e os testes de um lote viram
 * um efeito por origem, na ordem em que cada origem rolou pela primeira vez.
 */
import { describe, expect, it } from 'vitest'
import type { TesteNaTela } from './combate'
import { efeitosDoLote, testeDaDisputa } from './efeitoDoTeste'
import { SISTEMA_DO_TESTE } from '../treino/fichasDeTreino.testkit'

const nomeDo = (id: string): string => SISTEMA_DO_TESTE.atributos.find((atributo) => atributo.id === id)?.nome ?? id
const umTeste = (tokenId: string): TesteNaTela => ({ tokenId, lado: 'alvo', atributo: '', d20: 10, modificador: 0, total: 10, contra: { tipo: 'cd', cd: 12 }, passou: false })

describe('Dados 3D, E3: testeDaDisputa e efeitosDoLote', () => {
  it('a disputa contra CD (com a vantagem), contra o d20 de quem resiste e sem rolagem (null)', () => {
    const quem = { tokenId: 't_alvo', lado: 'alvo' as const, contraTokenId: 't_usa' }
    const contraCd = { rola: { atributoId: 'forca' }, contra: { tipo: 'cd' as const, cd: { tipo: 'fixa' as const, cd: 13 } } }
    expect(testeDaDisputa({ tipo: 'cd', passou: true, cd: 13, rolagem: { d20: 15, modificador: 1, total: 16, vantagem: { modo: 'vantagem', outro: 4 } } }, contraCd, quem, SISTEMA_DO_TESTE)).toEqual({ tokenId: 't_alvo', lado: 'alvo', atributo: nomeDo('forca'), d20: 15, modificador: 1, total: 16, outro: 4, contra: { tipo: 'cd', cd: 13 }, passou: true })
    const resistido = { rola: { atributoId: null }, contra: { tipo: 'rolagem' as const, quem: { atributoId: 'resistencia' } } }
    expect(testeDaDisputa({ tipo: 'rolagem', passou: false, rolagem: { d20: 7, modificador: 0, total: 7 }, contra: { d20: 9, modificador: 2, total: 11 } }, resistido, quem, SISTEMA_DO_TESTE)).toEqual({ tokenId: 't_alvo', lado: 'alvo', atributo: '', d20: 7, modificador: 0, total: 7, contra: { tipo: 'rolagem', tokenId: 't_usa', atributo: nomeDo('resistencia'), d20: 9, modificador: 2, total: 11 }, passou: false })
    expect(testeDaDisputa({ tipo: 'automatico', passou: true }, contraCd, quem, SISTEMA_DO_TESTE)).toBeNull()
    expect(testeDaDisputa({ tipo: 'semCd', passou: false }, contraCd, quem, SISTEMA_DO_TESTE)).toBeNull()
  })

  it('um efeito por origem, na ordem da primeira aparição; 9 da mesma origem viram 8 + 1', () => {
    const lote = [{ origem: 'selo' as const, teste: umTeste('a') }, { origem: 'mover' as const, teste: umTeste('a') }, { origem: 'selo' as const, teste: umTeste('b') }]
    expect(efeitosDoLote(lote).map((efeito) => [efeito.origem, efeito.testes.map((teste) => teste.tokenId)])).toEqual([['selo', ['a', 'b']], ['mover', ['a']]])
    const nove = Array.from({ length: 9 }, (_, indice) => ({ origem: 'zona' as const, teste: umTeste(`t${indice}`) }))
    expect(efeitosDoLote(nove).map((efeito) => efeito.testes.length)).toEqual([8, 1])
    expect(efeitosDoLote([])).toEqual([])
  })
})
