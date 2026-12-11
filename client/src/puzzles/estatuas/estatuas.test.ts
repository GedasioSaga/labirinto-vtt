import { describe, expect, it } from 'vitest'
import { lerVistaDoPuzzle } from '../../net/protocoloDoPuzzle'
import { acaoDeControle } from '../combinacao'
import { lerAcaoNoPuzzle, lerProgressoDoPuzzle, lerPuzzle } from '../leitor'
import { agirNoPuzzle, progressoInicial } from '../motor'
import { puzzleDoModelo } from '../padroes'
import { vistaDoPuzzle } from '../recorte'
import type { ContextoDoMotor, DirecaoDaBolinha, EstatuasDoPuzzle, Puzzle } from '../tipos'
import { casasNoProgresso, estatuasPadrao, formaDaSala, minimoDeEmpurroes, moverEstatua, problemaDaSalaAMao, salaDasEstatuas, umEmpurraoDoFim } from './estatuas'

/**
 * EMPURRAR ESTÁTUAS (29/11, 2ª leva). As metas, escritas antes do código: toda
 * sala sorteada tem solução só com empurrões e nunca começa resolvida; na sala
 * padrão (6 x 6, 2 estátuas, poucos pilares), pelo menos 90% das sementes pedem
 * de 7 a 20 empurrões no mínimo.
 */
const CONTEXTO: ContextoDoMotor = { quem: { personagemId: 'p-lara', tokenId: 't-lara', nome: 'Lara' }, agora: 1_700_000_000_000, modo: 'jogo', pecaDoAcervo: () => null, novoId: () => 'novo' }
const LADOS: readonly DirecaoDaBolinha[] = ['cima', 'direita', 'baixo', 'esquerda']

function puzzleDa(estatuas: EstatuasDoPuzzle): Puzzle {
  const base = puzzleDoModelo('fonte')
  return { ...base, encaixes: [], futuro: estatuas, castigo: { tipo: 'armadilha', pv: 2, texto: '' }, desfecho: { ...base.desfecho, abrePorta: true } }
}

describe('empurrar estátuas', () => {
  it('toda sala sorteada tem solução só empurrando, nunca começa pronta, e a padrão pede de 7 a 20 empurrões', () => {
    let naFaixa = 0
    for (let semente = 1; semente <= 20; semente++) {
      for (const config of [{ lado: 5, estatuas: 1, pilares: 'muitos' }, { lado: 6, estatuas: 2, pilares: 'poucos' }, { lado: 7, estatuas: 3, pilares: 'muitos' }] as const) {
        const sala = salaDasEstatuas({ ...config, semente })
        const minimo = minimoDeEmpurroes(sala.comeco, sala, false)
        expect(minimo, `semente ${semente}, ${config.lado}x${config.lado}`).not.toBeNull()
        expect(minimo).toBeGreaterThan(0)
        expect(sala.comeco.some((casa) => sala.pilares.includes(casa))).toBe(false)
        expect(new Set(sala.comeco).size).toBe(config.estatuas)
        if (config.lado === 6 && minimo !== null && minimo >= 7 && minimo <= 20) naFaixa += 1
      }
    }
    expect(naFaixa).toBeGreaterThanOrEqual(18)
  })

  it('a regra: empurrar só com a casa de trás livre, puxar só quando o mestre deixa, e a estátua no canto trava', () => {
    // Uma sala 5 x 5 vazia: a estátua na casa 6 (linha 2, coluna 2).
    expect(moverEstatua([6], 6, 'direita', 5, [], false)).toEqual([7])
    // Com pilar atrás (casa 5), não dá para empurrar para a direita; puxar dá (a 7 e a 8 livres).
    expect(moverEstatua([6], 6, 'direita', 5, [5], false)).toBeNull()
    expect(moverEstatua([6], 6, 'direita', 5, [5], true)).toEqual([7])
    // Encostada na parede de cima (casa 1), não há onde ficar para empurrá-la para baixo; no canto, só puxando ela sai.
    expect(moverEstatua([1], 1, 'baixo', 5, [], false)).toBeNull()
    expect(minimoDeEmpurroes([0], { lado: 5, pilares: [], marcas: [12] }, false)).toBeNull()
    expect(minimoDeEmpurroes([0], { lado: 5, pilares: [], marcas: [12] }, true)).not.toBeNull()
  })

  it('pelo motor e pelo fio: o último empurrão abre, o puxão sem licença é recusado, o castigo a cada 3 e o Recomeçar', () => {
    const sala: EstatuasDoPuzzle = { ...estatuasPadrao(2911), castigoACada: 3 }
    const puzzle = puzzleDa(sala)
    expect(lerPuzzle(JSON.parse(JSON.stringify(puzzle))).futuro).toEqual(puzzle.futuro)
    const s = salaDasEstatuas(sala)
    const comeco = progressoInicial(puzzle)

    // A um empurrão do fim: o empurrão que põe a última estátua na marca abre, sem castigo.
    const quase = umEmpurraoDoFim(sala)
    if (quase === null) throw new Error('a sala padrão não tem um empurrão do fim')
    const alvo = [...s.marcas].sort((a, b) => a - b).join(',')
    const certo = quase.casas.flatMap((casa) => LADOS.map((direcao) => ({ casa, direcao }))).find(({ casa, direcao }) => moverEstatua(quase.casas, casa, direcao, s.lado, s.pilares, false)?.join(',') === alvo)
    if (certo === undefined) throw new Error('nenhum empurrão fecha a sala quase pronta')
    const abriu = agirNoPuzzle(puzzle, { ...comeco, estatuas: quase }, [], { tipo: 'empurrar', ...certo }, CONTEXTO)
    expect(abriu.progresso.resolvido).not.toBeNull()
    expect(abriu.efeitos.some((efeito) => efeito.tipo === 'errou')).toBe(false)

    // O puxão sem o puxar ligado é recusado como "mudou".
    expect(agirNoPuzzle(puzzle, comeco, [], { tipo: 'empurrar', casa: s.comeco[0] ?? 0, direcao: 'cima', puxar: true }, CONTEXTO).efeitos).toEqual([{ tipo: 'recusado', motivo: 'mudou' }])

    // Três empurrões que valem (sem resolver): o terceiro castiga quem empurrou.
    let progresso = comeco
    let feitos = 0
    let castigos = 0
    for (let volta = 0; volta < 40 && feitos < 3; volta++) {
      const casas = casasNoProgresso(progresso.estatuas, sala)
      const lance = casas.flatMap((casa) => LADOS.map((direcao) => ({ casa, direcao }))).find(({ casa, direcao }) => {
        const depois = moverEstatua(casas, casa, direcao, s.lado, s.pilares, false)
        return depois !== null && depois.join(',') !== alvo
      })
      if (lance === undefined) break
      const feito = agirNoPuzzle(puzzle, progresso, [], { tipo: 'empurrar', ...lance }, CONTEXTO)
      progresso = feito.progresso
      feitos += 1
      castigos += feito.efeitos.filter((efeito) => efeito.tipo === 'errou' && efeito.em === 'empurroes').length
    }
    expect(feitos).toBe(3)
    expect(castigos).toBe(1)
    expect(progresso.estatuas?.ultima?.por.nome).toBe('Lara')

    // O progresso salvo lê igual; o Recomeçar põe a sala como estava e os empurrões continuam.
    expect(lerProgressoDoPuzzle(JSON.parse(JSON.stringify(progresso)))?.estatuas).toEqual(progresso.estatuas)
    const recomecado = agirNoPuzzle(puzzle, progresso, [], { tipo: 'recomecar' }, CONTEXTO).progresso
    expect(recomecado.estatuas?.casas).toEqual(s.comeco)
    expect(recomecado.estatuas?.empurroes).toBe(3)

    // O fio: o pedido é só a casa, o lado e o puxar; a vista vai sem a semente e lê igual.
    expect(lerAcaoNoPuzzle({ tipo: 'empurrar', casa: 7, direcao: 'baixo', semente: 9 })).toEqual({ tipo: 'empurrar', casa: 7, direcao: 'baixo' })
    expect(lerAcaoNoPuzzle({ tipo: 'empurrar', casa: 7, direcao: 'baixo', puxar: false })).toBeNull()
    expect(lerAcaoNoPuzzle({ tipo: 'empurrar', casa: 49, direcao: 'baixo' })).toBeNull()
    expect(acaoDeControle({ tipo: 'empurrar', casa: 0, direcao: 'cima' })).toBe(true)
    const vista = vistaDoPuzzle({ desafioId: 'd1', puzzle, progresso, mochila: [] })
    expect(vista.encaixes).toEqual([])
    expect(lerVistaDoPuzzle(JSON.parse(JSON.stringify(vista)) as unknown)?.estatuas).toEqual(vista.estatuas)
    expect(JSON.stringify(vista.estatuas)).not.toMatch(/semente|comeco/)
    const torta = JSON.parse(JSON.stringify(vista)) as { estatuas: { casas: number[] } }
    torta.estatuas.casas = [3, 3]
    // Fase 2 da arrumação (leitor tolerante): a sub-vista torta sai sozinha, com aviso, e o resto da vista chega.
    const semATorta = lerVistaDoPuzzle(torta)
    expect(semATorta?.estatuas).toBeUndefined()
    expect(semATorta?.rev).toBe(vista.rev)
  })

  it('a sala montada à mão vale quando tem solução; contas diferentes, já resolvida ou sem solução caem na sorteada, e os encaixes não se gravam (4ª leva)', () => {
    // 5 x 5: a estátua na casa 12 (o meio) e a marca na 14 (a borda direita): dois empurrões para a direita.
    const base = estatuasPadrao(77)
    const aMao: EstatuasDoPuzzle = { ...base, lado: 5, mao: { pilares: [0], marcas: [14], comeco: [12] } }
    const lida = lerPuzzle(JSON.parse(JSON.stringify({ ...puzzleDa(aMao), encaixes: puzzleDoModelo('fonte').encaixes })) as unknown)
    expect(lida.encaixes).toEqual([])
    expect(lida.futuro).toEqual(aMao)
    expect(salaDasEstatuas(aMao)).toEqual({ lado: 5, pilares: [0], marcas: [14], comeco: [12] })
    expect(problemaDaSalaAMao(aMao)).toBeNull()
    expect(minimoDeEmpurroes([12], salaDasEstatuas(aMao), false)).toBe(2)
    const sorteada = salaDasEstatuas({ ...aMao, mao: undefined })
    // Sem solução só empurrando (a estátua no canto 24 não sai); com o puxar ligado, sai.
    const presa: EstatuasDoPuzzle = { ...aMao, mao: { pilares: [], marcas: [12], comeco: [24] } }
    expect(problemaDaSalaAMao(presa)).toBe('sem_solucao')
    expect(salaDasEstatuas(presa)).toEqual(sorteada)
    expect(problemaDaSalaAMao({ ...presa, puxar: true })).toBeNull()
    expect(problemaDaSalaAMao({ ...aMao, mao: { pilares: [], marcas: [14, 3], comeco: [12] } })).toBe('contagem')
    expect(problemaDaSalaAMao({ ...aMao, mao: { pilares: [], marcas: [12], comeco: [12] } })).toBe('resolvida')
    // A sala sorteada guarda a forma de antes; a à mão, a dela (o jogo recomeça quando o mestre pinta).
    expect(formaDaSala(base)).toBe(`6|2|poucos|${base.semente}`)
    expect(formaDaSala(aMao)).not.toBe(formaDaSala({ ...aMao, mao: { pilares: [], marcas: [14], comeco: [12] } }))
    // Torta: casa fora da sala, repetida ou no pilar sai.
    expect(lerPuzzle({ ...puzzleDa(aMao), futuro: { ...aMao, mao: { pilares: [0, 99], marcas: [0, 14, 14], comeco: ['x', 12] } } }).futuro).toEqual(aMao)
  })
})
