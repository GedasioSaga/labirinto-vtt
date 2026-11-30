/**
 * AS OPÇÕES DO ROBÔ NO WORKER DO BALANCEADOR (B4 do balanceador completo, PLANO §3.2): `opcoesDoFio` relê o que a página
 * mandou. Ausente = o padrão do balanceador; chave ausente = o padrão dela; chave desconhecida ignorada; tipo torto =
 * erro de forma, e o pedido com ele volta como erro (nunca exceção solta), sem lutar.
 */
import { describe, expect, it } from 'vitest'
import { atenderBalanceador, opcoesDoFio } from './atendimentoDoBalanceador'
import { doisContraUm, SISTEMA_DO_TESTE } from './fichasDeTreino.testkit'
import { OPCOES_DO_BALANCEADOR } from './opcoesDoRobo'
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
})
