import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { lerAcaoNoPuzzle, lerProgressoDoPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import { ALVO_DA_LUZ, CASAS_DA_LUZ, CASAS_DO_TRILHO } from '../tipos'
import type { ContextoDoMotor, ProgressoDoPuzzle, Puzzle, QuemMexe, SombraDoPuzzle } from '../tipos'
import { aumentoDaFileira, bancadaResolvida, PASSO_DA_LUZ, PASSO_DA_SOMBRA, preverNaVista, sombraCerta, sombraPadrao } from './sombra'

/**
 * A SOMBRA PROJETADA (28/11): a figura fecha só com todo recorte em pé, na casa
 * certa, e o lampião no lugar; correr o lampião anda a sombra de cada fileira
 * de um tanto diferente; o fio leva o desvio de cada sombra, nunca o segredo.
 */

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }
const BENTO: QuemMexe = { personagemId: 'p-bento', tokenId: 't-bento', nome: 'Bento' }

function contexto(quem: QuemMexe = LARA): ContextoDoMotor {
  let n = 0
  return { quem, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `novo-${++n}` }
}

function bancada(mudar: Partial<SombraDoPuzzle> = {}): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: { ...sombraPadrao(424242), ...mudar }, desfecho: { ...base.desfecho, abrePorta: true } }
}

function mexer(puzzle: Puzzle, progresso: ProgressoDoPuzzle, alvo: number, casa?: number, giro?: number, quem: QuemMexe = LARA) {
  return agirNoPuzzle(puzzle, progresso, [], { tipo: 'mexerSombra', alvo, ...(casa !== undefined ? { casa } : {}), ...(giro !== undefined ? { giro } : {}) }, contexto(quem))
}

function vista(puzzle: Puzzle, progresso: ProgressoDoPuzzle) {
  const sombra = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [] }).sombra
  if (sombra === undefined) throw new Error('a vista saiu sem a bancada')
  return sombra
}

describe('sombra projetada', () => {
  it('a sombra certa destrava e a errada não (nem com o lampião uma casa fora)', () => {
    const puzzle = bancada({ pecas: 2, luzMove: true })
    const sombra = puzzle.futuro as SombraDoPuzzle
    const certa = bancadaResolvida(sombra)
    let progresso = progressoInicial(puzzle)
    // O começo nunca vem pronto: todo recorte tombado.
    expect(vista(puzzle, progresso).pecas.every((peca) => peca.giro !== 0)).toBe(true)

    // Só uma combinação de casas e lampião fecha as duas sombras: com o lampião fora, nenhuma.
    let fecham = 0
    for (let luz = 0; luz < CASAS_DA_LUZ; luz++)
      for (let a = 0; a < CASAS_DO_TRILHO; a++)
        for (let b = 0; b < CASAS_DO_TRILHO; b++) if (sombraCerta({ giros: [0, 0], casas: [a, b], luz }, sombra)) fecham++
    expect(fecham).toBe(1)

    // Tudo no lugar menos o lampião: não destrava; e um recorte girado 45 graus também não.
    for (const [i, casa] of certa.casas.entries()) progresso = mexer(puzzle, progresso, i, casa, 0).progresso
    expect(progresso.resolvido).toBeNull()
    const tombado = mexer(puzzle, mexer(puzzle, progresso, 0, undefined, 1).progresso, ALVO_DA_LUZ, certa.luz)
    expect(tombado.progresso.resolvido).toBeNull()
    const saiu = mexer(puzzle, progresso, ALVO_DA_LUZ, certa.luz)
    expect(saiu.progresso.resolvido).not.toBeNull()
    expect(saiu.efeitos.some((efeito) => efeito.tipo === 'resolveu')).toBe(true)
  })

  it('girar e correr: o trilho tem ponta, o lampião anda cada fileira do seu tanto e a tela prevê igual ao host', () => {
    const puzzle = bancada({ pecas: 3, luzMove: true })
    const progresso = progressoInicial(puzzle)
    const antes = vista(puzzle, progresso)

    // Fora do trilho, giro torto e lampião que gira: recusados, sem mexer em nada.
    expect(mexer(puzzle, progresso, 0, CASAS_DO_TRILHO).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])
    expect(mexer(puzzle, progresso, 0, undefined, 8).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])
    expect(mexer(puzzle, progresso, ALVO_DA_LUZ, 1, 2).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])
    expect(mexer(bancada({ pecas: 3 }), progressoInicial(bancada({ pecas: 3 })), ALVO_DA_LUZ, 0).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])

    // Uma casa a mais anda a sombra um passo; o giro vai como veio.
    const casa = antes.pecas[0]!.casa === CASAS_DO_TRILHO - 1 ? antes.pecas[0]!.casa - 1 : antes.pecas[0]!.casa + 1
    const correu = mexer(puzzle, progresso, 0, casa, 7)
    const depois = vista(puzzle, correu.progresso)
    expect(depois.pecas[0]!.desvio - antes.pecas[0]!.desvio).toBeCloseTo((casa - antes.pecas[0]!.casa) * PASSO_DA_SOMBRA, 5)
    expect(depois.pecas[0]!.giro).toBe(7)
    expect(depois.movimentos).toBe(1)
    // A tela prevê tudo o que a parede mostra (quem mexeu por último vem do host).
    expect({ ...preverNaVista(antes, 0, casa, 7), ultimas: depois.ultimas }).toEqual(depois)

    // O lampião uma casa: cada sombra anda (1 - aumento) passos, a da frente mais que a do fundo.
    const luz = depois.luz === 0 ? 1 : depois.luz - 1
    const comLuz = vista(puzzle, mexer(puzzle, correu.progresso, ALVO_DA_LUZ, luz).progresso)
    for (const [i, peca] of comLuz.pecas.entries()) expect(peca.desvio - depois.pecas[i]!.desvio).toBeCloseTo((1 - aumentoDaFileira(peca.fileira)) * (luz - depois.luz) * PASSO_DA_LUZ, 0)
    expect(new Set(comLuz.pecas.map((peca, i) => Math.round(peca.desvio - depois.pecas[i]!.desvio))).size).toBe(3)
    expect(preverNaVista(depois, ALVO_DA_LUZ, luz, undefined).pecas.map((peca) => Math.round(peca.desvio))).toEqual(comLuz.pecas.map((peca) => Math.round(peca.desvio)))
  })

  it('sincroniza: a bancada vai pelo fio sem o segredo, o progresso se lê de volta e o outro vê quem mexeu', () => {
    const puzzle = bancada({ pecas: 4, luzMove: true, figura: 'lobo', material: 'ferro' })
    const doBento = mexer(puzzle, progressoInicial(puzzle), 2, undefined, 0, BENTO)
    const fio = JSON.parse(JSON.stringify(vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: doBento.progresso, mochila: [] }))) as Record<string, unknown>
    const lida = lerVistaDoPuzzle(fio)
    expect(lida?.encaixes).toEqual([])
    expect(lida?.sombra).toEqual(vista(puzzle, doBento.progresso))
    expect(lida?.sombra?.ultimas).toEqual([{ peca: 2, por: 'Bento' }])
    expect(Object.keys(fio.sombra as object).sort()).toEqual(['figura', 'imagem', 'luz', 'luzMove', 'material', 'movimentos', 'pecas', 'ultimas'])
    expect(JSON.stringify(fio)).not.toMatch(/embaralho|casasCertas|luzCerta/)

    // Uma bancada torta (recorte com giro 9).
    const torta = { ...(fio.sombra as Record<string, unknown>), pecas: [{ fileira: 0, casa: 1, giro: 9, desvio: 0 }] }
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle({ ...fio, sombra: torta })
    expect(semATorta?.sombra).toBeUndefined()
    expect(semATorta?.rev).toBe(fio.rev)

    // O progresso guardado no mapa volta igual, e a Lara continua de onde o Bento parou.
    const relido = lerProgressoDoPuzzle(JSON.parse(JSON.stringify(doBento.progresso)))
    expect(relido?.sombra).toEqual(doBento.progresso.sombra)
    expect(lerAcaoNoPuzzle({ tipo: 'mexerSombra', alvo: -1, casa: 3 })).toEqual({ tipo: 'mexerSombra', alvo: -1, casa: 3 })
    expect(lerAcaoNoPuzzle({ tipo: 'mexerSombra', alvo: 1, giro: 2 })).toEqual({ tipo: 'mexerSombra', alvo: 1, giro: 2 })
    expect(lerAcaoNoPuzzle({ tipo: 'mexerSombra', alvo: 'x' })).toBeNull()
  })
})
