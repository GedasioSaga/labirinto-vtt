/**
 * Conserto do print #89 do dono (29/11/2026, "tentei invocar uma armadura e o token nem apareceu"): na
 * Arena de testes, a técnica montada no editor com a peça Invocação (Chama Cavaleiro, 150 de vida, 50 de
 * dano, 2 blocos, no máximo 3) saía no menu como golpe comum. O editor escreve o Tipo pelas peças
 * ("Ativa"), e o menu e a regra só reconheciam a invocação pelo Tipo escrito "Invocação": a mira de
 * golpe abria, a Simples ia embora e ninguém era chamado. Agora vale a mesma leitura de `ehInvocacao`
 * (a peça conta): o menu leva ao Invocar, a regra recusa a técnica como golpe comum e o Cavaleiro nasce
 * no palco, ao lado de quem invocou. Dados inventados; 1 teste.
 */
import { afterEach, describe, expect, it } from 'vitest'
import { AUTOR_DA_ARENA } from '../../lib/arena/estadoDaArena'
import { EQUIPE_DO_LADO, GRADE_PEQUENA, casaSobOPonto } from '../../lib/arena/grade'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { MOTIVO_DA_INVOCACAO } from '../../lib/batalha/acoes'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { OPCAO_PRINCIPAL } from '../../lib/batalha/invocacao'
import { camposComTextoGerado } from '../../lib/batalha/mecanica/textoGerado'
import type { CartaoDaFicha, MecanicaGuardada, Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { batalhaDaArena, colocarInvocadoNaArena, useArenaStore } from '../../stores/arenaStore'
import { entradaDaArena, usar } from '../batalha/contratoDoCombate.testkit'
import { pedidoDeInvocacao } from '../batalha/dadosDaInvocacao'
import { pedidosDaVez } from '../batalha/pedidosDaVez'

/** Como o editor grava a técnica do print #90: Ação Simples, "A escolher" 1 alvo, sem dano, o alvo reage, e a peça Invocação. */
const MECANICA_DO_CHAMADO: MecanicaGuardada = {
  versao: 5,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [{ tipo: 'invocacao', nome: 'Cavaleiro', vida: 150, dano: 50, casas: 2, max: 3, concentracao: 0, ultra: false, carga: 3 }],
}

const CHAMADO: CartaoDaFicha = {
  id: 'cart_chamado_do_cavaleiro_de_teste',
  nome: 'Chamado de Teste',
  // Os campos que o editor escreve pelas peças: o Tipo sai "Ativa", nunca "Invocação".
  campos: camposComTextoGerado({}, MECANICA_DO_CHAMADO, SISTEMA_ONE_PIECE, 'tecnica'),
  extras: [],
  atributos: [],
  imagem: null,
  modificadores: [],
  subcartoes: [],
  mecanica: MECANICA_DO_CHAMADO,
}

const REI: Personagem = ficha('Rei de Teste', { agilidade: 80 }, { hp: 1000, sp: 100, escudo: 100 }, { habilidades: [CHAMADO] })
const RIVAL: Personagem = { ...ficha('Rival de Teste', { agilidade: 10 }, { hp: 600, sp: 60, escudo: 20 }, {}), tipo: 'npc' }

afterEach(() => useArenaStore.getState().sair())

describe('a Invocação montada pela peça, na Arena de testes', () => {
  it('o menu leva ao Invocar, a regra recusa o golpe comum e o Cavaleiro nasce na grade, colado em quem invocou', () => {
    // O lugar do print: o rei na linha 1, o rival colado à direita.
    const arena = entradaDaArena({ a: [{ ficha: REI, casa: { col: 3, row: 1 } }], b: [{ ficha: RIVAL, casa: { col: 4, row: 1 } }] })
    arena.vezDe(REI.nome)

    // O menu da vez: a técnica é invocação (abre o Invocar, não a mira de golpe).
    expect(arena.golpe(REI.nome, CHAMADO.id).invocacao).toBe(true)
    // A regra: usada como golpe comum, recusa (antes a Simples saía e ninguém vinha).
    expect(usar(arena, REI.nome, CHAMADO.id, [RIVAL.nome])).toEqual({ ok: false, tela: MOTIVO_DA_INVOCACAO })

    // O Invocar da Arena (os pedidos da TelaDaArena) e o Colocar do mestre.
    const reiTokenId = arena.token(REI.nome)
    const pedidos = pedidosDaVez(batalhaDaArena, CENA_DA_ARENA, AUTOR_DA_ARENA)
    expect(pedidos.invocar?.(pedidoDeInvocacao(reiTokenId, CHAMADO.id, OPCAO_PRINCIPAL, null, null))).toBe(true)
    const pendente = batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.invocacoes?.[0]
    if (pendente === undefined) throw new Error('a invocação não ficou esperando o mestre')
    expect([pendente.nome, pendente.numeros]).toEqual(['Cavaleiro', { hp: 150, dano: 50, blocos: 2 }])
    const tokenId = colocarInvocadoNaArena(pendente.id)
    if (tokenId === null) throw new Error('o Cavaleiro não nasceu na Arena')

    // O token está no palco, do lado A, numa casa da grade colada na do rei; a carta do bando entrou na ordem.
    const sessao = useArenaStore.getState().sessao
    const token = sessao?.tokens.find((candidato) => candidato.id === tokenId)
    const rei = sessao?.tokens.find((candidato) => candidato.id === reiTokenId)
    if (sessao === null || sessao === undefined || token === undefined || rei === undefined) throw new Error('sem o token do Cavaleiro ou do rei no palco')
    expect([token.name, token.size, token.color, sessao.ladoDe[tokenId]]).toEqual(['Cavaleiro 1', 1, EQUIPE_DO_LADO.a.cor, 'a'])
    const casa = casaSobOPonto(token)
    const casaDoRei = casaSobOPonto(rei)
    expect(casa.col >= 0 && casa.row >= 0 && casa.col < GRADE_PEQUENA.colunas && casa.row < GRADE_PEQUENA.linhas).toBe(true)
    expect(Math.max(Math.abs(casa.col - casaDoRei.col), Math.abs(casa.row - casaDoRei.row))).toBe(1)
    const cartas = batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos.cartas ?? []
    expect(cartas.some((carta) => carta.bando?.donoTokenId === reiTokenId)).toBe(true)
  })
})
