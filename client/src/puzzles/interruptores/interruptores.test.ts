import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { ContextoDoMotor, InterruptoresDoPuzzle, ProgressoDoPuzzle, Puzzle } from '../tipos'
import { alvoDosInterruptores, interruptoresPadrao, lerInterruptores, problemaDoComecoAMao, puxar as puxarAsLuzes } from './interruptores'
import { comFusivelDoPainel } from './fusivel'
import { ENCAIXE_DA_PECA_QUE_FALTA } from '../deslizantes/deslizantes'
import { giratoriasPadrao } from '../giratorias/giratorias'

/**
 * OS INTERRUPTORES COM ESTADO (28/11): cada alavanca vira o lampião dela e os
 * ligados pela regra; o painel resolve quando bate com o alvo e destrava o que o
 * mestre escolheu; o jogador recebe pelo fio só o que cada lampião mostra, nunca
 * quem vira quem. Semente fixa: o mesmo começo em toda rodada.
 */

const QUEM = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }

function contexto(): ContextoDoMotor {
  let n = 0
  return { quem: QUEM, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `novo-${++n}` }
}

function painel(mudar: Partial<InterruptoresDoPuzzle> = {}): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: { ...interruptoresPadrao(777), ...mudar }, desfecho: { ...base.desfecho, abrePorta: true } }
}

/** O que o jogador vê agora, pelo recorte. */
function luzesVistas(puzzle: Puzzle, progresso: ProgressoDoPuzzle): boolean[] {
  return vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [] }).interruptores?.luzes ?? []
}

function puxar(puzzle: Puzzle, progresso: ProgressoDoPuzzle, botao: number) {
  return agirNoPuzzle(puzzle, progresso, [], { tipo: 'apertar', botao }, contexto())
}

/** As luzes com os índices `virados` trocados. */
function virando(luzes: readonly boolean[], virados: readonly number[]): boolean[] {
  return luzes.map((acesa, i) => (virados.includes(i) ? !acesa : acesa))
}

describe('interruptores com estado', () => {
  it('a alavanca vira a dela e as ligadas pela regra (do lado, linha e coluna, a do mestre), e duas puxadas desfazem', () => {
    // 3 x 3, os do lado: a do meio vira a cruz pequena.
    const doLado = painel({ quantos: 9, ligacao: 'vizinhos' })
    const comeco = progressoInicial(doLado)
    const antes = luzesVistas(doLado, comeco)
    expect(antes).toHaveLength(9)
    const uma = puxar(doLado, comeco, 4)
    expect(luzesVistas(doLado, uma.progresso)).toEqual(virando(antes, [1, 3, 4, 5, 7]))
    expect(luzesVistas(doLado, puxar(doLado, uma.progresso, 4).progresso)).toEqual(antes)
    // A do canto vira ela e as duas encostadas.
    expect(luzesVistas(doLado, puxar(doLado, comeco, 0).progresso)).toEqual(virando(antes, [0, 1, 3]))

    // Linha e coluna: a do canto vira a linha e a coluna inteiras.
    const cruz = painel({ quantos: 9, ligacao: 'linha' })
    const daCruz = luzesVistas(cruz, progressoInicial(cruz))
    expect(luzesVistas(cruz, puxar(cruz, progressoInicial(cruz), 0).progresso)).toEqual(virando(daCruz, [0, 1, 2, 3, 6]))

    // A regra do mestre: a 3 leva a 1 junto (e só); a 1 vira só ela.
    const propria = painel({ quantos: 5, ligacao: 'propria', ligados: [[], [], [0], [], []] })
    const daPropria = luzesVistas(propria, progressoInicial(propria))
    expect(luzesVistas(propria, puxar(propria, progressoInicial(propria), 2).progresso)).toEqual(virando(daPropria, [0, 2]))
    expect(luzesVistas(propria, puxar(propria, progressoInicial(propria), 0).progresso)).toEqual(virando(daPropria, [0]))
  })

  it('bater com o desenho resolve na última puxada (não antes), entrega o desfecho com a porta e nunca castiga', () => {
    const desenho = [true, false, true, false, true, false]
    const puzzle = painel({ quantos: 6, ligacao: 'vizinhos', objetivo: 'desenho', desenho })
    let progresso = progressoInicial(puzzle)
    const comeco = luzesVistas(puzzle, progresso)
    expect(comeco).not.toEqual(desenho)

    // A solução por força bruta, com a regra contada aqui (2 x 3, os do lado), não a do motor.
    const doLado = (i: number) => [i, ...[i - 3, i + 3].filter((j) => j >= 0 && j < 6), ...(i % 3 > 0 ? [i - 1] : []), ...(i % 3 < 2 ? [i + 1] : [])]
    const solucao = Array.from({ length: 64 }, (_, mascara) => [0, 1, 2, 3, 4, 5].filter((i) => (mascara & (1 << i)) !== 0)).find((puxadas) => {
      const fim = puxadas.reduce((luzes, i) => virando(luzes, doLado(i)), comeco)
      return fim.every((acesa, i) => acesa === desenho[i])
    })
    expect(solucao).toBeDefined()

    const passos = solucao ?? []
    passos.forEach((alavanca, k) => {
      const passo = puxar(puzzle, progresso, alavanca)
      progresso = passo.progresso
      const ultimo = k === passos.length - 1
      expect(progresso.resolvido !== null).toBe(ultimo)
      if (ultimo) expect(passo.efeitos).toContainEqual(expect.objectContaining({ tipo: 'entregar', desfecho: expect.objectContaining({ abrePorta: true }) }))
    })
    expect(luzesVistas(puzzle, progresso)).toEqual(desenho)
    expect(progresso.erros).toBe(0)
    // Resolvido, o painel não mexe mais.
    expect(puxar(puzzle, progresso, 0).efeitos).toEqual([{ tipo: 'recusado', motivo: 'resolvido' }])
  })

  it('o fio leva ao jogador só o que cada lampião mostra (e a plaqueta, se o mestre a pôs), nunca a regra nem o começo', () => {
    const puzzle = painel({ quantos: 8, ligacao: 'propria', ligados: [[1], [2], [3], [], [], [], [], [0]], objetivo: 'desenho', desenho: [true, true, false, false, true, true, false, false] })
    const progresso = puxar(puzzle, progressoInicial(puzzle), 3).progresso
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [] })
    const fio = JSON.stringify(vista)
    expect(fio).not.toMatch(/ligados|ligacao|embaralho/)

    const lida = lerVistaDoPuzzle(JSON.parse(fio))
    expect(lida?.interruptores).toEqual({ material: 'latao', controle: 'alavanca', luzes: luzesVistas(puzzle, progresso), objetivo: 'desenho', desenho: [true, true, false, false, true, true, false, false] })
    expect(lida?.encaixes).toEqual([])
    expect(lida?.troca).toBeNull()

    // O desenho fora do painel fica com o mestre: o fio leva `null`.
    const escondido = { ...puzzle, futuro: { ...interruptoresPadrao(777), objetivo: 'desenho' as const, desenhoNoPainel: false } }
    expect(lerVistaDoPuzzle(JSON.parse(JSON.stringify(vistaDoPuzzle({ desafioId: 'd1', puzzle: escondido, progresso: progressoInicial(escondido), mochila: [] }))))?.interruptores?.desenho).toBeNull()
  })
})

describe('o castigo a cada N e o controle do painel (29/11)', () => {
  it('castiga só a cada N puxadas ou giros (nunca no teste, nunca no que resolve), e o painel salvo antes relê igual', () => {
    // Sem a opção, nada muda: o painel e o medalhão salvos antes relêem sem campo novo e puxar nunca castiga.
    const antigo = painel()
    expect(lerInterruptores(JSON.parse(JSON.stringify(antigo.futuro)))).toEqual(antigo.futuro)
    expect(agirNoPuzzle(antigo, progressoInicial(antigo), [], { tipo: 'apertar', botao: 0 }, contexto()).efeitos).toEqual([])
    // A cada 3 puxadas, com dano de 2: a 3ª e a 6ª castigam quem puxou; a 1ª, a 2ª, a 4ª e a 5ª, não.
    const comCastigo: Puzzle = { ...painel({ castigoACada: 3, ligacao: 'propria', ligados: [[], [], [], [], [], []], objetivo: 'desenho', desenho: [true, true, true, true, true, true] }), castigo: { tipo: 'dano', pv: 2, texto: '' } }
    let progresso = progressoInicial(comCastigo)
    const castigos: number[] = []
    for (let vez = 1; vez <= 6; vez++) {
      // Puxa sempre a mesma alavanca: o lampião só pisca, e o painel nunca fecha.
      const feito = agirNoPuzzle(comCastigo, progresso, [], { tipo: 'apertar', botao: 0 }, contexto())
      if (feito.efeitos.some((efeito) => efeito.tipo === 'castigar')) castigos.push(vez)
      if (vez % 3 === 0) expect(feito.efeitos).toContainEqual({ tipo: 'errou', em: 'puxadas' })
      progresso = feito.progresso
    }
    expect(castigos).toEqual([3, 6])
    expect(progresso.erros).toBe(2)
    // No Testar como jogador, a conta é a mesma mas ninguém é castigado de verdade.
    const teste = { ...contexto(), modo: 'teste' as const }
    let noTeste = progressoInicial(comCastigo)
    for (let vez = 1; vez <= 3; vez++) noTeste = agirNoPuzzle(comCastigo, noTeste, [], { tipo: 'apertar', botao: 0 }, teste).progresso
    expect(noTeste.erros).toBe(1)
    // O medalhão: a cada 3 giros (o mínimo; abaixo disso o disco relê desligado). O 3º castiga, a menos que feche o medalhão.
    const medalhao: Puzzle = { ...painel(), futuro: { ...giratoriasPadrao(4242), aneis: 3, castigoACada: 3 }, castigo: { tipo: 'dano', pv: 1, texto: '' } }
    const primeiro = agirNoPuzzle(medalhao, progressoInicial(medalhao), [], { tipo: 'girar', roda: 0, passo: 1 }, contexto())
    const segundo = agirNoPuzzle(medalhao, primeiro.progresso, [], { tipo: 'girar', roda: 0, passo: -1 }, contexto())
    const terceiro = agirNoPuzzle(medalhao, segundo.progresso, [], { tipo: 'girar', roda: 0, passo: 1 }, contexto())
    expect(primeiro.efeitos.map((efeito) => efeito.tipo)).not.toContain('castigar')
    expect(segundo.efeitos.map((efeito) => efeito.tipo)).not.toContain('castigar')
    expect(terceiro.progresso.resolvido === null ? terceiro.efeitos.map((efeito) => efeito.tipo) : ['castigar']).toContain('castigar')
  })

  it('o botão de apertar e o disjuntor vão pela vista e pelo fio; a vista de antes lê como alavanca', () => {
    for (const controle of ['botao', 'disjuntor'] as const) {
      const puzzle = painel({ controle })
      expect(lerInterruptores(JSON.parse(JSON.stringify(puzzle.futuro)))?.controle).toBe(controle)
      const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: progressoInicial(puzzle), mochila: [] })
      expect(vista.interruptores?.controle).toBe(controle)
      expect(lerVistaDoPuzzle(JSON.parse(JSON.stringify(vista)) as unknown)?.interruptores).toEqual(vista.interruptores)
    }
    const vista = JSON.parse(JSON.stringify(vistaDoPuzzle({ desafioId: 'd1', puzzle: painel({ controle: 'botao' }), progresso: progressoInicial(painel()), mochila: [] }))) as { interruptores: Record<string, unknown> }
    delete vista.interruptores.controle
    expect(lerVistaDoPuzzle(vista)?.interruptores?.controle).toBe('alavanca')
    vista.interruptores.controle = 'manivela'
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle(vista)
    expect(semATorta?.interruptores).toBeUndefined()
    expect(semATorta?.desafioId).toBe('d1')
    // O controle torto no disco volta à alavanca (e some do arquivo).
    expect(lerInterruptores({ ...painel().futuro, controle: 'manivela' })).not.toHaveProperty('controle')
  })
})

describe('o fusível que falta e o começo à mão (29/11, 2ª leva)', () => {
  it('sem o fusível o painel fica sem força e recusa; só o fusível de rosca entra na caixa, e a alavanca volta a virar', () => {
    const puzzle = comFusivelDoPainel(painel({ pecaFora: true }))
    expect(puzzle.encaixes).toEqual([expect.objectContaining({ id: ENCAIXE_DA_PECA_QUE_FALTA, jeito: 'peca', itemId: 'item_fusivel_de_rosca_latao' })])
    const inicio = progressoInicial(puzzle)
    const vista = lerVistaDoPuzzle(JSON.parse(JSON.stringify(vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: inicio, mochila: [] }))))
    expect(vista?.interruptores?.pecaQueFalta).toEqual({ peca: 0, posta: false })
    expect(puxar(puzzle, inicio, 0).efeitos).toEqual([{ tipo: 'recusado', motivo: 'sem_forca' }])

    const CORDA = { id: 'vaga-corda', nome: 'Corda de cânhamo', itemId: 'item_corda' }
    const FUSIVEL = { id: 'vaga-fusivel', nome: 'Fusível de rosca de latão', itemId: 'item_fusivel_de_rosca_latao' }
    const por = (vagaId: string) => agirNoPuzzle(puzzle, inicio, [CORDA, FUSIVEL], { tipo: 'por', encaixeId: ENCAIXE_DA_PECA_QUE_FALTA, vagaId }, contexto())
    expect(por(CORDA.id).efeitos).toEqual([{ tipo: 'recusado', motivo: 'nao_encaixa' }])
    const posto = por(FUSIVEL.id)
    expect(posto.mochila).toEqual([CORDA])
    expect(vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: posto.progresso, mochila: [] }).interruptores?.pecaQueFalta).toEqual({ peca: 0, posta: true })
    const antes = luzesVistas(puzzle, posto.progresso)
    expect(luzesVistas(puzzle, puxar(puzzle, posto.progresso, 0).progresso)).not.toEqual(antes)
    // O painel salvo antes relê igual, sem o campo.
    expect(lerInterruptores(JSON.parse(JSON.stringify(interruptoresPadrao(777))))).not.toHaveProperty('pecaFora')
  })

  it('o começo montado à mão vale quando tem volta; o já resolvido e o sem volta caem no sorteado', () => {
    const base = interruptoresPadrao(777)
    const comeco = puxarAsLuzes(alvoDosInterruptores(base), 0, base)
    const comMao = painel({ comeco })
    expect(luzesVistas(comMao, progressoInicial(comMao))).toEqual(comeco)
    expect(problemaDoComecoAMao({ ...base, comeco: alvoDosInterruptores(base) })).toBe('resolvido')
    // A alavanca 0 e a 1 viram os mesmos dois lampiões: só o lampião 0 trocado não tem volta.
    const torta = { ...base, quantos: 3, ligacao: 'propria' as const, ligados: [[1], [0], []], objetivo: 'todas' as const, desenho: [false, false, false], comeco: [false, true, true] }
    expect(problemaDoComecoAMao(torta)).toBe('sem_volta')
    const semVolta = painel(torta)
    expect(luzesVistas(semVolta, progressoInicial(semVolta))).not.toEqual([false, true, true])
  })
})
