import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { combinacaoPadrao, lerCombinacao } from '../combinacao'
import { lerProgressoDoPuzzle, lerPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { ContextoDoMotor, Puzzle } from '../tipos'
import { certosDepoisDaNota, MELODIA_PADRAO_DO_PIANO, melodiaDoPianoEmNotas } from './piano'

/**
 * O PIANO (29/11): cede quando as últimas notas tocadas são a melodia, não
 * castiga a nota "errada", não conta nada ao jogador e lê igual depois de
 * salvo; a sequência de botões salva antes continua a mesma.
 */
const LARA: ContextoDoMotor = { quem: { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => 'novo' }

function pianoCom(melodia: number[]): Puzzle {
  const base = puzzleDoModelo('fonte')
  // Mesmo com castigo escolhido, o piano não castiga.
  return { ...base, encaixes: [], futuro: { tipo: 'combinacao', forma: 'piano', resposta: melodia, nomesDasNotas: true }, castigo: { tipo: 'dano', pv: 2, texto: '' } }
}

function tocarTudo(puzzle: Puzzle, teclas: readonly number[]) {
  let progresso = progressoInicial(puzzle)
  const efeitos: string[] = []
  const resolvidoEm: number[] = []
  teclas.forEach((tecla, i) => {
    const feito = agirNoPuzzle(puzzle, progresso, [], { tipo: 'apertar', botao: tecla }, LARA)
    efeitos.push(...feito.efeitos.map((efeito) => efeito.tipo))
    progresso = feito.progresso
    if (progresso.resolvido !== null && resolvidoEm.length === 0) resolvidoEm.push(i)
  })
  return { progresso, efeitos, resolvidoEm: resolvidoEm[0] ?? -1 }
}

describe('o piano', () => {
  it('cede só quando as últimas notas são a melodia, sem castigar a nota errada, e a melodia que se repete não se perde', () => {
    // A Canção de ninar (Lá Mi Sol Ré Mi Dó Ré) depois de notas soltas e de um começo interrompido.
    const ninar = pianoCom([...MELODIA_PADRAO_DO_PIANO])
    const tocadas = [0, 12, 9, 4, 7, 5, ...MELODIA_PADRAO_DO_PIANO]
    const feito = tocarTudo(ninar, tocadas)
    expect(feito.resolvidoEm).toBe(tocadas.length - 1)
    expect(feito.efeitos).not.toContain('castigar')
    expect(feito.efeitos).not.toContain('recusado')
    expect(feito.progresso.erros).toBe(0)
    // Faltando a última nota, não cede; a melodia trocada de ordem também não.
    expect(tocarTudo(ninar, MELODIA_PADRAO_DO_PIANO.slice(0, -1)).resolvidoEm).toBe(-1)
    expect(tocarTudo(ninar, [4, 9, 7, 2, 4, 0, 2]).resolvidoEm).toBe(-1)
    // "Dó Dó Ré": quem toca "Dó Dó Dó Ré" acerta (os dois últimos Dó ainda valem); "Dó Ré Dó Ré Mi" acha "Dó Ré Mi".
    expect(tocarTudo(pianoCom([0, 0, 2]), [0, 0, 0, 2]).resolvidoEm).toBe(3)
    expect(tocarTudo(pianoCom([0, 2, 4]), [0, 2, 0, 2, 4]).resolvidoEm).toBe(4)
    expect(certosDepoisDaNota([0, 2, 0, 5], 3, 2)).toBe(2)
    // Tecla fora do teclado, e a melodia vazia (ninguém resolve), são recusadas.
    expect(agirNoPuzzle(ninar, progressoInicial(ninar), [], { tipo: 'apertar', botao: 13 }, LARA).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])
    expect(agirNoPuzzle(pianoCom([]), progressoInicial(ninar), [], { tipo: 'apertar', botao: 0 }, LARA).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])
  })

  it('o jogador nunca recebe a melodia nem a conta; o fio e o disco leem igual; os botões salvos antes seguem iguais', () => {
    const piano = pianoCom([...MELODIA_PADRAO_DO_PIANO])
    const { progresso } = tocarTudo(piano, [9, 4, 7])
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle: piano, progresso, mochila: [] })
    expect(vista.combinacao).toMatchObject({ forma: 'piano', nomesDasNotas: true, tocadas: 3, ultima: 7 })
    const noFio = JSON.stringify(vista)
    expect(noFio).not.toContain('resposta')
    expect(noFio).not.toContain('"certos"')
    expect(lerVistaDoPuzzle(JSON.parse(noFio) as unknown)?.combinacao).toEqual(vista.combinacao)
    const torta = JSON.parse(noFio) as { combinacao: Record<string, unknown> }
    torta.combinacao.ultima = 13
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle(torta)
    expect(semATorta?.combinacao).toBeUndefined()
    expect(semATorta?.rev).toBe(JSON.parse(noFio).rev)
    // O disco: o puzzle e o progresso salvos leem igual; a melodia torta perde só as notas tortas.
    expect(lerPuzzle(JSON.parse(JSON.stringify(piano))).futuro).toEqual(piano.futuro)
    expect(lerProgressoDoPuzzle(JSON.parse(JSON.stringify(progresso)))?.controles).toEqual(progresso.controles)
    expect(lerCombinacao({ tipo: 'combinacao', forma: 'piano', resposta: [0, 'x', 40, 12], nomesDasNotas: 'sim' })).toEqual({ tipo: 'combinacao', forma: 'piano', resposta: [0, 12], nomesDasNotas: true })
    // A sequência de botões salva antes do piano: lê igual e segue castigando o botão fora da ordem.
    const botoes = { ...pianoCom([]), futuro: combinacaoPadrao('botoes') }
    expect(lerPuzzle(JSON.parse(JSON.stringify(botoes))).futuro).toEqual(combinacaoPadrao('botoes'))
    expect(agirNoPuzzle(botoes, progressoInicial(botoes), [], { tipo: 'apertar', botao: 0 }, LARA).efeitos.map((efeito) => efeito.tipo)).toContain('castigar')
  })
})

describe('as sobras do piano (29/11): duas oitavas, bemóis e o nome de quem tocou', () => {
  it('a oitava de cima só vale com duas oitavas, os bemóis mudam só o nome, e quem tocou vai à vista, ao fio e ao disco', () => {
    // A melodia com o Dó mais agudo (24) e o Si bemol agudo (22).
    const duas: Puzzle = { ...pianoCom([]), futuro: { tipo: 'combinacao', forma: 'piano', resposta: [24, 22, 0], nomesDasNotas: true, oitavas: 2, bemois: true } }
    expect(lerPuzzle(JSON.parse(JSON.stringify(duas))).futuro).toEqual(duas.futuro)
    // Numa oitava, a nota de cima cai na leitura e a tecla 13 é recusada; em duas, a melodia resolve.
    expect(lerCombinacao({ tipo: 'combinacao', forma: 'piano', resposta: [24, 22, 0], nomesDasNotas: true })).toEqual({ tipo: 'combinacao', forma: 'piano', resposta: [0], nomesDasNotas: true })
    expect(tocarTudo(duas, [3, 24, 22, 0]).resolvidoEm).toBe(3)
    expect(agirNoPuzzle(duas, progressoInicial(duas), [], { tipo: 'apertar', botao: 25 }, LARA).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])
    expect(melodiaDoPianoEmNotas([24, 22, 1], true)).toBe('Dó mais agudo, Si bemol agudo, Ré bemol')
    expect(melodiaDoPianoEmNotas([1, 12])).toBe('Dó sustenido, Dó agudo')
    // Quem tocou: o nome (nunca o id) vai na vista, passa pelo fio e volta do disco; a vista antiga lê como ninguém.
    const { progresso } = tocarTudo(duas, [22])
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle: duas, progresso, mochila: [] })
    expect(vista.combinacao).toMatchObject({ forma: 'piano', ultima: 22, oitavas: 2, bemois: true, por: 'Lara' })
    const noFio = JSON.stringify(vista)
    expect(noFio).not.toContain('p-lara')
    expect(lerVistaDoPuzzle(JSON.parse(noFio) as unknown)?.combinacao).toEqual(vista.combinacao)
    const antiga = JSON.parse(noFio) as { combinacao: Record<string, unknown> }
    delete antiga.combinacao.por
    delete antiga.combinacao.oitavas
    delete antiga.combinacao.bemois
    antiga.combinacao.ultima = 7
    expect(lerVistaDoPuzzle(antiga)?.combinacao).toMatchObject({ forma: 'piano', ultima: 7, oitavas: 1, bemois: false, por: null })
    expect(lerProgressoDoPuzzle(JSON.parse(JSON.stringify(progresso)))?.notaPor).toEqual(LARA.quem)
  })
})
