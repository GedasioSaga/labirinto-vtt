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
import { EQUIPE_DO_LADO, GRADE_PEQUENA, casaSobOPonto, casasDaFicha } from '../../lib/arena/grade'
import { reacaoDosInvocados } from '../../lib/arena/reacaoDoBoneco'
import { CENA_DA_ARENA } from '../../lib/arena/tipos'
import { MOTIVO_DA_INVOCACAO } from '../../lib/batalha/acoes'
import { ficha } from '../../lib/batalha/fichasDaFatiaB.testkit'
import { OPCAO_PRINCIPAL } from '../../lib/batalha/invocacao'
import { camposComTextoGerado } from '../../lib/batalha/mecanica/textoGerado'
import type { CartaoDaFicha, MecanicaGuardada, Personagem } from '../../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import { batalhaDaArena, colocarInvocadoNaArena, colocarPendentesNaArena, useArenaStore } from '../../stores/arenaStore'
import { NOME_DO_NAO_REAGE } from '../../stores/batalha/invocacao'
import { entradaDaArena, usar } from '../batalha/contratoDoCombate.testkit'
import { pedidoDeInvocacao } from '../batalha/dadosDaInvocacao'
import { pedidoDoGolpe } from '../batalha/MiraDoGolpe'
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

// ── L2 (laboratório de mecânicas §3 e §6 L2): a Invocação completa na Arena ──

/** A Armadura Viva da peça v8: vida pela ficha (Espírito x 5), 2x2, anda 3, 2 por uso, desvia sozinho com d20 + 5 e some quando o dono cai. */
const MECANICA_DA_ARMADURA: MecanicaGuardada = {
  versao: 8,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'escolha', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  pecas: [{ tipo: 'invocacao', nome: 'Armadura Viva', vida: { formula: 'Espírito x 5' }, dano: 50, casas: 3, max: 2, concentracao: 0, ultra: false, carga: 3, tamanho: 2, porUso: 2, reage: { mod: 5 }, someComODono: true }],
}

/** O Golpe do rival: Ação Simples, 1 inimigo, 40 de dano fixo. */
const MECANICA_DO_GOLPE: MecanicaGuardada = {
  versao: 7,
  acao: 'simples',
  custos: [],
  alvo: { quem: 'inimigos', forma: { tipo: 'um' } },
  teste: { tipo: 'reacao' },
  dano: { base: { fixo: 40 } },
}

function cartaoDe(id: string, nome: string, mecanica: MecanicaGuardada): CartaoDaFicha {
  return { id, nome, campos: camposComTextoGerado({}, mecanica, SISTEMA_ONE_PIECE, 'tecnica'), extras: [], atributos: [], imagem: null, modificadores: [], subcartoes: [], mecanica }
}

const ARMADURA = cartaoDe('cart_armadura_viva_de_teste', 'Armadura Viva', MECANICA_DA_ARMADURA)
const GOLPE = cartaoDe('cart_golpe_do_rival_de_teste', 'Golpe de Teste', MECANICA_DO_GOLPE)
// Kael cai com 1 golpe (30 de vida, sem escudo): é o "some quando o dono cai".
const KAEL: Personagem = ficha('Kael de Teste', { agilidade: 80, espirito: 30 }, { hp: 30, sp: 100, escudo: 0 }, { habilidades: [ARMADURA, CHAMADO] })
const ALGOZ: Personagem = { ...ficha('Algoz de Teste', { agilidade: 10 }, { hp: 600, sp: 60, escudo: 0 }, { habilidades: [GOLPE] }), tipo: 'npc' }

const turnosDaArena = () => {
  const turnos = batalhaDaArena.getState().cenas[CENA_DA_ARENA]?.turnos
  if (turnos === undefined) throw new Error('a batalha da Arena não ligou')
  return turnos
}

/** O Golpe do algoz no token `tokenId`, como a mira o manda (o dano da ficha, sem Surpresa). */
function golpeNo(arena: ReturnType<typeof entradaDaArena>, tokenId: string) {
  const golpe = arena.golpe(ALGOZ.nome, GOLPE.id)
  return arena.agir(ALGOZ.nome, pedidoDoGolpe(golpe, { alvos: [{ tokenId, dano: golpe.dano.valor }], surpresa: false, perfurante: golpe.perfurante, perfuracao: null, custo: null, acao: null, selo: null }))
}

describe('a Invocação completa (L2) na Arena', () => {
  it('as 2 Armaduras nascem 2x2 coladas no Kael, o golpe nelas rola d20 + 5 e o bando sai quando o Kael cai', async () => {
    const arena = entradaDaArena({ a: [{ ficha: KAEL, casa: { col: 3, row: 2 } }], b: [{ ficha: ALGOZ, casa: { col: 8, row: 2 } }] })
    arena.vezDe(KAEL.nome)
    const kaelTokenId = arena.token(KAEL.nome)
    const pedidos = pedidosDaVez(batalhaDaArena, CENA_DA_ARENA, AUTOR_DA_ARENA)
    expect(pedidos.invocar?.(pedidoDeInvocacao(kaelTokenId, ARMADURA.id, OPCAO_PRINCIPAL, null, null))).toBe(true)
    // "2 por uso": duas pendências, com a vida da ficha de quem invoca (Espírito 30 x 5) e o tamanho da peça.
    expect(turnosDaArena().invocacoes?.map((pendente) => [pendente.numeros, pendente.tamanho])).toEqual([
      [{ hp: 150, dano: 50, blocos: 3 }, 2],
      [{ hp: 150, dano: 50, blocos: 3 }, 2],
    ])
    expect(await colocarPendentesNaArena()).toHaveLength(2)
    expect(turnosDaArena().invocacoes ?? []).toEqual([])

    // Cada uma num bloco 2x2 inteiro da grade, sem casa de outra ficha, colado na casa do Kael.
    const sessao = useArenaStore.getState().sessao
    if (sessao === null) throw new Error('a Arena fechou')
    const armaduras = sessao.tokens.filter((token) => token.name.startsWith('Armadura Viva'))
    expect(armaduras.map((token) => token.size)).toEqual([2, 2])
    const casaDoKael = casaSobOPonto(sessao.tokens.find((token) => token.id === kaelTokenId) ?? { x: -1, y: -1 })
    const donas = new Map<string, string>()
    for (const token of sessao.tokens) for (const casa of casasDaFicha(token)) donas.set(`${casa.col},${casa.row}`, `${donas.get(`${casa.col},${casa.row}`) ?? ''}${token.id}`)
    for (const armadura of armaduras) {
      const casas = casasDaFicha(armadura)
      expect(casas).toHaveLength(4)
      expect(casas.every((casa) => casa.col >= 0 && casa.row >= 0 && casa.col < GRADE_PEQUENA.colunas && casa.row < GRADE_PEQUENA.linhas)).toBe(true)
      expect(casas.every((casa) => donas.get(`${casa.col},${casa.row}`) === armadura.id)).toBe(true)
      expect(Math.min(...casas.map((casa) => Math.max(Math.abs(casa.col - casaDoKael.col), Math.abs(casa.row - casaDoKael.row))))).toBe(1)
    }

    // O golpe na primeira: ela desvia sozinha (a reação do boneco, com o d20 + 5 da peça).
    const [primeira] = armaduras
    if (primeira === undefined) throw new Error('sem a Armadura no palco')
    arena.vezDe(ALGOZ.nome)
    expect(golpeNo(arena, primeira.id).ok).toBe(true)
    expect(reacaoDosInvocados(turnosDaArena())).toMatchObject({ tipo: 'rolar', tokenId: primeira.id, modificador: 5 })
    arena.ninguemReage()

    // O Kael cai: o bando da peça com "some quando o dono cai" sai junto.
    arena.passarAVez()
    arena.vezDe(ALGOZ.nome)
    expect(golpeNo(arena, kaelTokenId).ok).toBe(true)
    arena.ninguemReage()
    expect(arena.recurso(KAEL.nome, 'hp')).toBe(0)
    expect((turnosDaArena().invocados ?? []).filter((invocado) => invocado.donoTokenId === kaelTokenId)).toEqual([])
  })

  it('o Cavaleiro de antes (sem desvio na peça) nasce com a pílula "Não reage" e o golpe nele vai direto ao dano', async () => {
    const arena = entradaDaArena({ a: [{ ficha: KAEL, casa: { col: 3, row: 2 } }], b: [{ ficha: ALGOZ, casa: { col: 5, row: 2 } }] })
    arena.vezDe(KAEL.nome)
    const kaelTokenId = arena.token(KAEL.nome)
    const pedidos = pedidosDaVez(batalhaDaArena, CENA_DA_ARENA, AUTOR_DA_ARENA)
    expect(pedidos.invocar?.(pedidoDeInvocacao(kaelTokenId, CHAMADO.id, OPCAO_PRINCIPAL, null, null))).toBe(true)
    const [cavaleiro] = await colocarPendentesNaArena()
    if (cavaleiro === undefined) throw new Error('o Cavaleiro não nasceu')
    expect((turnosDaArena().selos ?? []).filter((selo) => selo.tokenId === cavaleiro).map((selo) => selo.nome)).toEqual([NOME_DO_NAO_REAGE])

    arena.vezDe(ALGOZ.nome)
    expect(golpeNo(arena, cavaleiro).ok).toBe(true)
    // Nada espera a reação dele: o dano já entrou.
    expect(reacaoDosInvocados(turnosDaArena())).toBeNull()
    expect((turnosDaArena().golpes ?? []).flatMap((golpe) => golpe.alvos).filter((alvo) => alvo.tokenId === cavaleiro && alvo.danoFinal === undefined)).toEqual([])
  })
})
