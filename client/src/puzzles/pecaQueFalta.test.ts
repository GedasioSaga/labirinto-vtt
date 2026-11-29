import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../net/protocoloDoPuzzle'
import type { CarriedItem } from '../types/map'
import { ENCAIXE_DA_PECA_QUE_FALTA } from './deslizantes/deslizantes'
import { comEspelhoQueFalta, espelhoQueFalta, espelhosCertos, espelhosDoPuzzle, espelhosPadrao, espelhosResolvidos, feixeDaVista, indicesMoveis, lerEspelhos, tabuleiroDosEspelhos, todosAcesos } from './espelhos/espelhos'
import { comFusivelQueFalta, energiaDaVista, fiosDoPuzzle, fiosPadrao, fiosResolvidos, fusivelQueFalta, indicesQueGiram, lerFios, placaDosFios, todasAcesas } from './fios/fios'
import { lerPuzzle } from './leitor'
import { agirNoPuzzle, progressoInicial } from './motor'
import { puzzleDoModelo } from './padroes'
import { vistaDoPuzzle } from './recorte'
import type { AcaoNoPuzzle, ContextoDoMotor, ProgressoDoPuzzle, Puzzle, QuemMexe } from './tipos'

/**
 * A PEÇA QUE FALTA NOS ESPELHOS E NOS FIOS (29/11, pedido do dono: "e se tiver
 * outro que seja legal faça também"). Com a opção ligada, o primeiro espelho que
 * o feixe toca (ou o primeiro cano reto que a corrente atravessa, que vira um
 * fusível) sai da grade e vira um item. Sem ele nada fecha, nem com o resto
 * certo; o item certo entra na casa tracejada e conta como peça da grade. O
 * puzzle salvo antes continua igual.
 */

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }
const CORDA: CarriedItem = { id: 'vaga-corda', nome: 'Corda de cânhamo', itemId: 'item_corda' }

function contexto(): ContextoDoMotor {
  let n = 0
  return { quem: LARA, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `novo-${++n}` }
}

function agir(puzzle: Puzzle, progresso: ProgressoDoPuzzle, mochila: readonly CarriedItem[], acao: AcaoNoPuzzle) {
  return agirNoPuzzle(puzzle, progresso, mochila, acao, contexto())
}

const por = (vaga: CarriedItem): AcaoNoPuzzle => ({ tipo: 'por', encaixeId: ENCAIXE_DA_PECA_QUE_FALTA, vagaId: vaga.id })

describe('a peça que falta fora da grade', () => {
  it('espelhos: sem o espelho nada fecha; só o item dele entra na casa tracejada, e depois ele gira até resolver', () => {
    // O puzzle salvo antes de 29/11 lê igual, sem o campo.
    const antigo = espelhosPadrao(5150)
    const relido = lerEspelhos(JSON.parse(JSON.stringify(antigo)))
    expect(relido).toEqual(antigo)
    expect(relido !== null && 'pecaFora' in relido).toBe(false)

    const puzzle = comEspelhoQueFalta({ ...puzzleDoModelo('fonte'), encaixes: [], futuro: { ...antigo, pecaFora: true } })
    expect(puzzle.encaixes).toEqual([expect.objectContaining({ id: ENCAIXE_DA_PECA_QUE_FALTA, jeito: 'peca', itemId: 'item_espelho_bronze' })])
    const salvo = lerPuzzle(JSON.parse(JSON.stringify(puzzle)))
    expect(salvo.futuro).toEqual(puzzle.futuro)
    expect(salvo.encaixes).toEqual(puzzle.encaixes)

    const espelhos = espelhosDoPuzzle(salvo)
    if (espelhos === null) throw new Error('sem espelhos')
    const falta = espelhoQueFalta(espelhos)
    const resolvido = espelhosResolvidos(espelhos)
    if (falta === null || resolvido === null) throw new Error('sem o espelho que falta')
    const moveis = indicesMoveis(tabuleiroDosEspelhos(espelhos).pecas)
    const m = moveis.indexOf(falta)
    const certo = resolvido.giros[m] ?? 0
    // Tudo no giro da solução, menos o espelho que falta, num giro que não fecha (um giro vizinho às vezes também acende tudo).
    const torto = [1, 2, 3].map((passo) => ({ ...resolvido, giros: resolvido.giros.map((giro, i) => (i === m ? (giro + passo) % 4 : giro)) })).find((estado) => !espelhosCertos(estado, espelhos))
    if (torto === undefined) throw new Error('todo giro do espelho que falta fecha a grade')
    const quase: ProgressoDoPuzzle = { ...progressoInicial(salvo), espelhos: torto }

    // A vista: a casa dele é o encaixe; o feixe passa reto e não acende todos os olhos; o fio leva igual.
    const vista = lerVistaDoPuzzle(JSON.parse(JSON.stringify(vistaDoPuzzle({ desafioId: 'd1', puzzle: salvo, progresso: quase, mochila: [] }))))
    expect(vista?.espelhos?.pecaQueFalta).toEqual({ peca: falta, posta: false })
    expect(vista?.encaixes).toEqual([expect.objectContaining({ id: ENCAIXE_DA_PECA_QUE_FALTA, posta: null })])
    if (vista?.espelhos === undefined) throw new Error('sem a grade na vista')
    expect(todosAcesos(vista.espelhos.pecas, feixeDaVista(vista.espelhos))).toBe(false)

    // Fora da grade ele não gira, e mexer nas outras (já certas) não fecha.
    expect(agir(salvo, quase, [], { tipo: 'mexerEspelho', peca: m, giro: certo }).efeitos).toEqual([{ tipo: 'recusado', motivo: 'peca_que_falta' }])
    const outra = moveis.findIndex((indice) => indice !== falta)
    if (outra >= 0) expect(agir(salvo, quase, [], { tipo: 'mexerEspelho', peca: outra, giro: resolvido.giros[outra] ?? 0 }).progresso.resolvido).toBeNull()

    // Só o item dele entra; posto, ele conta e, girado para o certo, resolve.
    const ESPELHO: CarriedItem = { id: 'vaga-espelho', nome: 'Espelho de bronze', itemId: 'item_espelho_bronze' }
    expect(agir(salvo, quase, [CORDA], por(CORDA)).efeitos).toEqual([{ tipo: 'recusado', motivo: 'nao_encaixa' }])
    const posto = agir(salvo, quase, [ESPELHO, CORDA], por(ESPELHO))
    expect(posto.mochila).toEqual([CORDA])
    expect(posto.progresso.resolvido).toBeNull()
    expect(vistaDoPuzzle({ desafioId: 'd1', puzzle: salvo, progresso: posto.progresso, mochila: [] }).espelhos?.pecaQueFalta).toEqual({ peca: falta, posta: true })
    expect(agir(salvo, posto.progresso, [], { tipo: 'mexerEspelho', peca: m, giro: certo }).progresso.resolvido).not.toBeNull()
  })

  it('fios: o fusível fica cravado no giro certo; sem ele a corrente para e nada fecha; o item dele assenta e resolve', () => {
    const antigo = fiosPadrao(6120)
    const relido = lerFios(JSON.parse(JSON.stringify(antigo)))
    expect(relido).toEqual(antigo)
    expect(placaDosFios(antigo).fusivel).toBeUndefined()

    const puzzle = comFusivelQueFalta({ ...puzzleDoModelo('fonte'), encaixes: [], futuro: { ...antigo, pecaFora: true } })
    expect(puzzle.encaixes).toEqual([expect.objectContaining({ id: ENCAIXE_DA_PECA_QUE_FALTA, jeito: 'peca', itemId: 'item_fusivel_latao' })])
    // No modo pares não há fusível: o encaixe sai.
    expect(comFusivelQueFalta({ ...puzzle, futuro: { ...antigo, modo: 'pares', desenho: 'gerado', pecaFora: true } }).encaixes).toEqual([])
    const salvo = lerPuzzle(JSON.parse(JSON.stringify(puzzle)))
    expect(salvo.futuro).toEqual(puzzle.futuro)

    const fios = fiosDoPuzzle(salvo)
    if (fios === null) throw new Error('sem fios')
    const fusivel = fusivelQueFalta(fios)
    const resolvido = fiosResolvidos(fios)
    if (fusivel === null || resolvido === null) throw new Error('sem o fusível')
    const placa = placaDosFios(fios)
    // O fusível é um cano reto, cravado (o jogador não o gira).
    expect(placa.pecas[fusivel]).toEqual(expect.objectContaining({ forma: 'reta', fixa: true }))
    expect(indicesQueGiram(placa.pecas)).not.toContain(fusivel)
    const certo: ProgressoDoPuzzle = { ...progressoInicial(salvo), fios: resolvido }

    // Todos os canos certos e o soquete vazio: a corrente para ali, nada acende tudo, nada fecha.
    const vista = lerVistaDoPuzzle(JSON.parse(JSON.stringify(vistaDoPuzzle({ desafioId: 'd1', puzzle: salvo, progresso: certo, mochila: [] }))))
    expect(vista?.fios?.pecaQueFalta).toEqual({ peca: fusivel, posta: false })
    if (vista?.fios === undefined) throw new Error('sem o painel na vista')
    expect(todasAcesas(energiaDaVista(vista.fios))).toBe(false)
    expect(agir(salvo, certo, [], { tipo: 'girarFio', peca: 0, giro: resolvido.giros[0] ?? 0 }).progresso.resolvido).toBeNull()

    // Só o item dele entra; posto com o resto certo, resolve na hora.
    const FUSIVEL: CarriedItem = { id: 'vaga-fusivel', nome: 'Fusível de latão', itemId: 'item_fusivel_latao' }
    expect(agir(salvo, certo, [CORDA], por(CORDA)).efeitos).toEqual([{ tipo: 'recusado', motivo: 'nao_encaixa' }])
    const posto = agir(salvo, certo, [FUSIVEL], por(FUSIVEL))
    expect(posto.mochila).toEqual([])
    expect(posto.progresso.resolvido).not.toBeNull()
  })
})
