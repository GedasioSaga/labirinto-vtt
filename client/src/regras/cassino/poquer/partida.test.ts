import { describe, expect, it } from 'vitest'
import { sortearLugar, sorteioDaSemente } from '../../../lib/jogosDeMesa/cartas.ts'
import { cartasDoPoquer, somaDasFichas, type EstadoPoquer, type LancePoquer } from './estado.ts'
import { forcaDaMao, NOMES_DAS_MAOS } from './maos.ts'
import { MAOS_DE_EXEMPLO } from './maosDeExemplo.ts'
import { poquer } from './partida.ts'
import { dividirOPote, potesDe } from './potes.ts'

/** "eA c10" vira as cartas do baralho (o = ouros, e = espadas, c = copas, p = paus). */
const mao = (texto: string): string[] => texto.split(' ').map((c) => `${c}.1`)
const forca = (texto: string) => forcaDaMao(mao(texto))

/** Da mais forte para a mais fraca: cada linha ganha de todas as que vêm depois dela. */
const DA_MAIOR_PARA_A_MENOR: readonly [string, string][] = [
  ['Royal flush', 'eA eK eQ eJ e10 c2 o3'],
  ['Straight flush', 'c9 c8 c7 c6 c5 eA oA'],
  ['Straight flush', 'pA p2 p3 p4 p5 eK oK'],
  ['Quadra', 'eA oA cA pA o2 c3 e4'],
  ['Quadra', 'e2 o2 c2 p2 oA c3 e4'],
  ['Quadra', 'e2 o2 c2 p2 oK cK eK'],
  ['Full house', 'eA oA cA e2 o2 c9 p7'],
  ['Full house', 'eK oK cK eQ oQ cQ p7'],
  ['Full house', 'eK oK cK eJ oJ c2 p2'],
  ['Full house', 'e2 o2 c2 eA oA c9 p7'],
  ['Flush', 'oA oK o9 o4 o3 o2 cK'],
  ['Flush', 'oA oK o9 o4 o2 eA cK'],
  ['Flush', 'oA oQ oJ o10 o8 eA cK'],
  ['Flush', 'p7 p5 p4 p3 p2 eA oA'],
  ['Sequência', 'eA oK cQ pJ o10 e2 e3'],
  ['Sequência', 'e9 o8 c7 p6 o5 e5 c5'],
  ['Sequência', 'e6 o5 c4 p3 o2 eA cA'],
  ['Sequência', 'eA o5 c4 p3 o2 eK cQ'],
  ['Trinca', 'eA oA cA pK o9 e4 c2'],
  ['Trinca', 'e3 o3 c3 pA oK e9 c7'],
  ['Trinca', 'e3 o3 c3 pA oQ e9 c7'],
  ['Dois pares', 'eA oA cK pK oQ eJ c2'],
  ['Dois pares', 'eA oA cQ pQ oJ eJ c2'],
  ['Dois pares', 'eA oA c2 p2 oK e9 c7'],
  ['Dois pares', 'e9 o9 c8 p8 oA eK c2'],
  ['Um par', 'eA oA cK pQ oJ e4 c2'],
  ['Um par', 'eA oA cK pQ o9 e8 c2'],
  ['Um par', 'e2 o2 cA pK oQ e9 c7'],
  ['Carta alta', 'eA oK cQ pJ o9 e4 c2'],
  ['Carta alta', 'eA oK cQ pJ o8 e4 c2'],
  ['Carta alta', 'e9 o7 c5 p4 o3 e2 cJ'],
]

function lance(e: EstadoPoquer, qual: (l: LancePoquer) => boolean): EstadoPoquer {
  const lugar = poquer.vez(e)
  if (lugar === null) throw new Error('a partida acabou')
  const achado = poquer.lancesValidos(e, lugar).find(qual)
  if (achado === undefined) throw new Error(`o lance não vale para o lugar ${lugar}`)
  const resposta = poquer.jogar(e, lugar, achado)
  if (!resposta.ok) throw new Error(resposta.motivo)
  return resposta.estado
}
const paga = (l: LancePoquer): boolean => l.tipo === 'pagar'
const passa = (l: LancePoquer): boolean => l.tipo === 'passar'
const aumentaPara = (para: number) => (l: LancePoquer): boolean => l.tipo === 'aumentar' && l.para === para
const tipos = (e: EstadoPoquer): string[] => [...new Set(poquer.lancesValidos(e, e.vezDe).map((l) => l.tipo))]

/** A primeira mão, com o total de fichas de cada um contado a partir do botão. */
function comTotais(totais: readonly number[]): EstadoPoquer {
  const e = poquer.comecar(totais.length, 7)
  return {
    ...e,
    jogadores: e.jogadores.map((j, l) => ({ ...j, fichas: totais[(l - e.botao + totais.length) % totais.length] - j.naMao })),
  }
}
const andar = (e: EstadoPoquer): EstadoPoquer => poquer.relogio?.acabou(e) ?? e

describe('a mão', () => {
  it('reconhece as dez mãos, o ás alto e baixo e o desempate pela carta que sobra', () => {
    expect(DA_MAIOR_PARA_A_MENOR.map(([, cartas]) => forca(cartas).nome)).toEqual(DA_MAIOR_PARA_A_MENOR.map(([nome]) => nome))
    const valores = DA_MAIOR_PARA_A_MENOR.map(([, cartas]) => forca(cartas).valor)
    expect(valores).toEqual([...new Set(valores)].sort((a, b) => b - a))
    // Iguais em tudo que conta: empate.
    expect(forca('eA oK c9 p8 o7 e3 c2').valor).toBe(forca('oA eK p9 c8 e7 o4 p2').valor)
    // A mesa inteira ganha das cartas da mão.
    expect(new Set(forca('eA oK cQ pJ o10 e2 c2').cartas)).toEqual(new Set(mao('eA oK cQ pJ o10')))

    // A tabela "Qual mão ganha" da mesa diz a verdade: as dez, cada exemplo é a mão que promete, e cada uma ganha da de baixo.
    const daTabela = MAOS_DE_EXEMPLO.map(({ nome, cartas }) => ({ nome, forca: forcaDaMao(cartas) }))
    expect(daTabela.map(({ forca: { nome } }) => nome)).toEqual([...NOMES_DAS_MAOS].reverse())
    expect(daTabela.map(({ nome }) => nome)).toEqual([...NOMES_DAS_MAOS].reverse())
    expect(daTabela.every(({ forca: { valor } }, i) => i === 0 || valor < daTabela[i - 1].forca.valor)).toBe(true)
  })
})

describe('os potes', () => {
  it('50, 120 e 120: um pote de 150 para os três e um de 140 para dois', () => {
    expect(potesDe([50, 120, 120], [true, true, true])).toEqual({ sobra: null, potes: [{ valor: 150, lugares: [0, 1, 2] }, { valor: 140, lugares: [1, 2] }] })
    let e = comTotais([50, 120, 120])
    e = lance(e, aumentaPara(50))
    e = lance(e, aumentaPara(120))
    e = lance(e, paga)
    expect(e.fase).toBe('virando')
    expect(poquer.visaoDoLugar(e, null).potes.map((p) => p.valor)).toEqual([150, 140])
    // As mãos abrem, e a mesa só ganha cartas quando o relógio manda: uma rua por vez.
    const cartasNaMesa = [e.mesa.length]
    while (e.fase === 'virando') cartasNaMesa.push((e = andar(e)).mesa.length)
    expect(cartasNaMesa).toEqual([0, 3, 4, 5, 5])
    expect(e.pagos.map((p) => p.valor)).toEqual([150, 140])
  })

  it('quem largou paga e não disputa, a sobra volta e a ficha que não divide vai à esquerda do botão', () => {
    expect(potesDe([100, 40, 100, 300], [true, false, true, true])).toEqual({ sobra: { lugar: 3, valor: 200 }, potes: [{ valor: 340, lugares: [0, 2, 3] }] })
    expect(dividirOPote(25, [0, 2], 0, 3)).toEqual(new Map([[2, 15], [0, 10]]))
    expect(dividirOPote(100, [0, 1, 2], 2, 3)).toEqual(new Map([[0, 35], [1, 35], [2, 30]]))
  })
})

describe('a vez e o aumento', () => {
  it('tudo menor que o aumento mínimo não reabre para quem já agiu; um cheio reabre', () => {
    const ate = (total: number): EstadoPoquer => {
      let e = comTotais([2000, 2000, total])
      e = lance(e, aumentaPara(100))
      e = lance(e, paga)
      return lance(e, aumentaPara(total))
    }
    expect(tipos(ate(140))).toEqual(['desistir', 'pagar'])
    expect(tipos(ate(180))).toEqual(['desistir', 'pagar', 'aumentar'])
  })

  it('vários tudos curtos que somam um aumento cheio reabrem', () => {
    // Quatro na mesa: o botão, a cega menor, a cega maior e quem fala primeiro.
    let e = comTotais([140, 190, 2000, 2000])
    e = lance(e, aumentaPara(100))
    e = lance(e, aumentaPara(140))
    e = lance(e, aumentaPara(190))
    e = lance(e, paga)
    expect(tipos(e)).toEqual(['desistir', 'pagar', 'aumentar'])
  })

  it('a dois, o botão paga a cega menor, fala primeiro antes das cartas da mesa e por último depois', () => {
    let e = comTotais([2000, 2000])
    const outro = 1 - e.botao
    expect([e.jogadores[e.botao].naRua, e.jogadores[outro].naRua, e.vezDe]).toEqual([10, 20, e.botao])
    e = lance(e, paga)
    // A cega maior ainda pode aumentar.
    expect([e.vezDe, tipos(e)]).toEqual([outro, ['passar', 'aumentar']])
    e = lance(e, passa)
    expect([e.mesa.length, e.vezDe]).toEqual([3, outro])
  })

  it('o tempo acaba: passa quem pode passar, larga quem tem o que pagar; e o clique da decisão velha não vale', () => {
    let e = comTotais([2000, 2000, 2000])
    const velho = poquer.lancesValidos(e, e.vezDe)[1]
    const primeiro = e.vezDe
    e = andar(e)
    expect(e.jogadores[primeiro].situacao).toBe('largou')
    e = lance(e, paga)
    const daCegaMaior = e.vezDe
    expect(poquer.jogar(e, daCegaMaior, velho).ok).toBe(false)
    e = andar(e)
    expect([e.jogadores[daCegaMaior].situacao, e.mesa.length]).toEqual(['joga', 3])
  })
})

it('em 2.000 mãos sorteadas nenhuma ficha e nenhuma carta some, e todo torneio acaba com uma colocação para cada um', () => {
  let maos = 0
  for (let semente = 1; maos < 2000; semente += 1) {
    let acaso = sorteioDaSemente(semente)
    const sorteia = (n: number): number => {
      const { lugar, sorteio } = sortearLugar(n, acaso)
      acaso = sorteio
      return lugar
    }
    const lugares = 2 + (semente % 8)
    let e = poquer.comecar(lugares, semente, { pilha: semente % 3, ritmo: semente % 3 })
    const fichas = somaDasFichas(e)
    for (let passo = 0; poquer.vez(e) !== null; passo += 1) {
      if (passo > 20_000) throw new Error(`a partida ${semente} não anda`)
      const lugar = e.vezDe
      const lances = poquer.lancesValidos(e, lugar)
      if (e.fase === 'apostando' && (lances.length === 0 || lances.length > 60)) throw new Error(`${lances.length} lances na partida ${semente}`)
      // Um em 400 sai da mesa; metade das apostas é passar, pagar ou largar, para a mão chegar ao fim.
      if (sorteia(400) === 0) e = poquer.desistir(e, sorteia(lugares))
      else if (lances.length === 0 || sorteia(40) === 0) e = andar(e)
      else {
        const resposta = poquer.jogar(e, lugar, lances[sorteia(sorteia(2) === 0 ? Math.min(2, lances.length) : lances.length)])
        if (!resposta.ok) throw new Error(resposta.motivo)
        e = resposta.estado
      }
      if (somaDasFichas(e) !== fichas) throw new Error(`a partida ${semente} tinha ${fichas} e ficou com ${somaDasFichas(e)}`)
      if (e.jogadores.some((j) => j.fichas < 0 || j.fichas % 5 !== 0)) throw new Error(`pilha quebrada na partida ${semente}`)
      if (new Set(cartasDoPoquer(e)).size !== 52 || cartasDoPoquer(e).length !== 52) throw new Error(`o baralho da partida ${semente} não tem 52 cartas`)
    }
    expect([...(poquer.resultado(e)?.pontos ?? [])].sort((a, b) => a - b)).toEqual(Array.from({ length: lugares }, (_, i) => i + 1))
    maos += e.mao
  }
})
