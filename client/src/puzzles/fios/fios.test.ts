import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { acaoDeControle } from '../combinacao'
import { lerAcaoNoPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import { LADO_DOS_FIOS_MAX, LADO_DOS_FIOS_MIN, PLACAS_DE_FABRICA } from '../tipos'
import type { ContextoDoMotor, FiosDoPuzzle, PecaDeFio, ProgressoDoPuzzle, Puzzle, QuemMexe } from '../tipos'
import { buscarPares, comecoDosFios, energiaDaPlaca, fiosCertos, fiosNaVista, fiosPadrao, fiosResolvidos, indicesQueGiram, lampadasMaxDoLado, paresDaPlaca, paresMaxDoLado, periodoDaForma, placaDosFios, preverCaminho } from './fios'

/**
 * FIOS E CONEXÕES (28/11): a placa certa destrava e a errada não (nos dois
 * modos, em toda placa de fábrica e gerada); no modo pares, o fio que cruza é
 * recusado; e o fio de rede leva a placa sem a semente nem a solução.
 */

const LARA: QuemMexe = { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }

function contexto(quem: QuemMexe = LARA): ContextoDoMotor {
  let n = 0
  return { quem, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => `novo-${++n}` }
}

function placa(mudar: Partial<FiosDoPuzzle> = {}): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: { ...fiosPadrao(4242), ...mudar }, desfecho: { ...base.desfecho, abrePorta: true } }
}

function peca(forma: PecaDeFio['forma'], x: number, y: number, mudar: Partial<PecaDeFio> = {}, lado = 4): PecaDeFio {
  return { forma, casa: y * lado + x, giro: 0, fixa: forma !== 'reta' && forma !== 'curva' && forma !== 'te', cor: 0, ...mudar }
}

const girar = (puzzle: Puzzle, progresso: ProgressoDoPuzzle, p: number, giro: number) => agirNoPuzzle(puzzle, progresso, [], { tipo: 'girarFio', peca: p, giro }, contexto())
const ligar = (puzzle: Puzzle, progresso: ProgressoDoPuzzle, par: number, caminho: number[]) => agirNoPuzzle(puzzle, progresso, [], { tipo: 'ligarFio', par, caminho }, contexto())

describe('fios e conexões', () => {
  it('a placa certa destrava e a errada não: corrente, cor, curto e toda placa (de fábrica e gerada) com solução', () => {
    // Fonte em (0,1) para a direita, reta deitada, lâmpada em (2,1) olhando para a esquerda: acende; a reta em pé, não.
    const linha = (giro: number, cor = 0) => [peca('fonte', 0, 1, { giro: 1 }), peca('reta', 1, 1, { giro }), peca('destino', 2, 1, { giro: 3, cor })]
    expect(energiaDaPlaca(4, linha(1), false).acesas).toEqual([2])
    expect(energiaDaPlaca(4, linha(0), false).acesas).toEqual([])
    // Com as cores, a lâmpada azul não acende com a fonte vermelha; sem as cores, acende.
    expect(energiaDaPlaca(4, linha(1, 1), true).acesas).toEqual([])
    expect(energiaDaPlaca(4, linha(1, 1), false).acesas).toEqual([2])
    // Duas fontes de cores diferentes na mesma rede: curto, e a lâmpada da rede não acende.
    const curto = [peca('fonte', 0, 0, { giro: 1 }), peca('te', 1, 0, { giro: 1 }), peca('fonte', 2, 0, { giro: 3, cor: 1 }), peca('destino', 1, 1, { giro: 0 })]
    expect(energiaDaPlaca(4, curto, true)).toMatchObject({ acesas: [], emCurto: [0, 2] })
    expect(energiaDaPlaca(4, curto, false).acesas).toEqual([3])

    // Toda placa de fábrica e gerada nasce com solução, e o começo não vem resolvido.
    const casos: Partial<FiosDoPuzzle>[] = PLACAS_DE_FABRICA.map((fabrica) => ({ desenho: 'fabrica' as const, fabrica, cores: true }))
    for (let lado = LADO_DOS_FIOS_MIN; lado <= LADO_DOS_FIOS_MAX; lado++) {
      for (let quantos = 1; quantos <= lampadasMaxDoLado(lado); quantos++) for (const fontes of [1, 2, 3]) if (fontes <= quantos) casos.push({ desenho: 'gerado', modo: 'girar', lado, quantos, fontes, semente: 31 * lado + quantos, cores: true })
      for (let quantos = 2; quantos <= paresMaxDoLado(lado); quantos++) casos.push({ desenho: 'gerado', modo: 'pares', lado, quantos, semente: 17 * lado + quantos })
    }
    for (const caso of casos) {
      const fios = { ...fiosPadrao(777), ...caso }
      const resolvida = fiosResolvidos(fios)
      expect(resolvida, `${JSON.stringify(caso)}: tem solução`).not.toBeNull()
      expect(resolvida !== null && fiosCertos(resolvida, fios), `${JSON.stringify(caso)}: a solução liga tudo`).toBe(true)
      expect(fiosCertos(comecoDosFios(fios), fios), `${JSON.stringify(caso)}: o começo não vem resolvido`).toBe(false)
    }

    // Pelo motor, no modo girar: quase tudo no lugar não destrava; a última peça destrava (e girar não castiga).
    const puzzle = placa({ fabrica: 'elevador' })
    const fios = puzzle.futuro as FiosDoPuzzle
    const certos = fiosResolvidos(fios)?.giros ?? []
    const comeco = comecoDosFios(fios)
    const tabuleiro = placaDosFios(fios)
    const lances = indicesQueGiram(tabuleiro.pecas).flatMap((indice, p) => {
      const periodo = periodoDaForma(tabuleiro.pecas[indice]?.forma ?? 'curva')
      return (certos[p] ?? 0) % periodo === (comeco.giros[p] ?? 0) % periodo ? [] : [{ p, giro: certos[p] ?? 0 }]
    })
    expect(lances.length).toBeGreaterThan(0)
    // Uma peça fora do lugar na placa resolvida já apaga alguma lâmpada.
    expect(certos.some((_, p) => !fiosCertos({ giros: certos.map((g, q) => (q === p ? (g + 1) % 4 : g)), caminhos: [] }, fios))).toBe(true)
    let progresso = progressoInicial(puzzle)
    for (const lance of lances) {
      if (progresso.resolvido !== null) break
      const feito = girar(puzzle, progresso, lance.p, lance.giro)
      expect(feito.efeitos.some((efeito) => efeito.tipo === 'recusado')).toBe(false)
      progresso = feito.progresso
    }
    expect(progresso.resolvido?.por).toBe('Lara')
    expect(progresso.erros).toBe(0)

    // No modo pares: todos os pares menos um não destravam; o último destrava.
    const pares = placa({ fabrica: 'tomadas' })
    const solucao = fiosResolvidos(pares.futuro as FiosDoPuzzle)?.caminhos ?? []
    let andamento = progressoInicial(pares)
    for (const [i, caminho] of solucao.entries()) {
      expect(andamento.resolvido).toBeNull()
      const feito = ligar(pares, andamento, i, caminho)
      expect(feito.efeitos.some((efeito) => efeito.tipo === 'recusado'), `par ${i}`).toBe(false)
      andamento = feito.progresso
    }
    expect(andamento.resolvido?.por).toBe('Lara')
  })

  it('no modo pares, o fio que cruza outro (ou passa por terminal de outra cor) é recusado', () => {
    // Vermelho de (0,1) a (3,1); azul de (1,0) a (1,3): um atravessa o outro.
    const terminais = [peca('terminal', 0, 1), peca('terminal', 3, 1), peca('terminal', 1, 0, { cor: 1 }), peca('terminal', 1, 3, { cor: 1 })]
    const puzzle = placa({ desenho: 'montado', modo: 'pares', lado: 4, cobrir: false, pecas: terminais })
    const vermelho = [4, 5, 6, 7]
    let progresso = ligar(puzzle, progressoInicial(puzzle), 0, vermelho).progresso
    expect(progresso.fios?.caminhos[0]).toEqual(vermelho)
    // O azul descendo reto cruza o vermelho na casa 5.
    expect(ligar(puzzle, progresso, 1, [1, 5, 9, 13]).efeitos).toContainEqual({ tipo: 'recusado', motivo: 'ocupado' })
    // Pelo canto, ele passa pelo terminal vermelho (casa 4).
    expect(ligar(puzzle, progresso, 1, [1, 0, 4]).efeitos).toContainEqual({ tipo: 'recusado', motivo: 'ocupado' })
    // Pular casa não vale (torto).
    expect(ligar(puzzle, progresso, 1, [1, 9]).efeitos).toContainEqual({ tipo: 'recusado', motivo: 'mudou' })
    expect(progresso.fios?.caminhos[1]).toEqual([])
    // A tela prevê a mesma recusa, sem esperar o host.
    const vista = fiosNaVista(puzzle.futuro as FiosDoPuzzle, progresso)
    expect(preverCaminho(vista, 1, [1, 5, 9, 13])).toBe('ocupado')
    // Nessa placa não há como ligar os dois sem cruzar; tirando o vermelho do caminho, há.
    expect(buscarPares(4, paresDaPlaca(terminais), false).tipo).toBe('sem')
    const semCruzar = [peca('terminal', 0, 0), peca('terminal', 0, 3), peca('terminal', 1, 0, { cor: 1 }), peca('terminal', 1, 3, { cor: 1 })]
    expect(buscarPares(4, paresDaPlaca(semCruzar), true).tipo).toBe('achou')
    // Desfazer o vermelho (fio vazio) libera a casa: agora o azul desce.
    progresso = ligar(puzzle, progresso, 0, []).progresso
    expect(ligar(puzzle, progresso, 1, [1, 5, 9, 13]).progresso.fios?.caminhos[1]).toEqual([1, 5, 9, 13])
  })

  it('sincroniza: a placa vai ao fio sem semente nem solução, e o pedido de girar e de ligar é lido', () => {
    const puzzle = placa({ fabrica: 'maquinas', cores: true })
    const giro = ((comecoDosFios(puzzle.futuro as FiosDoPuzzle).giros[1] ?? 0) + 1) % 4
    const progresso = girar(puzzle, progressoInicial(puzzle), 1, giro).progresso
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [] })
    const lida = lerVistaDoPuzzle(JSON.parse(JSON.stringify(vista)) as unknown)
    expect(lida?.fios).toEqual(vista.fios)
    expect(lida?.fios?.ultimas).toEqual([{ peca: 1, por: 'Lara' }])
    expect(JSON.stringify(vista)).not.toMatch(/semente|embaralho|solucao|fixa/)

    // No modo pares, o fio puxado vai e volta; dois fios na mesma casa derrubam a vista inteira.
    const pares = placa({ fabrica: 'telefonista' })
    const primeiro = (fiosResolvidos(pares.futuro as FiosDoPuzzle)?.caminhos[0] ?? []).slice(0, 3)
    const puxado = ligar(pares, progressoInicial(pares), 0, primeiro).progresso
    const vistaDosPares = vistaDoPuzzle({ desafioId: 'd2', puzzle: pares, progresso: puxado, mochila: [] })
    expect(lerVistaDoPuzzle(JSON.parse(JSON.stringify(vistaDosPares)) as unknown)?.fios).toEqual(vistaDosPares.fios)
    expect(vistaDosPares.fios?.caminhos[0]).toEqual(primeiro)
    const torta = JSON.parse(JSON.stringify(vistaDosPares)) as { fios: { caminhos: number[][] } }
    torta.fios.caminhos[1] = [primeiro[1] ?? 0]
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle(torta)
    expect(semATorta?.fios).toBeUndefined()
    expect(semATorta?.rev).toBe(vistaDosPares.rev)

    expect(lerAcaoNoPuzzle({ tipo: 'girarFio', peca: 3, giro: 2 })).toEqual({ tipo: 'girarFio', peca: 3, giro: 2 })
    expect(lerAcaoNoPuzzle({ tipo: 'girarFio', peca: 3, giro: 4 })).toBeNull()
    expect(lerAcaoNoPuzzle({ tipo: 'ligarFio', par: 1, caminho: [4, 5, 6] })).toEqual({ tipo: 'ligarFio', par: 1, caminho: [4, 5, 6] })
    expect(lerAcaoNoPuzzle({ tipo: 'ligarFio', par: 1, caminho: [4, -5] })).toBeNull()
    // Valores absolutos: o host aplica sobre o que tem, sem conferir a versão da vista (o fio não precisa repetir).
    expect(acaoDeControle({ tipo: 'ligarFio', par: 0, caminho: [] }) && acaoDeControle({ tipo: 'girarFio', peca: 0, giro: 1 })).toBe(true)
  })
})
