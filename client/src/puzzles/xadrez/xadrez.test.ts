import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { lerAcaoNoPuzzle, lerProgressoDoPuzzle, lerPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { ContextoDoMotor, ProgressoDoPuzzle, Puzzle, XadrezDoPuzzle } from '../tipos'
import { MINIMO_DAS_PRONTAS, POSICOES_PRONTAS } from './prontas'
import { conferirPosicao, lancesQueForcamMate, lerXadrez, linhaQueResolve, posicaoDoJogo, xadrezDaPronta } from './xadrez'

/**
 * XADREZ COM REGRAS (29/11, 4ª leva). As metas, escritas antes do código: toda
 * posição pronta tem o mínimo que a busca achou, e as de mate têm um só primeiro
 * lance que resolve no mínimo; a conferência de cada uma leva menos de 100 ms
 * (a tela não pode ter tarefa longa de 200 ms); no motor, o lance fora da regra
 * e a casa guardada não contam nem castigam, as pretas respondem, o mate e as
 * marcas resolvem, o castigo cai a cada N lances e a posição sem mate cai na
 * pronta (a ficha avisa).
 */
const CONTEXTO: ContextoDoMotor = { quem: { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => 'novo' }

function puzzleDo(xadrez: XadrezDoPuzzle): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: xadrez, castigo: { tipo: 'armadilha', pv: 2, texto: '' }, desfecho: { ...base.desfecho, abrePorta: true } }
}

describe('xadrez com regras', () => {
  it('as prontas: o mínimo da busca, um só primeiro lance no mate e a conferência abaixo de 100 ms', () => {
    for (const pronta of POSICOES_PRONTAS) {
      const inicio = performance.now()
      const conferida = conferirPosicao(pronta)
      expect(performance.now() - inicio, pronta.id).toBeLessThan(100)
      expect(conferida, pronta.id).toEqual({ valida: true, minimo: MINIMO_DAS_PRONTAS[pronta.id] })
      if (pronta.objetivo === 'mate') expect(lancesQueForcamMate([...pronta.pecas], pronta.lado, MINIMO_DAS_PRONTAS[pronta.id] ?? 0), pronta.id).toHaveLength(1)
      // A linha que resolve (o Ver resolvido e o robô) tem o mínimo de lances.
      expect(linhaQueResolve(xadrezDaPronta(pronta)), pronta.id).toHaveLength(MINIMO_DAS_PRONTAS[pronta.id] ?? -1)
    }
  })

  it('no motor: recusas sem contar, a resposta das pretas, o mate, as marcas, o castigo a cada N, o Recomeçar e a posição sem mate', () => {
    // A Escada (mate em 2), com castigo a cada 2 lances.
    const escada = { ...xadrezDaPronta(POSICOES_PRONTAS[0] as (typeof POSICOES_PRONTAS)[number]), castigoACada: 2 }
    const puzzle = lerPuzzle(puzzleDo(escada)) as Puzzle
    expect(puzzle.futuro).toEqual(escada)
    let progresso = progressoInicial(puzzle)
    // A torre não anda em diagonal: recusa, sem lance contado nem castigo.
    const torto = agirNoPuzzle(puzzle, progresso, [], { tipo: 'lance', de: 15, para: 22 }, CONTEXTO)
    expect(torto.efeitos).toEqual([{ tipo: 'recusado', motivo: 'lance_ilegal' }])
    // Um lance que não é o da solução: as pretas respondem e o tabuleiro escapa do mate em 2.
    const fraco = agirNoPuzzle(puzzle, progresso, [], lerAcaoNoPuzzle({ tipo: 'lance', de: 35, para: 34 }) ?? { tipo: 'recomecar' }, CONTEXTO)
    expect(fraco.progresso.xadrez?.lances).toBe(1)
    expect(fraco.progresso.xadrez?.ultima?.resposta).toBeDefined()
    const vistaFraca = vistaDoPuzzle({ desafioId: 'd-xadrez', puzzle, progresso: fraco.progresso, mochila: [] })
    expect(lerVistaDoPuzzle(JSON.parse(JSON.stringify(vistaFraca)))?.xadrez?.ultima?.antes).toHaveLength(5)
    // O Recomeçar volta ao começo e mantém a conta; a linha que resolve dá o mate, e o 2º lance castiga.
    const recomecado = agirNoPuzzle(puzzle, fraco.progresso, [], { tipo: 'recomecar' }, CONTEXTO)
    expect(recomecado.progresso.xadrez?.lances).toBe(1)
    progresso = recomecado.progresso
    const linha = linhaQueResolve(escada)
    expect(linha).toHaveLength(2)
    const primeiro = agirNoPuzzle(puzzle, progresso, [], { tipo: 'lance', ...(linha[0] as { de: number; para: number }) }, CONTEXTO)
    expect(primeiro.efeitos.some((e) => e.tipo === 'castigar')).toBe(true)
    // O progresso vai e volta pelo leitor (o host o salva) antes do 2º lance.
    const relido = lerProgressoDoPuzzle(JSON.parse(JSON.stringify(primeiro.progresso)))
    expect(relido?.xadrez).toEqual(primeiro.progresso.xadrez)
    const segundo = agirNoPuzzle(puzzle, relido as ProgressoDoPuzzle, [],{ tipo: 'lance', ...(linha[1] as { de: number; para: number }) }, CONTEXTO)
    expect(segundo.efeitos.map((e) => e.tipo)).toEqual(['resolveu', 'entregar'])
    // Nas marcas (a Travessia): a casa guardada recusa com o motivo dela; a linha leva o cavalo à marca.
    const travessia = xadrezDaPronta(POSICOES_PRONTAS.find((p) => p.id === 'travessia') as (typeof POSICOES_PRONTAS)[number])
    const dasMarcas = puzzleDo(travessia)
    let andando = progressoInicial(dasMarcas)
    expect(agirNoPuzzle(dasMarcas, andando, [], { tipo: 'lance', de: 9, para: 18 }, CONTEXTO).efeitos).toEqual([{ tipo: 'recusado', motivo: 'casa_guardada' }])
    for (const lance of linhaQueResolve(travessia)) andando = agirNoPuzzle(dasMarcas, andando, [], { tipo: 'lance', ...lance }, CONTEXTO).progresso
    expect(andando.resolvido?.por).toBe('Lara')
    // Montada sem rei preto: não vale, o jogo usa a primeira pronta do objetivo, e a leitura hostil não quebra.
    const semRei = lerXadrez({ tipo: 'xadrez', lado: 6, objetivo: 'mate', pecas: [{ casa: 3, cor: 'branca', tipo: 'dama' }, { casa: 99, cor: 'preta', tipo: 'rei' }, 'x'], marcas: 7, acabamento: 'ouro', castigoACada: -1 }) as XadrezDoPuzzle
    expect(semRei.pecas).toEqual([{ casa: 3, cor: 'branca', tipo: 'dama' }])
    expect(semRei.acabamento).toBe('nogueira')
    expect(conferirPosicao(semRei)).toEqual({ valida: false, motivo: 'Falta o rei preto: é nele que se dá o mate.' })
    expect(posicaoDoJogo(semRei).trocadaPor?.id).toBe('escada')
  })
})
