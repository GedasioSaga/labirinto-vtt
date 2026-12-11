import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { acaoDeControle } from '../combinacao'
import { lerAcaoNoPuzzle, lerProgressoDoPuzzle, lerPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { ContextoDoMotor, Puzzle } from '../tipos'
import { aplicarPino, caixaDeMusicaNaVista, caixaDeMusicaPadrao, comecoDaCaixa, gradeDaCaixa, lerCaixaDeMusica, melodiaBate, pinosDaMelodia, pinosNoProgresso } from './caixaDeMusica'
import type { CaixaDeMusicaDoPuzzle, CaixaDeMusicaNoProgresso } from '../tipos'
import { MELODIAS_DE_FABRICA } from './musica'

/**
 * A CAIXA DE MÚSICA (29/11): a tampa só cede com a melodia da partitura (nem
 * um pino a mais, nem um a menos), e a caixa salva lê igual.
 */
describe('a caixa de música', () => {
  it('o último furo de cada pessoa vai na vista com o nome, e a mesma pessoa troca o dela', () => {
    const caixa: CaixaDeMusicaDoPuzzle = caixaDeMusicaPadrao(77)
    const bento = { personagemId: 'p-bento', tokenId: 't-bento', nome: 'Bento' }
    const lara = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }
    const livres = Array.from({ length: 40 }, (_, c) => c).filter((c) => !comecoDaCaixa(caixa).includes(c))
    let progresso = aplicarPino(undefined, caixa, { tipo: 'pino', casa: livres[0] ?? 0, ligado: true }, bento)
    progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa: livres[1] ?? 1, ligado: true }, lara)
    progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa: livres[2] ?? 2, ligado: true }, bento)
    // Repetir um pedido que não muda nada não move o crachá.
    progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa: livres[1] ?? 1, ligado: true }, bento)
    expect(caixaDeMusicaNaVista(caixa, progresso).ultimas).toEqual([
      { peca: livres[1], por: 'Lara' },
      { peca: livres[2], por: 'Bento' },
    ])
    // O progresso salvo lê igual; o fio leva e lê igual; a vista do host de antes (sem `ultimas`) ainda lê, sem ninguém marcado.
    const base = puzzleDoModelo('fonte')
    const puzzle: Puzzle = { ...base, encaixes: [], futuro: caixa }
    const salvo = lerProgressoDoPuzzle(JSON.parse(JSON.stringify({ ...progressoInicial(puzzle), caixaDeMusica: progresso })))
    expect(salvo?.caixaDeMusica?.ultimas).toEqual(progresso.ultimas)
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: { ...progressoInicial(puzzle), caixaDeMusica: progresso }, mochila: [] })
    expect(lerVistaDoPuzzle(JSON.parse(JSON.stringify(vista)) as unknown)?.caixaDeMusica?.ultimas).toEqual([
      { peca: livres[1], por: 'Lara' },
      { peca: livres[2], por: 'Bento' },
    ])
    const antiga = JSON.parse(JSON.stringify(vista)) as { caixaDeMusica: Record<string, unknown> }
    delete antiga.caixaDeMusica.ultimas
    expect(lerVistaDoPuzzle(antiga as unknown)?.caixaDeMusica?.ultimas).toEqual([])
  })

  it('só a melodia certa resolve: o começo nunca bate, falta ou sobra de pino não bate, e pôr os certos bate', () => {
    for (const fabrica of MELODIAS_DE_FABRICA) {
      for (const embaralho of [1, 77, 5150, 90210]) {
        const caixa: CaixaDeMusicaDoPuzzle = { ...caixaDeMusicaPadrao(embaralho), fabrica }
        const grade = gradeDaCaixa(caixa)
        const alvo = pinosDaMelodia(grade)
        expect(alvo.length).toBeGreaterThan(0)
        const comeco = comecoDaCaixa(caixa)
        expect(melodiaBate(comeco, grade), `${fabrica}/${embaralho} começa resolvida`).toBe(false)
        // Tira os errados e põe os certos, um pino por vez, como o jogador.
        let progresso: CaixaDeMusicaNoProgresso | undefined
        for (const casa of comeco.filter((c) => !alvo.includes(c))) progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa, ligado: false })
        const faltam = alvo.filter((c) => !pinosNoProgresso(progresso, caixa).includes(c))
        for (const casa of faltam.slice(0, -1)) progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa, ligado: true })
        if (faltam.length > 0) expect(melodiaBate(pinosNoProgresso(progresso, caixa), grade)).toBe(false)
        const ultimo = faltam[faltam.length - 1]
        if (ultimo !== undefined) progresso = aplicarPino(progresso, caixa, { tipo: 'pino', casa: ultimo, ligado: true })
        expect(melodiaBate(pinosNoProgresso(progresso, caixa), grade)).toBe(true)
        // Um pino a mais, num furo livre, já desafina.
        const livre = Array.from({ length: grade.passos * grade.notas }, (_, c) => c).find((c) => !alvo.includes(c)) ?? 0
        const demais = aplicarPino(progresso, caixa, { tipo: 'pino', casa: livre, ligado: true })
        expect(melodiaBate(demais.pinos, grade)).toBe(false)
        // Repetir o mesmo pedido não conta movimento (o pedido é absoluto).
        expect(aplicarPino(demais, caixa, { tipo: 'pino', casa: livre, ligado: true }).movimentos).toBe(demais.movimentos)
      }
    }
    // A melodia só de pausas nunca fecha (o editor avisa).
    const muda: CaixaDeMusicaDoPuzzle = { ...caixaDeMusicaPadrao(3), desenho: 'montado', passos: 8, escala: 'maior', melodia: Array.from({ length: 8 }, () => -1) }
    expect(melodiaBate([], gradeDaCaixa(muda))).toBe(false)
  })

  it('a caixa salva lê igual, o campo torto vira o padrão, e a vista não leva a semente', () => {
    const montada: CaixaDeMusicaDoPuzzle = { ...caixaDeMusicaPadrao(4242), desenho: 'montado', passos: 12, escala: 'maior', melodia: [0, 2, 4, 7, -1, 5, 3, 1, 0, -1, 2, 0], partituraNaTampa: false, material: 'ebano' }
    expect(lerCaixaDeMusica(JSON.parse(JSON.stringify(montada)))).toEqual(montada)
    expect(lerCaixaDeMusica({ tipo: 'outro' })).toBeNull()
    const torta = lerCaixaDeMusica({ tipo: 'caixaDeMusica', passos: 9, escala: 'cromatica', melodia: [9, 'Dó', 2.5, 1], material: 'ouro', embaralho: -4 })
    expect(torta).toEqual(expect.objectContaining({ passos: 8, escala: 'pentatonica', material: 'nogueira', embaralho: 1, desenho: 'fabrica', nomesDasNotas: true, partituraNaTampa: true }))
    expect(torta?.melodia).toEqual([-1, -1, -1, 1, -1, -1, -1, -1])

    const vista = caixaDeMusicaNaVista(montada, undefined)
    expect(vista.partitura).toBeNull()
    expect(Object.keys(vista).sort()).toEqual(['escala', 'material', 'movimentos', 'nomesDasNotas', 'partitura', 'passos', 'pinos', 'ultimas'])
    expect(vista.pinos).toEqual(comecoDaCaixa(montada))
    // Mudou a grade no meio do jogo: o cilindro volta ao começo.
    const progresso = aplicarPino(undefined, montada, { tipo: 'pino', casa: 0, ligado: true })
    expect(pinosNoProgresso(progresso, { ...montada, escala: 'pentatonica' })).toEqual(comecoDaCaixa({ ...montada, escala: 'pentatonica' }))
  })

  it('pelo motor e pelo fio: só a melodia certa destrava, o puzzle salvo lê igual e o fio leva só o pino', () => {
    const contexto: ContextoDoMotor = { quem: { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => 'novo' }
    const base = puzzleDoModelo('fonte')
    const puzzle: Puzzle = { ...base, encaixes: [], futuro: { ...caixaDeMusicaPadrao(5150), fabrica: 'capela' }, desfecho: { ...base.desfecho, abrePorta: true } }
    // O puzzle salvo lê igual (o desafio do mapa passa por JSON) e abre a porta ligada.
    const lido = lerPuzzle(JSON.parse(JSON.stringify(puzzle)))
    expect(lido.futuro).toEqual(puzzle.futuro)
    const caixa = puzzle.futuro as CaixaDeMusicaDoPuzzle
    const grade = gradeDaCaixa(caixa)
    const alvo = pinosDaMelodia(grade)
    let progresso = progressoInicial(puzzle)
    const comeco = pinosNoProgresso(progresso.caixaDeMusica, caixa)
    // Tira os errados e põe os certos pelo motor; só no último pino a caixa destrava.
    const pedidos = [...comeco.filter((casa) => !alvo.includes(casa)).map((casa) => ({ casa, ligado: false })), ...alvo.filter((casa) => !comeco.includes(casa)).map((casa) => ({ casa, ligado: true }))]
    pedidos.forEach((pedido, i) => {
      const feito = agirNoPuzzle(puzzle, progresso, [], { tipo: 'pino', ...pedido }, contexto)
      expect(feito.efeitos.some((efeito) => efeito.tipo === 'recusado'), `pedido ${i}`).toBe(false)
      progresso = feito.progresso
      expect(progresso.resolvido !== null).toBe(i === pedidos.length - 1)
    })
    // O progresso salvo lê igual; casa fora da grade é recusada.
    expect(lerProgressoDoPuzzle(JSON.parse(JSON.stringify(progresso)))?.caixaDeMusica).toEqual(progresso.caixaDeMusica)
    expect(agirNoPuzzle({ ...puzzle, futuro: caixaDeMusicaPadrao(5150) }, progressoInicial(puzzle), [], { tipo: 'pino', casa: 60, ligado: true }, contexto).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])

    // O fio: o pedido é só a casa e o lado do pino (absoluto, vale sobre o que o host tem); a vista vai sem a semente.
    expect(lerAcaoNoPuzzle({ tipo: 'pino', casa: 9, ligado: true, melodia: [0] })).toEqual({ tipo: 'pino', casa: 9, ligado: true })
    expect(lerAcaoNoPuzzle({ tipo: 'pino', casa: 9, ligado: 'sim' })).toBeNull()
    expect(lerAcaoNoPuzzle({ tipo: 'pino', casa: 128, ligado: true })).toBeNull()
    expect(acaoDeControle({ tipo: 'pino', casa: 0, ligado: true })).toBe(true)
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso: progressoInicial(puzzle), mochila: [] })
    expect(vista.encaixes).toEqual([])
    expect(lerVistaDoPuzzle(JSON.parse(JSON.stringify(vista)) as unknown)?.caixaDeMusica).toEqual(vista.caixaDeMusica)
    expect(JSON.stringify(vista.caixaDeMusica)).not.toMatch(/embaralho|fabrica|desenho/)
    const torta = JSON.parse(JSON.stringify(vista)) as { caixaDeMusica: { pinos: number[] } }
    torta.caixaDeMusica.pinos = [3, 3]
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle(torta)
    expect(semATorta?.caixaDeMusica).toBeUndefined()
    expect(semATorta?.rev).toBe(vista.rev)
  })
})
