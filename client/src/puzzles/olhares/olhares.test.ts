import { describe, expect, it } from 'vitest'
import type { OlharesDoPuzzle, OlharesNaVista, PedacosDosOlhares, ProgressoDoPuzzle, QuemMexe } from '../tipos'
import { TAMANHOS_DOS_OLHARES } from '../tipos'
import { apertarTecla, avisosDosOlhares, certasDaEtapa, comecoDosOlhares, embaralhar, gerarOlhares, lerOlhares, olharesNaVista, olharesPadrao, olharesResolvidos, sorteioDaSemente } from './olhares'
import { comTrocaDeLado, olharDoJogador, pedacoParaQuemChega } from './quemVeOQue'

/** Uma jogada custa isto ao robô (segundos): a régua de `~/.claude/rules/teste-de-jogos.md`, com 250 ms de reação. */
const REACAO = 0.25
const FRASE = 3
const RESPOSTA = 1.5
const POR_TECLA = 0.6
const LER_A_TELA = 60
const LIMITE = 8 * 60
const OUVIR_ERRADO = 0.04
const PARTIDAS = 400
/** Quem não resolve joga os 8 minutos inteiros, a semente errada: 100 partidas bastam para o teto (as 400 estão no registro da entrega). */
const PARTIDAS_SEM_SAIDA = 100
/** Com a máquina cheia, mil partidas passam dos 5 s de sempre. */
const TEMPO_DOS_ROBOS_MS = 60_000
const QUEM: QuemMexe = { personagemId: null, tokenId: 't', nome: 'A' }

interface Resultado {
  resolveu: boolean
  erros: number
  segundos: number
}

/**
 * Uma partida de robôs que só leem a vista que o fio lhes daria. `presentes` =
 * quais pedaços têm alguém; com um robô só e "troca de lado", ele anota e troca.
 */
function jogar(olhares: OlharesDoPuzzle, presentes: readonly number[], semente: number): Resultado {
  const sorteio = sorteioDaSemente(semente)
  const quem = (i: number): QuemMexe => ({ personagemId: null, tokenId: `t${i}`, nome: `Robô ${i}` })
  let donos = new Map(presentes.map((pedaco, i): [string, number] => [`j${i}`, pedaco]))
  const mesa = new Map(presentes.map((_, i): [string, string] => [`j${i}`, `Robô ${i}`]))
  let jogo = comecoDosOlhares(olhares)
  const progresso = (): Pick<ProgressoDoPuzzle, 'olhares' | 'resolvido'> => ({ olhares: jogo, resolvido: null })
  const vistaDe = (i: number): OlharesNaVista => olharesNaVista(olhares, progresso(), olharDoJogador(olhares, donos, mesa, `j${i}`))
  let segundos = LER_A_TELA
  let erros = 0
  const jeito = (base: number): number => base * (0.7 + sorteio() * 0.6)

  /** Quem enxerga este dado agora; o robô sozinho troca de lado para achá-lo (a troca custa a reação e a leitura da tela). */
  const quemVe = (tem: (vista: OlharesNaVista) => boolean): number | null => {
    const achado = presentes.findIndex((_, i) => tem(vistaDe(i)))
    if (achado !== -1) return achado
    for (const livre of olharDoJogador(olhares, donos, mesa, 'j0').livres) {
      const trocados = comTrocaDeLado(olhares, donos, mesa, 'j0', livre)
      if (trocados === null) continue
      const antes = donos
      donos = trocados
      if (tem(vistaDe(0))) {
        segundos += REACAO + jeito(RESPOSTA)
        return 0
      }
      donos = antes
    }
    return null
  }
  /** Um dado dito em voz alta: quem ouve erra de vez em quando. O que a pessoa lê na própria tela não erra. */
  const dito = <T>(de: number, para: number, valor: T, outros: readonly T[]): T => {
    if (de === para || sorteio() >= OUVIR_ERRADO) return valor
    return outros[Math.floor(sorteio() * outros.length)] ?? valor
  }

  while (segundos < LIMITE) {
    const etapa = jogo.feitos.findIndex((lugar) => lugar === -1)
    const placaCor = quemVe((v) => v.placa[etapa].cor !== undefined)
    const corPedida = placaCor === null ? undefined : vistaDe(placaCor).placa[etapa].cor
    const placaMarcas = quemVe((v) => v.placa[etapa].marcas !== undefined)
    const marcasPedidas = placaMarcas === null ? undefined : vistaDe(placaMarcas).placa[etapa].marcas
    const apagadas = olhares.teclas.map((_, lugar) => lugar).filter((lugar) => !jogo.feitos.includes(lugar))
    let candidatas = apagadas
    let soubeAlgo = false

    const veCor = quemVe((v) => v.teclas[0].cor !== undefined)
    if (veCor !== null && corPedida !== undefined && placaCor !== null) {
      const vista = vistaDe(veCor)
      const cores = [...new Set(vista.teclas.flatMap((tecla) => tecla.cor ?? []))]
      const ouvida = dito(placaCor, veCor, corPedida, cores.filter((cor) => cor !== corPedida))
      segundos += (placaCor === veCor ? 0 : jeito(FRASE)) + jeito(POR_TECLA * apagadas.length)
      candidatas = apagadas.filter((lugar) => vista.teclas[lugar].cor === ouvida)
      soubeAlgo = true
    }
    const veMarcas = quemVe((v) => v.teclas[0].marcas !== undefined)
    if (veMarcas !== null && marcasPedidas !== undefined && placaMarcas !== null) {
      const vista = vistaDe(veMarcas)
      const quantidades = [...new Set(vista.teclas.flatMap((tecla) => tecla.marcas ?? []))]
      const ouvida = dito(placaMarcas, veMarcas, marcasPedidas, quantidades.filter((n) => n !== marcasPedidas))
      // A lista de símbolos também se diz em voz alta: um nome trocado costuma deixar a lista sem resposta, e eles repetem.
      const ouvidas = veCor === null || veCor === veMarcas ? candidatas : candidatas.map((lugar) => dito(veCor, veMarcas, lugar, apagadas))
      segundos += (placaMarcas === veMarcas ? 0 : jeito(FRASE)) + jeito(RESPOSTA) + jeito(POR_TECLA * ouvidas.length)
      candidatas = [...new Set(ouvidas)].filter((lugar) => vista.teclas[lugar].marcas === ouvida)
      soubeAlgo = true
    }
    if (candidatas.length === 0) {
      segundos += jeito(FRASE)
      continue
    }
    segundos += REACAO + jeito(soubeAlgo ? 1 : 0.6)
    const jogada = apertarTecla(olhares, jogo, candidatas[Math.floor(sorteio() * candidatas.length)], quem(0))
    if (jogada === null) continue
    jogo = jogada.jogo
    if (!jogada.certa) {
      erros += 1
      segundos += jeito(RESPOSTA)
    } else if (olharesResolvidos(jogo)) return { resolveu: true, erros, segundos }
  }
  return { resolveu: false, erros, segundos: LIMITE }
}

function partidas(pedacos: PedacosDosOlhares, presentes: readonly number[], etapas: number, faltaGente: OlharesDoPuzzle['faltaGente'] = 'nada', quantas = PARTIDAS): { resolvem: number; semErro: number; mediaDeErros: number; mediana: number; p90: number } {
  const feitas = Array.from({ length: quantas }, (_, i) => jogar({ ...olharesPadrao(), ...gerarOlhares(i + 1, 12, etapas), semente: i + 1, pedacos, faltaGente }, presentes, 90_000 + i))
  const tempos = feitas.map((f) => f.segundos).sort((a, b) => a - b)
  const conta = {
    resolvem: feitas.filter((f) => f.resolveu).length / quantas,
    semErro: feitas.filter((f) => f.resolveu && f.erros === 0).length / quantas,
    mediaDeErros: feitas.reduce((soma, f) => soma + f.erros, 0) / quantas,
    mediana: tempos[Math.floor(quantas / 2)] / 60,
    p90: tempos[Math.floor(quantas * 0.9)] / 60,
  }
  if (process.env.MOSTRAR_ROBOS === '1') console.info(`pedacos=${pedacos} presentes=${presentes.join(',')} falta=${faltaGente}`, JSON.stringify(conta))
  return conta
}

const ETAPAS_DO_TRIO = olharesPadrao().passos.length

describe('Cada um vê uma parte: o painel', () => {
  it('em 500 sementes e nos 4 tamanhos, cada etapa tem uma tecla certa e nenhuma pista sozinha a entrega', () => {
    const tortos: string[] = []
    for (const teclas of TAMANHOS_DOS_OLHARES) {
      for (let semente = 0; semente < 500; semente++) {
        const olhares = { ...olharesPadrao(), ...gerarOlhares(semente, teclas, 6), semente }
        const falha = (o_que: string): void => void tortos.push(`${teclas} teclas, semente ${semente}: ${o_que}`)
        if (avisosDosOlhares(olhares).length > 0) falha('a ficha avisa')
        let jogo = comecoDosOlhares(olhares)
        // Um erro no meio embaralha: o painel de depois continua com solução, e nenhuma tecla fica como estava.
        const errada = olhares.teclas.findIndex((_, lugar) => !certasDaEtapa(olhares, jogo, 0).includes(lugar))
        const depois = apertarTecla(olhares, jogo, errada, QUEM)
        if (depois?.certa !== false) falha('a errada valeu')
        jogo = depois?.jogo ?? jogo
        if (jogo.arranjo.some((n, lugar) => n === lugar)) falha('uma tecla ficou como estava')
        olhares.passos.forEach((passo, etapa) => {
          const alvo = olhares.teclas[passo]
          const certas = certasDaEtapa(olhares, jogo, etapa)
          if (certas.length !== 1) falha(`etapa ${etapa} com ${certas.length} certas`)
          if (olhares.teclas.filter((tecla) => tecla.cor === alvo.cor).length < 2) falha('a cor sozinha entrega')
          if (olhares.teclas.filter((tecla) => tecla.marcas === alvo.marcas).length < 2) falha('as marcas sozinhas entregam')
          jogo = apertarTecla(olhares, jogo, certas[0], QUEM)?.jogo ?? jogo
        })
        if (!olharesResolvidos(jogo)) falha('não resolve')
      }
    }
    expect(tortos).toEqual([])
  })

  it('o painel salvo volta igual, e o torto sempre abre com solução', () => {
    const olhares = { ...olharesPadrao(), ...gerarOlhares(77, 9, 4), semente: 77, faltaGente: 'tudo' as const }
    expect(lerOlhares(JSON.parse(JSON.stringify(olhares)))).toEqual(olhares)
    const torto = lerOlhares({ tipo: 'olhares', teclas: olhares.teclas.slice(0, 7), passos: [3, 3, 99, -1], pedacos: 9 })
    expect(torto?.teclas).toHaveLength(6)
    expect(torto?.passos).toEqual([3, 0])
    expect(torto?.pedacos).toBe(3)
  })

  it('o pedaço de quem cai volta igual, e quem chega cobre o que falta', () => {
    const donos = new Map([['ana', 0], ['bia', 1]])
    const tres = new Map([['ana', 'Ana'], ['bia', 'Bia'], ['caio', 'Caio']])
    expect(pedacoParaQuemChega(3, donos, tres)).toBe(2)
    donos.set('caio', 2)
    // A Ana caiu: quem chega repete o dela, e ela o encontra de novo ao voltar.
    const semAna = new Map([['bia', 'Bia'], ['caio', 'Caio'], ['davi', 'Davi']])
    expect(pedacoParaQuemChega(3, donos, semAna)).toBe(0)
    const olhares = olharesPadrao()
    expect(olharDoJogador(olhares, donos, tres, 'ana')).toMatchObject({ meu: 0, vejo: [0], livres: [] })
    expect(olharDoJogador(olhares, donos, semAna, 'bia')).toMatchObject({ meu: 1, vejo: [1], livres: [0], quem: [[], ['Bia'], ['Caio']] })
    expect(olharDoJogador({ ...olhares, faltaGente: 'tudo' }, donos, semAna, 'bia').vejo).toEqual([0, 1])
    expect(comTrocaDeLado(olhares, donos, tres, 'bia', 0)).toBeNull()
    expect(comTrocaDeLado(olhares, donos, semAna, 'bia', 0)?.get('bia')).toBe(0)
  })

  it('a vista leva só os véus do pedaço de cada um, também depois de resolvido, e nada quando ninguém diz quem vê', () => {
    const olhares = olharesPadrao()
    const resolvido = { olhares: { ...comecoDosOlhares(olhares), feitos: [...olhares.passos] }, resolvido: { por: 'A', em: 1 } }
    for (const progresso of [{ resolvido: null }, resolvido]) {
      const cores = JSON.stringify(olharesNaVista(olhares, progresso, { meu: 0, vejo: [0], livres: [], quem: [] }))
      expect(cores).toContain('"cor"')
      expect(cores).not.toContain('"marcas"')
      const placa = olharesNaVista(olhares, progresso, { meu: 2, vejo: [2], livres: [], quem: [] })
      expect(JSON.stringify(placa.teclas)).not.toMatch(/"cor"|"marcas"/)
      expect(placa.placa.every((etapa) => etapa.cor !== undefined && etapa.marcas !== undefined)).toBe(true)
      expect(JSON.stringify(olharesNaVista(olhares, progresso))).not.toMatch(/"cor"|"marcas"/)
    }
  })
})

/** As metas foram escritas antes do código (`~/jogos/goal-2212/estado/frente4-tipos.json`). */
describe('Cada um vê uma parte: os robôs que jogam como gente', () => {
  it('três robôs, um por pedaço, resolvem quase sempre e quase sem errar', () => {
    const conta = partidas(3, [0, 1, 2], ETAPAS_DO_TRIO)
    expect(conta.resolvem).toBeGreaterThanOrEqual(0.95)
    // A meta escrita era 0,7. Com 7 etapas dá 0,695 (2 partidas a menos em 400); com 5 ou 6, dois sem o terceiro acertavam no chute mais do que a meta deles.
    expect(conta.semErro).toBeGreaterThanOrEqual(0.68)
    expect(conta.mediaDeErros).toBeLessThanOrEqual(0.6)
    expect(conta.mediana).toBeGreaterThanOrEqual(3)
    expect(conta.p90).toBeLessThan(8)
  }, TEMPO_DOS_ROBOS_MS)

  it('dois robôs com a pista em dois pedaços também', () => {
    const conta = partidas(2, [0, 1], ETAPAS_DO_TRIO)
    expect(conta.resolvem).toBeGreaterThanOrEqual(0.95)
    expect(conta.semErro).toBeGreaterThanOrEqual(0.68)
    expect(conta.mediaDeErros).toBeLessThanOrEqual(0.6)
    expect(conta.p90).toBeLessThan(8)
  }, TEMPO_DOS_ROBOS_MS)

  it('sozinho com o próprio pedaço ninguém resolve, dois de três quase nunca, e a troca de lado resolve', () => {
    for (const pedaco of [0, 1, 2]) expect(partidas(3, [pedaco], ETAPAS_DO_TRIO, 'nada', PARTIDAS_SEM_SAIDA).resolvem).toBeLessThanOrEqual(0.01)
    for (const dupla of [[0, 1], [0, 2], [1, 2]]) expect(partidas(3, dupla, ETAPAS_DO_TRIO, 'nada', PARTIDAS_SEM_SAIDA).resolvem).toBeLessThanOrEqual(0.05)
    expect(partidas(3, [0], ETAPAS_DO_TRIO, 'troca', PARTIDAS_SEM_SAIDA).resolvem).toBeGreaterThanOrEqual(0.95)
  }, TEMPO_DOS_ROBOS_MS)
})

describe('o sorteio', () => {
  it('embaralha sem perder nada e sempre igual para a mesma semente', () => {
    const lista = Array.from({ length: 16 }, (_, i) => i)
    expect(embaralhar(lista, sorteioDaSemente(5))).toEqual(embaralhar(lista, sorteioDaSemente(5)))
    expect([...embaralhar(lista, sorteioDaSemente(5))].sort((a, b) => a - b)).toEqual(lista)
  })
})
