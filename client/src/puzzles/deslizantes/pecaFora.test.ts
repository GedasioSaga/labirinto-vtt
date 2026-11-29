import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import type { CarriedItem } from '../../types/map'
import { lerProgressoDoPuzzle, lerPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { AcaoNoPuzzle, ContextoDoMotor, DeslizantesDoPuzzle, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { comPecaQueFalta, deslizantesPadrao, ENCAIXE_DA_PECA_QUE_FALTA, idDoItemDaPecaQueFalta, lerDeslizantes } from './deslizantes'

/**
 * A PEÇA QUE FALTA FORA DO QUADRO (29/11, pedido do dono): a peça de baixo à
 * direita vira um item que o mestre esconde no mapa. Sem ela o tabuleiro não
 * fecha, nem com a figura certa; posta (a qualquer hora), tapa a casa vazia, e
 * quem tira a devolve a quem pôs; com a figura certa, ela assenta e resolve. O
 * puzzle salvo antes continua igual.
 */

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }
const BENTO: QuemMexe = { personagemId: 'p-bento', tokenId: 't-bento', nome: 'Bento' }
const ITEM = 'item_deslizante_farol_madeira_3'
/** A figura quase pronta no 3 x 3: só a peça 7 fora do lugar, ao lado da casa vazia. */
const QUASE: number[] = [0, 1, 2, 3, 4, 5, 6, 8, 7]

function contexto(quem: QuemMexe): ContextoDoMotor {
  let n = 0
  return { quem, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `novo-${++n}` }
}

function tabuleiro(mudar: Partial<DeslizantesDoPuzzle>): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: { ...deslizantesPadrao(424242), lado: 3, ...mudar } }
}

function agir(puzzle: Puzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], acao: AcaoNoPuzzle, quem: QuemMexe = LARA) {
  return agirNoPuzzle(puzzle, progresso, mochila, acao, contexto(quem))
}

const PECA: CarriedItem = { id: 'vaga-peca', nome: 'Peça do Farol (madeira)', itemId: ITEM }
const OUTRA: CarriedItem = { id: 'vaga-outra', nome: 'Chave de bronze', itemId: 'item_chave' }

describe('peças deslizantes com a peça que falta fora do quadro', () => {
  it('não fecha sem o item; posto antes tapa a casa e volta a quem pôs; com a figura certa, assenta e resolve', () => {
    // O editor liga a opção: o encaixe da peça entra no puzzle, com o item dela como peça certa.
    const puzzle = comPecaQueFalta(tabuleiro({ pecaFora: true }))
    expect(idDoItemDaPecaQueFalta({ figura: 'farol', imagem: null, material: 'madeira', lado: 3 })).toBe(ITEM)
    expect(puzzle.encaixes).toEqual([expect.objectContaining({ id: ENCAIXE_DA_PECA_QUE_FALTA, jeito: 'peca', itemId: ITEM })])
    // Pelo arquivo: o puzzle e o progresso guardados voltam iguais.
    const salvo = lerPuzzle(JSON.parse(JSON.stringify(puzzle)))
    expect(salvo.futuro).toEqual(puzzle.futuro)
    expect(salvo.encaixes).toEqual(puzzle.encaixes)

    // Posta a qualquer hora (a figura ainda embaralhada): sai da mochila, tapa a casa vazia, nada desliza e nada resolve.
    const comeco = progressoInicial(salvo)
    expect(agir(salvo, comeco, [OUTRA], { tipo: 'por', encaixeId: ENCAIXE_DA_PECA_QUE_FALTA, vagaId: OUTRA.id }).efeitos).toEqual([{ tipo: 'recusado', motivo: 'nao_encaixa' }])
    const cedo = agir(salvo, comeco, [PECA, OUTRA], { tipo: 'por', encaixeId: ENCAIXE_DA_PECA_QUE_FALTA, vagaId: PECA.id })
    expect(cedo.efeitos).toEqual([])
    expect(cedo.mochila).toEqual([OUTRA])
    expect(cedo.progresso.resolvido).toBeNull()
    expect(agir(salvo, cedo.progresso, [], { tipo: 'deslizar', peca: 0 }).efeitos).toEqual([{ tipo: 'recusado', motivo: 'casa_tapada' }])
    // O jogador vê a casa vazia como encaixe, com a peça posta e quem pôs; a peça certa nunca vai pelo fio.
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle: salvo, progresso: cedo.progresso, mochila: [] })
    const lida = lerVistaDoPuzzle(JSON.parse(JSON.stringify(vista)))
    expect(lida?.deslizantes?.pecaFora).toBe(true)
    expect(lida?.encaixes).toEqual([expect.objectContaining({ id: ENCAIXE_DA_PECA_QUE_FALTA, posta: expect.objectContaining({ por: 'Lara' }) })])
    expect(JSON.stringify(vista)).not.toContain(ITEM)

    // O Bento tira: a peça volta para a mochila da Lara (quem pôs), e o progresso salvo guarda a casa livre.
    const tirada = agir(salvo, cedo.progresso, [], { tipo: 'tirar', encaixeId: ENCAIXE_DA_PECA_QUE_FALTA }, BENTO)
    expect(tirada.efeitos).toEqual([{ tipo: 'devolver', para: LARA, vaga: expect.objectContaining({ id: PECA.id, itemId: ITEM }) }])
    const livre = lerProgressoDoPuzzle(JSON.parse(JSON.stringify(tirada.progresso)))
    if (livre === undefined) throw new Error('o progresso salvo não foi lido')
    expect(livre.encaixes[ENCAIXE_DA_PECA_QUE_FALTA]).toBeNull()

    // A figura certa por deslizadas: sem a peça, não resolve.
    const quase: ProgressoDoPuzzle = { ...livre, deslizantes: { casas: [...QUASE], lances: 0, ultimas: [] } }
    const pronta = agir(salvo, quase, [], { tipo: 'deslizar', peca: 7 })
    expect(pronta.efeitos).toEqual([])
    expect(pronta.progresso.resolvido).toBeNull()

    // A Lara encaixa a peça com a figura certa: assenta e resolve, e a peça fica (resolvido não devolve).
    const fecha = agir(salvo, pronta.progresso, [PECA], { tipo: 'por', encaixeId: ENCAIXE_DA_PECA_QUE_FALTA, vagaId: PECA.id })
    expect(fecha.efeitos.map((efeito) => efeito.tipo)).toEqual(['resolveu', 'entregar'])
    expect(fecha.mochila).toEqual([])
    expect(agir(salvo, fecha.progresso, [], { tipo: 'tirar', encaixeId: ENCAIXE_DA_PECA_QUE_FALTA }, BENTO).efeitos).toEqual([{ tipo: 'recusado', motivo: 'resolvido' }])
  })

  it('o puzzle salvo antes da opção lê igual e fecha sozinho com a figura certa, como antes', () => {
    const antigo = { tipo: 'deslizantes', modo: 'figura', material: 'madeira', figura: 'farol', imagem: null, lado: 3, chave: 0, alvo: 8, embaralho: 424242 }
    const lido = lerDeslizantes(antigo)
    expect(lido).toEqual(antigo)
    expect(lido !== null && 'pecaFora' in lido).toBe(false)
    // A peça fora só vale no modo figura: no modo chave, a opção guardada não cria encaixe.
    expect(comPecaQueFalta(tabuleiro({ modo: 'chave', pecaFora: true })).encaixes).toEqual([])

    const puzzle = lerPuzzle(JSON.parse(JSON.stringify({ ...tabuleiro({}), futuro: antigo })))
    expect(puzzle.encaixes).toEqual([])
    const quase: ProgressoDoPuzzle = { ...progressoInicial(puzzle), deslizantes: { casas: [...QUASE], lances: 0, ultimas: [] } }
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: quase, mochila: [] })
    expect(vista.encaixes).toEqual([])
    expect(vista.deslizantes !== undefined && 'pecaFora' in vista.deslizantes).toBe(false)
    expect(agir(puzzle, quase, [], { tipo: 'deslizar', peca: 7 }).efeitos.map((efeito) => efeito.tipo)).toEqual(['resolveu', 'entregar'])
  })
})
