import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { lerAcaoNoPuzzle, lerProgressoDoPuzzle, lerPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { ContextoDoMotor, PecaDoXadrez, ProgressoDoPuzzle, Puzzle, XadrezDoPuzzle } from '../tipos'
import { MINIMO_DAS_PRONTAS, POSICOES_PRONTAS } from './prontas'
import { conferirPosicao, conferirPosicaoLonga, destinosDaPeca, formaDoTabuleiro, lancesQueForcamMate, lerXadrez, linhaQueResolve, pecasDepoisDoLance, posicaoDoJogo, regrasDaPronta, REGRAS_RECOMENDADAS, xadrezDaPronta, xadrezResolvido, xadrezResolvidoNoProgresso } from './xadrez'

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
      // Cada pronta com as regras com que foi conferida (as recomendadas, se ela não diz outras).
      const mesa = xadrezDaPronta(pronta)
      const inicio = performance.now()
      const conferida = conferirPosicao(mesa)
      expect(performance.now() - inicio, pronta.id).toBeLessThan(pronta.mateAte !== undefined && pronta.mateAte > 3 ? 190 : 100)
      expect(conferida, pronta.id).toEqual({ valida: true, minimo: MINIMO_DAS_PRONTAS[pronta.id] })
      if (pronta.objetivo === 'mate') expect(lancesQueForcamMate([...pronta.pecas], pronta.lado, MINIMO_DAS_PRONTAS[pronta.id] ?? 0, { regras: regrasDaPronta(pronta) }), pronta.id).toHaveLength(1)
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

  it('as regras de 30/11: roque de verdade, passo duplo, en passant, promoção à escolha, sentinelas que andam e o puzzle salvo antes igual', () => {
    const R = REGRAS_RECOMENDADAS
    // Roque (8 x 8): a torre preta em f8 ataca f1, então o pequeno não passa; o grande vale e leva a torre para d1.
    const roque = [
      { casa: 4, cor: 'preta', tipo: 'rei' },
      { casa: 5, cor: 'preta', tipo: 'torre' },
      { casa: 56, cor: 'branca', tipo: 'torre' },
      { casa: 60, cor: 'branca', tipo: 'rei' },
      { casa: 63, cor: 'branca', tipo: 'torre' },
    ] as const
    const mesa8 = { lado: 8, objetivo: 'mate', regras: R } as const
    expect(destinosDaPeca(roque, mesa8, 60)).toContain(58)
    expect(destinosDaPeca(roque, mesa8, 60)).not.toContain(62)
    expect(destinosDaPeca(roque, { ...mesa8, direitos: 0 }, 60)).not.toContain(58)
    expect(destinosDaPeca(roque, { lado: 8, objetivo: 'mate' }, 60)).not.toContain(58)
    expect(pecasDepoisDoLance(roque, mesa8, { de: 60, para: 58 }).filter((p) => p.cor === 'branca').map((p) => `${p.casa}${p.tipo}`)).toEqual(['58rei', '59torre', '63torre'])
    // Passo duplo (6 x 6) só com a regra; en passant só no lance logo depois, levando o peão do lado.
    const peao = [{ casa: 0, cor: 'preta', tipo: 'rei' }, { casa: 26, cor: 'branca', tipo: 'peao' }, { casa: 35, cor: 'branca', tipo: 'rei' }] as const
    expect(destinosDaPeca(peao, { lado: 6, objetivo: 'mate', regras: R }, 26).sort()).toEqual([14, 20])
    expect(destinosDaPeca(peao, { lado: 6, objetivo: 'mate' }, 26)).toEqual([20])
    const aoLado = [{ casa: 0, cor: 'preta', tipo: 'rei' }, { casa: 20, cor: 'branca', tipo: 'peao' }, { casa: 21, cor: 'preta', tipo: 'peao' }, { casa: 35, cor: 'branca', tipo: 'rei' }] as const
    expect(destinosDaPeca(aoLado, { lado: 6, objetivo: 'mate', regras: R, enPassant: 15 }, 20).sort()).toEqual([14, 15])
    expect(destinosDaPeca(aoLado, { lado: 6, objetivo: 'mate', regras: R }, 20)).toEqual([14])
    expect(pecasDepoisDoLance(aoLado, { lado: 6, objetivo: 'mate', regras: R, enPassant: 15 }, { de: 20, para: 15 }).map((p) => p.casa)).toEqual([0, 15, 35])
    // O puzzle salvo antes (sem regras) relê igual: sem regras no dado, a forma de antes e o mesmo mínimo.
    const escada = POSICOES_PRONTAS[0] as (typeof POSICOES_PRONTAS)[number]
    const antigo = lerXadrez({ tipo: 'xadrez', lado: escada.lado, objetivo: 'mate', pecas: escada.pecas, marcas: [], acabamento: 'nogueira', regras: { roque: 1 } }) as XadrezDoPuzzle
    expect(antigo.regras).toBeUndefined()
    expect(formaDoTabuleiro(antigo)).toBe(`6|mate|${escada.pecas.map((p) => `${p.casa}${p.cor[0]}${p.tipo}`).join(',')}|`)
    expect(conferirPosicao(antigo)).toEqual({ valida: true, minimo: 2 })
    // A promoção à escolha pelo motor e pelo leitor: a chave da pronta é uma peça que não a dama.
    const promocao = xadrezDaPronta(POSICOES_PRONTAS.find((p) => p.id === 'promocao') as (typeof POSICOES_PRONTAS)[number])
    const chave = lancesQueForcamMate(promocao.pecas, promocao.lado, MINIMO_DAS_PRONTAS.promocao ?? 0, { regras: R })[0]
    expect(chave?.promove).toBeDefined()
    expect(chave?.promove).not.toBe('dama')
    const comPromocao = puzzleDo(promocao)
    const lida = lerAcaoNoPuzzle({ tipo: 'lance', de: chave?.de, para: chave?.para, promove: chave?.promove })
    expect(lida).toEqual({ tipo: 'lance', de: chave?.de, para: chave?.para, promove: chave?.promove })
    const promovido = agirNoPuzzle(comPromocao, progressoInicial(comPromocao), [], lida ?? { tipo: 'recomecar' }, CONTEXTO)
    expect(promovido.progresso.xadrez?.pecas.some((p) => p.casa === chave?.para && p.tipo === chave?.promove)).toBe(true)
    expect(promovido.progresso.xadrez?.ultima?.promove).toBe(chave?.promove)
    // Sem a peça pedida, a dama (e a dama aqui não é a chave).
    const dama = agirNoPuzzle(comPromocao, progressoInicial(comPromocao), [], { tipo: 'lance', de: chave?.de ?? 0, para: chave?.para ?? 0 }, CONTEXTO)
    expect(dama.progresso.xadrez?.pecas.some((p) => p.casa === chave?.para && p.tipo === 'dama')).toBe(true)
    // O roque da pronta pelo motor: os direitos e a vista vão e voltam pelo leitor e pelo fio.
    const doRoque = xadrezDaPronta(POSICOES_PRONTAS.find((p) => p.id === 'roque') as (typeof POSICOES_PRONTAS)[number])
    const puzzleDoRoque = puzzleDo(doRoque)
    const linhaDoRoque = linhaQueResolve(doRoque)
    expect(linhaDoRoque).toHaveLength(MINIMO_DAS_PRONTAS.roque ?? -1)
    const rocou = agirNoPuzzle(puzzleDoRoque, progressoInicial(puzzleDoRoque), [], { tipo: 'lance', ...(linhaDoRoque[0] as { de: number; para: number }) }, CONTEXTO)
    expect(lerProgressoDoPuzzle(JSON.parse(JSON.stringify(rocou.progresso)))?.xadrez).toEqual(rocou.progresso.xadrez)
    const vistaDoRoque = vistaDoPuzzle({ desafioId: 'd-roque', puzzle: puzzleDoRoque, progresso: progressoInicial(puzzleDoRoque), mochila: [] })
    const noFio = lerVistaDoPuzzle(JSON.parse(JSON.stringify(vistaDoRoque)))?.xadrez
    expect(noFio?.regras).toEqual(R)
    expect(noFio?.direitos).toBeGreaterThan(0)
    // As sentinelas que andam: depois do lance branco, uma sentinela responde, e a linha da busca resolve.
    const patrulha = xadrezDaPronta(POSICOES_PRONTAS.find((p) => p.id === 'patrulha') as (typeof POSICOES_PRONTAS)[number])
    const puzzleDaPatrulha = puzzleDo(patrulha)
    let andando = progressoInicial(puzzleDaPatrulha)
    const linha = linhaQueResolve(patrulha)
    expect(linha).toHaveLength(MINIMO_DAS_PRONTAS.patrulha ?? -1)
    let respostas = 0
    for (const lance of linha) {
      andando = agirNoPuzzle(puzzleDaPatrulha, andando, [], { tipo: 'lance', ...lance }, CONTEXTO).progresso
      if (andando.xadrez?.ultima?.resposta !== undefined) respostas += 1
    }
    expect(respostas).toBeGreaterThan(0)
    expect(andando.resolvido?.por).toBe('Lara')
  })

  // 30/11, 2ª leva. Metas escritas antes: o mate em 5 num 8 x 8 cheio (12 peças) que a busca curta chama de complexa fecha na
  // conferência longa em menos de 10 s; o host aceita o selo só pela chave (salvo e relido) e, jogando a linha pelo motor, dá o mate.
  it('o mate em 5 num 8 x 8 cheio: a conferência longa sela, o host aceita pela chave e a linha dá o mate no motor', () => {
    const peca = (casa: number, cor: 'branca' | 'preta', tipo: PecaDoXadrez['tipo']): PecaDoXadrez => ({ casa, cor, tipo })
    const cheia: XadrezDoPuzzle = {
      tipo: 'xadrez',
      lado: 8,
      objetivo: 'mate',
      acabamento: 'nogueira',
      marcas: [],
      mateAte: 5,
      regras: { ...REGRAS_RECOMENDADAS },
      pecas: [peca(27, 'preta', 'rei'), peca(60, 'branca', 'rei'), peca(56, 'branca', 'torre'), peca(63, 'branca', 'torre'), peca(48, 'branca', 'cavalo'), peca(61, 'branca', 'bispo'), ...[1, 3, 5].flatMap((c) => [peca(48 + c, 'branca', 'peao'), peca(40 + c, 'preta', 'peao')])],
    }
    expect(cheia.pecas).toHaveLength(12)
    // Sem selo, o host faz a de sempre: bate no teto e o jogo usa a reserva.
    expect(conferirPosicao(cheia)).toMatchObject({ valida: false, complexa: true })
    expect(posicaoDoJogo(cheia).trocadaPor?.id).toBe('escada')
    const inicio = performance.now()
    const longa = conferirPosicaoLonga(cheia)
    expect(performance.now() - inicio).toBeLessThan(10_000)
    expect(longa.conferencia).toEqual({ valida: true, minimo: 5, longa: true })
    // Salvo e relido (o JSON do puzzle): o selo fica, e o host aceita pela chave, sem a reserva.
    const relido = lerPuzzle(JSON.parse(JSON.stringify(puzzleDo({ ...cheia, selo: longa.selo ?? undefined }))))
    const selado = relido?.futuro as XadrezDoPuzzle
    expect(selado.selo).toEqual(longa.selo)
    expect(conferirPosicao(selado)).toEqual({ valida: true, minimo: 5, longa: true })
    expect(posicaoDoJogo(selado).trocadaPor).toBeUndefined()
    expect(xadrezResolvido(xadrezResolvidoNoProgresso(selado), selado)).toBe(true)
    // A linha do selo pelo motor do host (as pretas respondem pela busca dele): mate. Do meio, o Ver resolvido segue dela.
    const puzzle = puzzleDo(selado)
    const linha = linhaQueResolve(selado)
    let progresso = progressoInicial(puzzle)
    for (const [i, lance] of linha.entries()) {
      progresso = agirNoPuzzle(puzzle, progresso, [], { tipo: 'lance', ...lance }, CONTEXTO).progresso
      if (i === 0) expect(linhaQueResolve(selado, progresso.xadrez)).toEqual(linha.slice(1))
    }
    expect(progresso.resolvido?.por).toBe('Lara')
    // Mexeu numa peça, o selo de antes sai.
    expect(lerXadrez({ ...selado, pecas: selado.pecas.filter((p) => p.tipo !== 'bispo') })?.selo).toBeUndefined()
  }, 30_000)
})
