import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { combinacaoPadrao, lerCombinacao } from '../combinacao'
import { lerProgressoDoPuzzle, lerPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { ContextoDoMotor, Puzzle } from '../tipos'
import { certosDepoisDaNota, MELODIA_PADRAO_DO_PIANO } from './piano'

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
    expect(lerVistaDoPuzzle(torta)).toBeNull()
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
