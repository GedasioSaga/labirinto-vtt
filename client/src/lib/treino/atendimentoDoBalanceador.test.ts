/**
 * AS OPÇÕES DO ROBÔ NO WORKER DO BALANCEADOR (B4 do balanceador completo, PLANO §3.2): `opcoesDoFio` relê o que a página
 * mandou. Ausente = o padrão do balanceador; chave ausente = o padrão dela; chave desconhecida ignorada; tipo torto =
 * erro de forma, e o pedido com ele volta como erro (nunca exceção solta), sem lutar.
 */
import { describe, expect, it } from 'vitest'
import { atenderBalanceador, opcoesDoFio } from './atendimentoDoBalanceador'
import { doisContraUm, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { OPCOES_DE_HOJE, OPCOES_DO_BALANCEADOR, OPCOES_NO_MENU } from './opcoesDoRobo'
import type { RespostaDoBalanceador } from './protocoloDoBalanceador'

describe('opcoesDoFio (B4)', () => {
  it('ausente = o padrão; chave ausente = o padrão dela; desconhecida ignorada; torto recusado, e o pedido torto volta como erro', () => {
    expect(opcoesDoFio(undefined)).toEqual(OPCOES_DO_BALANCEADOR)
    expect(opcoesDoFio({ cura: false, outraCoisa: 'x' })).toEqual({ ...OPCOES_DO_BALANCEADOR, cura: false })
    expect(opcoesDoFio({ marca: 'sim' })).toBeNull()
    expect(opcoesDoFio(null)).toBeNull()
    expect(opcoesDoFio([true])).toBeNull()

    const respostas: RespostaDoBalanceador[] = []
    atenderBalanceador({ tipo: 'balanco', serie: { sistema: SISTEMA_DO_TESTE, lutadores: doisContraUm(), semente: 1 }, n: 20, opcoes: { formas: 1 } }, (resposta) => respostas.push(resposta), () => 0)
    expect(respostas).toEqual([{ tipo: 'erro', motivo: 'opções do robô com forma inválida' }])
  })

  it('o menu e os padrões têm as mesmas chaves, uma vez cada, e cada uma muda pelo fio (a que faltasse desligava em silêncio)', () => {
    const doMenu = OPCOES_NO_MENU.map((linha) => linha.chave)
    expect(new Set(doMenu).size).toBe(doMenu.length)
    // B9: a estratégia não é chave do menu (é o seletor embaixo dele), mas vai pelo fio como as chaves.
    expect([...doMenu, 'estrategia'].sort()).toEqual(Object.keys(OPCOES_DO_BALANCEADOR).sort())
    expect(Object.keys(OPCOES_DE_HOJE).sort()).toEqual(Object.keys(OPCOES_DO_BALANCEADOR).sort())
    for (const chave of doMenu) expect(opcoesDoFio({ [chave]: !OPCOES_DO_BALANCEADOR[chave] })?.[chave]).toBe(!OPCOES_DO_BALANCEADOR[chave])
    expect(opcoesDoFio({ estrategia: 'simples' })?.estrategia).toBe('simples')
    expect(opcoesDoFio({ estrategia: 'teimosa' })).toBeNull()
  })
})
