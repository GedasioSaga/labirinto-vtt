import { describe, expect, it } from 'vitest'
import type { CarriedItem } from '../../types/map'
import { agirNoPuzzle, contagemDoPuzzle, encaixeCheio, mesmaPessoa, pecasPostas, pesoDe, progressoInicial, somaDaBandeja } from '../motor'
import { puzzleDoModelo } from '../padroes'
import type { AcaoNoPuzzle, ContextoDoMotor, EncaixeDoPuzzle, ProgressoDoPuzzle, Puzzle, ResultadoDoMotor } from '../tipos'

/**
 * CARACTERIZAÇÃO do motor de encaixe (Fase 3 da arrumação,
 * docs/planos/arrumacao-2026-12/PLANO.md). As mecânicas têm teste próprio ao
 * lado delas; o encaixe de peça, as metades, a bandeja da troca de peso, a
 * devolução para a mochila e o castigo não tinham. Aqui cada caminho roda em
 * sequência e o resultado inteiro (progresso, mochila e efeitos) fica gravado
 * no snapshot, antes de as leituras, o andamento e o encaixe saírem do `motor.ts`.
 */

const LARA = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }
const BENTO = { personagemId: 'p-bento', tokenId: 't-bento', nome: 'Bento' }
const JOIA = { nome: 'Joia do pedestal', itemId: 'joia' }

function contexto(modo: ContextoDoMotor['modo'] = 'jogo', quem = LARA): ContextoDoMotor {
  let n = 0
  return { quem, agora: 1_700_000_000_000, modo, pecaDoAcervo: (itemId) => (itemId === 'joia' ? { ...JOIA } : null), novoId: () => `novo-${++n}` }
}

function encaixeDePeca(id: string, itemId: string | null): EncaixeDoPuzzle {
  return { id, x: 10, y: 10, t: 8, forma: 'redondo', jeito: 'peca', itemId }
}

function puzzleCom(mudancas: Partial<Puzzle>): Puzzle {
  return { ...puzzleDoModelo('fonte'), ...mudancas }
}

/** Roda as ações em sequência; a recusada não muda nada, como no host. */
function rodar(puzzle: Puzzle, mochila: CarriedItem[], passos: readonly { acao: AcaoNoPuzzle; ctx?: ContextoDoMotor }[], inicio?: ProgressoDoPuzzle): ResultadoDoMotor[] {
  let progresso = inicio ?? progressoInicial(puzzle)
  let agora: readonly CarriedItem[] = mochila
  const resultados: ResultadoDoMotor[] = []
  for (const passo of passos) {
    const resultado = agirNoPuzzle(puzzle, progresso, agora, passo.acao, passo.ctx ?? contexto())
    resultados.push(resultado)
    progresso = resultado.progresso
    agora = resultado.mochila
  }
  return resultados
}

describe('motor de encaixe: o comportamento de antes da partição', () => {
  it('qualquer lugar: vaga sem item, cópia a mais, o fecho e o pedido depois de resolvido', () => {
    const puzzle = puzzleCom({ regra: 'qualquerLugar', encaixes: [encaixeDePeca('e1', 'garca'), encaixeDePeca('e2', 'sapo')] })
    const mochila: CarriedItem[] = [
      { id: 'v1', nome: 'Garça', itemId: 'garca', quantidade: 2 },
      { id: 'v2', nome: 'Sapo', itemId: 'sapo', acesa: true },
      { id: 'v3', nome: 'Pedra solta' },
    ]
    expect(
      rodar(puzzle, mochila, [
        { acao: { tipo: 'por', encaixeId: 'e1', vagaId: 'v3' } },
        { acao: { tipo: 'por', encaixeId: 'e1', vagaId: 'v1' } },
        { acao: { tipo: 'por', encaixeId: 'e2', vagaId: 'v1' } },
        { acao: { tipo: 'por', encaixeId: 'eX', vagaId: 'v2' } },
        { acao: { tipo: 'por', encaixeId: 'e2', vagaId: 'vX' } },
        { acao: { tipo: 'por', encaixeId: 'e2', vagaId: 'v2' } },
        { acao: { tipo: 'tirar', encaixeId: 'e1' } },
      ]),
    ).toMatchSnapshot()
  })

  it('a peça de outra pessoa: pôr por cima é recusado e tirar a devolve por efeito; a própria volta à mochila', () => {
    const puzzle = puzzleCom({ regra: 'qualquerLugar', encaixes: [encaixeDePeca('e1', 'garca'), encaixeDePeca('e2', 'sapo'), encaixeDePeca('e3', 'peixe')] })
    const mochila: CarriedItem[] = [
      { id: 'v1', nome: 'Garça', itemId: 'garca' },
      { id: 'v2', nome: 'Sapo', itemId: 'sapo' },
    ]
    expect(
      rodar(puzzle, mochila, [
        { acao: { tipo: 'por', encaixeId: 'e1', vagaId: 'v1' }, ctx: contexto('jogo', BENTO) },
        { acao: { tipo: 'por', encaixeId: 'e1', vagaId: 'v2' } },
        { acao: { tipo: 'tirar', encaixeId: 'e1' } },
        { acao: { tipo: 'tirar', encaixeId: 'e1' } },
        { acao: { tipo: 'por', encaixeId: 'e2', vagaId: 'v2' } },
        { acao: { tipo: 'tirar', encaixeId: 'e2' } },
      ]),
    ).toMatchSnapshot()
  })

  it('ordem certa: tudo cheio na ordem errada castiga; trocar a própria peça a devolve', () => {
    const puzzle = puzzleCom({ regra: 'ordem', castigo: { tipo: 'dano', pv: 3, texto: 'Ai' }, encaixes: [encaixeDePeca('e1', 'a'), encaixeDePeca('e2', 'b')] })
    const mochila: CarriedItem[] = [
      { id: 'va', nome: 'A', itemId: 'a' },
      { id: 'vb', nome: 'B', itemId: 'b' },
    ]
    expect(
      rodar(puzzle, mochila, [
        { acao: { tipo: 'por', encaixeId: 'e1', vagaId: 'vb' } },
        { acao: { tipo: 'por', encaixeId: 'e2', vagaId: 'va' } },
        { acao: { tipo: 'tirar', encaixeId: 'e1' } },
        { acao: { tipo: 'tirar', encaixeId: 'e2' } },
        { acao: { tipo: 'por', encaixeId: 'e1', vagaId: 'va' } },
        { acao: { tipo: 'por', encaixeId: 'e2', vagaId: 'vb' }, ctx: contexto('teste') },
      ]),
    ).toMatchSnapshot()
  })

  it('lugar certo: sem peça escolhida e peça errada', () => {
    const puzzle = puzzleCom({ regra: 'lugarCerto', encaixes: [encaixeDePeca('e1', null), encaixeDePeca('e2', 'certa')] })
    const mochila: CarriedItem[] = [{ id: 'v1', nome: 'Errada', itemId: 'errada' }]
    expect(
      rodar(puzzle, mochila, [
        { acao: { tipo: 'por', encaixeId: 'e1', vagaId: 'v1' } },
        { acao: { tipo: 'por', encaixeId: 'e2', vagaId: 'v1' } },
        { acao: { tipo: 'tirar', encaixeId: 'e2' } },
      ]),
    ).toMatchSnapshot()
  })

  it('metades: o lado pedido, a metade repetida, o juntar e o tirar das duas', () => {
    const metades: EncaixeDoPuzzle = { id: 'm', x: 50, y: 50, t: 10, forma: 'joia', jeito: 'metades', metades: ['ma', 'mb'], vira: { nome: 'Medalhão', imagem: null } }
    const puzzle = puzzleCom({ regra: 'qualquerLugar', encaixes: [metades, encaixeDePeca('e2', 'garca')] })
    const mochila: CarriedItem[] = [
      { id: 'v1', nome: 'Metade A', itemId: 'ma', quantidade: 2 },
      { id: 'v2', nome: 'Metade B', itemId: 'mb' },
      { id: 'v3', nome: 'Outra', itemId: 'outra' },
    ]
    expect(
      rodar(puzzle, mochila, [
        { acao: { tipo: 'por', encaixeId: 'm', vagaId: 'v1', metade: 'b' } },
        { acao: { tipo: 'por', encaixeId: 'm', vagaId: 'v3' } },
        { acao: { tipo: 'por', encaixeId: 'm', vagaId: 'v1' } },
        { acao: { tipo: 'por', encaixeId: 'm', vagaId: 'v1' } },
        { acao: { tipo: 'por', encaixeId: 'm', vagaId: 'v2' }, ctx: contexto('jogo', BENTO) },
        { acao: { tipo: 'tirar', encaixeId: 'm' } },
      ]),
    ).toMatchSnapshot()
  })

  it('troca de peso: sem peso, bandeja, peso errado, a troca, a joia na mochila e o pedido depois', () => {
    const puzzle = puzzleCom({
      regra: 'qualquerLugar',
      castigo: { tipo: 'barulho', texto: 'Estrondo' },
      encaixes: [encaixeDePeca('e1', 'garca')],
      troca: { guarda: 'joia', peso: 4, pesos: { p1: 1, p3: 3 }, x: 79, y: 54 },
    })
    const mochila: CarriedItem[] = [
      { id: 'v1', nome: 'Pedra leve', itemId: 'p1' },
      { id: 'v3', nome: 'Pedra pesada', itemId: 'p3' },
      { id: 'v9', nome: 'Sem peso', itemId: 'x' },
      { id: 'novo-1', nome: 'Ocupa o id novo' },
    ]
    expect(
      rodar(puzzle, mochila, [
        { acao: { tipo: 'tirarDaBandeja' } },
        { acao: { tipo: 'porNaBandeja', vagaId: 'v9' } },
        { acao: { tipo: 'porNaBandeja', vagaId: 'vX' } },
        { acao: { tipo: 'porNaBandeja', vagaId: 'v3' } },
        { acao: { tipo: 'trocar' } },
        { acao: { tipo: 'porNaBandeja', vagaId: 'v1' } },
        { acao: { tipo: 'tirarDaBandeja' } },
        { acao: { tipo: 'porNaBandeja', vagaId: 'v1' } },
        { acao: { tipo: 'trocar' } },
        { acao: { tipo: 'trocar' } },
        { acao: { tipo: 'porNaBandeja', vagaId: 'v1' } },
        { acao: { tipo: 'tirarDaBandeja' } },
      ]),
    ).toMatchSnapshot()
  })

  it('troca de peso com a peça guardada apagada do acervo e bandeja vazia', () => {
    const puzzle = puzzleCom({ regra: 'qualquerLugar', encaixes: [], troca: { guarda: 'sumiu', peso: 1, pesos: { p1: 1 }, x: 0, y: 0 } })
    const mochila: CarriedItem[] = [{ id: 'v1', nome: 'Pedra', itemId: 'p1' }]
    expect(
      rodar(puzzle, mochila, [
        { acao: { tipo: 'trocar' } },
        { acao: { tipo: 'porNaBandeja', vagaId: 'v1' } },
        { acao: { tipo: 'trocar' } },
      ]),
    ).toMatchSnapshot()
  })

  it('as leituras do progresso', () => {
    const metades: EncaixeDoPuzzle = { id: 'm', x: 50, y: 50, t: 10, forma: 'joia', jeito: 'metades', metades: ['ma', 'mb'], vira: { nome: 'Medalhão', imagem: null } }
    const puzzle = puzzleCom({ encaixes: [encaixeDePeca('e1', 'garca'), metades], troca: { guarda: 'joia', peso: 4, pesos: { p1: 1, p3: 3 }, x: 0, y: 0 } })
    const posta = { vaga: { id: 'v1', nome: 'Garça', itemId: 'garca' }, por: LARA }
    const meia = { vaga: { id: 'v2', nome: 'Metade A', itemId: 'ma' }, por: BENTO }
    const pedra = { vaga: { id: 'v3', nome: 'Pedra', itemId: 'p3' }, por: LARA }
    const semPeso = { vaga: { id: 'v4', nome: 'Pedra velha', itemId: 'sumiu' }, por: LARA }
    const progresso: ProgressoDoPuzzle = { ...progressoInicial(puzzle), encaixes: { e1: posta, m: { a: meia, b: null } }, bandeja: [pedra, semPeso] }
    expect({
      inicial: progressoInicial(puzzle),
      contagem: contagemDoPuzzle(puzzle, progresso),
      cheios: puzzle.encaixes.map((encaixe) => encaixeCheio(encaixe, progresso)),
      constructor: encaixeCheio(encaixeDePeca('constructor', null), progresso),
      postas: pecasPostas(progresso),
      pesos: [pesoDe({ pesos: { p1: 1 } }, 'p1'), pesoDe({ pesos: { p1: 1 } }, 'x'), pesoDe({ pesos: { p1: 1 } }, undefined), pesoDe({ pesos: { p1: 1 } }, 'toString')],
      soma: somaDaBandeja({ pesos: { p1: 1, p3: 3 } }, progresso.bandeja),
      mesma: [mesmaPessoa(LARA, LARA), mesmaPessoa(LARA, BENTO), mesmaPessoa({ personagemId: null, tokenId: 't', nome: 'x' }, { personagemId: null, tokenId: 't', nome: 'y' })],
    }).toMatchSnapshot()
  })
})
