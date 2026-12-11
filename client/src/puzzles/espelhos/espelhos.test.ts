import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { lerAcaoNoPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import { TABULEIROS_DE_FABRICA } from '../tipos'
import type { ContextoDoMotor, EspelhosDoPuzzle, PecaDeLuz, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { buscarSolucao, comecoDosEspelhos, espelhosCertos, espelhosPadrao, refletir, tabuleiroDosEspelhos, todosAcesos, tracarFeixe } from './espelhos'

/**
 * ESPELHOS E FEIXE DE LUZ (28/11): o feixe reflete, divide e tinge como a regra
 * diz; acender todos os olhos destrava (e o começo nunca vem resolvido); e o fio
 * leva o tabuleiro sem a semente nem a casa certa, e lê o pedido de girar.
 */

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }

function contexto(quem: QuemMexe = LARA): ContextoDoMotor {
  let n = 0
  return { quem, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `novo-${++n}` }
}

function peca(tipo: PecaDeLuz['tipo'], x: number, y: number, mudar: Partial<PecaDeLuz> = {}): PecaDeLuz {
  return { tipo, casa: y * 5 + x, giro: 0, fixa: tipo !== 'espelho' && tipo !== 'prisma', cor: 'branca', divide: tipo === 'prisma', ...mudar }
}

function tabuleiro(mudar: Partial<EspelhosDoPuzzle> = {}): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: { ...espelhosPadrao(4242), ...mudar }, desfecho: { ...base.desfecho, abrePorta: true } }
}

function mexer(puzzle: Puzzle, progresso: ProgressoDoPuzzle, peca: number, giro?: number, casa?: number) {
  return agirNoPuzzle(puzzle, progresso, [], { tipo: 'mexerEspelho', peca, ...(giro !== undefined ? { giro } : {}), ...(casa !== undefined ? { casa } : {}) }, contexto())
}

describe('espelhos e feixe de luz', () => {
  it('reflete pelo giro, divide no prisma e tinge com a cor dele; os de fábrica têm solução e não começam resolvidos', () => {
    // Indo para a direita (1): o "\" desce, o "/" sobe, o "|" devolve e o "—" deixa passar rente.
    expect([refletir(1, 1), refletir(1, 3), refletir(1, 2), refletir(1, 0)]).toEqual([2, 0, 3, null])
    // Subindo (0): o "\" vai para a esquerda, o "/" para a direita, o "—" devolve.
    expect([refletir(0, 1), refletir(0, 3), refletir(0, 0), refletir(0, 2)]).toEqual([3, 1, 2, null])

    // O lampião em (0,2) lança para a direita; o espelho em (2,2) leva o feixe ao olho de cima ou ao de baixo.
    const olhos = [peca('olho', 2, 0), peca('olho', 2, 4)]
    const com = (giro: number) => [peca('lampiao', 0, 2, { giro: 1 }), peca('espelho', 2, 2, { giro }), ...olhos]
    expect(tracarFeixe(5, com(3), false).acesos).toEqual([2])
    expect(tracarFeixe(5, com(1), false).acesos).toEqual([3])
    // Rente ao espelho, o feixe passa e bate na borda: nenhum olho.
    const rente = tracarFeixe(5, com(0), false)
    expect(rente.acesos).toEqual([])
    expect(rente.trechos.at(-1)).toMatchObject({ x2: 5, y2: 2.5 })

    // O prisma vermelho em (2,2) divide: um feixe segue reto até (4,2), outro desce até (2,4); os dois saem vermelhos.
    const prisma = [peca('lampiao', 0, 2, { giro: 1 }), peca('prisma', 2, 2, { giro: 1, cor: 'vermelha' }), peca('olho', 4, 2, { cor: 'vermelha' }), peca('olho', 2, 4, { cor: 'azul' })]
    const comCores = tracarFeixe(5, prisma, true)
    expect(comCores.acesos).toEqual([2])
    expect([...(comCores.chegou.get(3) ?? [])]).toEqual(['vermelha'])
    expect(todosAcesos(prisma, comCores)).toBe(false)
    // Sem as cores, qualquer luz acende qualquer olho.
    expect(todosAcesos(prisma, tracarFeixe(5, prisma, false))).toBe(true)
    // Uma pedra no caminho barra o feixe na face dela.
    const barrado = tracarFeixe(5, [peca('lampiao', 0, 2, { giro: 1 }), peca('pedra', 3, 2), peca('olho', 4, 2)], false)
    expect(barrado.acesos).toEqual([])
    expect(barrado.trechos).toEqual([{ x1: 0.5, y1: 2.5, x2: 3, y2: 2.5, cor: 'branca' }])

    for (const fabrica of TABULEIROS_DE_FABRICA) {
      for (const mover of [false, true]) {
        const espelhos: EspelhosDoPuzzle = { ...espelhosPadrao(777), fabrica, mover }
        const tab = tabuleiroDosEspelhos(espelhos)
        expect(todosAcesos(tab.pecas, tracarFeixe(tab.lado, tab.pecas, true)), `${fabrica}: o resolvido acende tudo`).toBe(true)
        expect(buscarSolucao(tab, true).tipo, `${fabrica}: a busca acha`).toBe('achou')
        expect(espelhosCertos(comecoDosEspelhos(espelhos), espelhos), `${fabrica}: o começo não vem resolvido`).toBe(false)
      }
    }
  })

  it('acender todos os olhos destrava; girar não castiga e casa ocupada é recusada', () => {
    const puzzle = tabuleiro({ fabrica: 'dois' })
    const espelhos = puzzle.futuro as EspelhosDoPuzzle
    let progresso = progressoInicial(puzzle)
    const comeco = comecoDosEspelhos(espelhos)
    const busca = buscarSolucao(tabuleiroDosEspelhos(espelhos), espelhos.cores, comeco.giros)
    if (busca.tipo !== 'achou') throw new Error('o tabuleiro de fábrica não tem solução')
    const lances = busca.solucao.giros.flatMap((giro, peca) => (giro === comeco.giros[peca] ? [] : [{ peca, giro }]))
    expect(lances.length).toBeGreaterThan(0)
    for (const [i, lance] of lances.entries()) {
      expect(progresso.resolvido).toBeNull()
      const feito = mexer(puzzle, progresso, lance.peca, lance.giro)
      expect(feito.efeitos.some((efeito) => efeito.tipo === 'recusado')).toBe(false)
      progresso = feito.progresso
      expect(progresso.espelhos?.movimentos).toBe(i + 1)
    }
    expect(progresso.resolvido?.por).toBe('Lara')
    expect(progresso.erros).toBe(0)
    expect(mexer(puzzle, progresso, 0, 1).efeitos).toContainEqual({ tipo: 'recusado', motivo: 'resolvido' })

    // Com mover ligado, uma peça não entra na casa de outra (nem na do lampião).
    const movel = tabuleiro({ fabrica: 'primeiro', mover: true })
    const inicio = progressoInicial(movel)
    const lampiao = tabuleiroDosEspelhos(movel.futuro as EspelhosDoPuzzle).pecas.find((p) => p.tipo === 'lampiao')
    expect(mexer(movel, inicio, 0, undefined, lampiao?.casa).efeitos).toContainEqual({ tipo: 'recusado', motivo: 'ocupado' })
    // Sem mover, mudar de casa é pedido torto.
    expect(mexer(puzzle, progressoInicial(puzzle), 0, undefined, 0).efeitos).toContainEqual({ tipo: 'recusado', motivo: 'mudou' })
  })

  it('sincroniza: o tabuleiro vai ao fio sem a semente nem a casa certa, e o pedido de girar é lido', () => {
    const puzzle = tabuleiro({ fabrica: 'cripta', mover: true, cores: true })
    const giro = ((comecoDosEspelhos(puzzle.futuro as EspelhosDoPuzzle).giros[2] ?? 0) + 1) % 4
    const progresso = mexer(puzzle, progressoInicial(puzzle), 2, giro).progresso
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [] })
    const fio = JSON.parse(JSON.stringify(vista)) as unknown
    const lida = lerVistaDoPuzzle(fio)
    expect(lida?.espelhos).toEqual(vista.espelhos)
    expect(lida?.espelhos?.ultimas).toEqual([{ peca: 2, por: 'Lara' }])
    expect(JSON.stringify(vista)).not.toMatch(/embaralho|fixa/)
    // As peças que mudam de casa estão onde o começo as pôs, não na casa certa.
    const certas = tabuleiroDosEspelhos(puzzle.futuro as EspelhosDoPuzzle).pecas.filter((p) => !p.fixa).map((p) => p.casa)
    const agora = (vista.espelhos?.pecas ?? []).filter((p) => p.movel !== null).map((p) => p.casa)
    expect(agora).not.toEqual(certas)
    // Uma peça fora da grade.
    const torta = JSON.parse(JSON.stringify(vista)) as { espelhos: { pecas: { casa: number }[] } }
    const primeira = torta.espelhos.pecas[0]
    if (primeira !== undefined) primeira.casa = 81
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle(torta)
    expect(semATorta?.espelhos).toBeUndefined()
    expect(semATorta?.rev).toBe(vista.rev)

    expect(lerAcaoNoPuzzle({ tipo: 'mexerEspelho', peca: 3, giro: 2 })).toEqual({ tipo: 'mexerEspelho', peca: 3, giro: 2 })
    expect(lerAcaoNoPuzzle({ tipo: 'mexerEspelho', peca: 1, casa: 40 })).toEqual({ tipo: 'mexerEspelho', peca: 1, casa: 40 })
    expect(lerAcaoNoPuzzle({ tipo: 'mexerEspelho', peca: 1 })).toBeNull()
    expect(lerAcaoNoPuzzle({ tipo: 'mexerEspelho', peca: -1, giro: 0 })).toBeNull()
  })
})
