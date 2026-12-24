/**
 * O robô que completa a mesa do Blackjack. Sabe a estratégia básica (a tabela que diz o melhor lance contra a carta
 * aberta da banca), e em uma de cada dez decisões faz outra coisa, como gente. Só lê a visão do lugar dele.
 */

import type { RoboDoJogo } from './contrato.ts'
import { pontosDaMao, valorNoBlackjack } from './pontosDoBlackjack.ts'
import type { LanceBlackjack, MaoBlackjack, VisaoBlackjack } from './blackjack.ts'

/** Reagir ao que apareceu na mesa: ninguém joga em zero. */
const REACAO_MS = 250
/** Ver as cartas chegarem antes de pensar. */
const CARTAS_CHEGANDO_MS = 900
const PENSAR_MIN_MS = 500
const PENSAR_MAX_MS = 1900
export const ERRO_DE_GENTE = 0.1

type Jogada = 'pedir' | 'parar' | 'dobrar' | 'dividir' | 'render'

/** O que tentar, na ordem: se a mesa não deixa o primeiro, vale o seguinte. */
function pares(valor: number, banca: number): boolean {
  switch (valor) {
    case 11:
    case 8:
      return true
    case 9:
      return banca !== 7 && banca < 10
    case 7:
    case 3:
    case 2:
      return banca <= 7
    case 6:
      return banca <= 6
    case 4:
      return banca === 5 || banca === 6
    default:
      return false
  }
}

function comAsAlto(total: number, banca: number): Jogada[] {
  if (total >= 19) return ['parar']
  if (total === 18) {
    if (banca >= 3 && banca <= 6) return ['dobrar', 'parar']
    return banca <= 8 ? ['parar'] : ['pedir']
  }
  const desde = total === 17 ? 3 : total >= 15 ? 4 : 5
  return banca >= desde && banca <= 6 ? ['dobrar', 'pedir'] : ['pedir']
}

function semAsAlto(total: number, banca: number): Jogada[] {
  if (total >= 17) return ['parar']
  if (total === 16 && banca >= 9) return ['render', 'pedir']
  if (total === 15 && banca === 10) return ['render', 'pedir']
  if (total >= 13) return banca <= 6 ? ['parar'] : ['pedir']
  if (total === 12) return banca >= 4 && banca <= 6 ? ['parar'] : ['pedir']
  if (total === 11) return banca <= 10 ? ['dobrar', 'pedir'] : ['pedir']
  if (total === 10) return banca <= 9 ? ['dobrar', 'pedir'] : ['pedir']
  if (total === 9) return banca >= 3 && banca <= 6 ? ['dobrar', 'pedir'] : ['pedir']
  return ['pedir']
}

/** O melhor lance da estratégia básica contra a carta aberta da banca (o ás dela conta 11). */
export function estrategiaBasica(mao: Pick<MaoBlackjack, 'cartas'>, banca: number): Jogada[] {
  const [primeira, segunda] = mao.cartas
  const { total, mole } = pontosDaMao(mao.cartas)
  const resto = mole ? comAsAlto(total, banca) : semAsAlto(total, banca)
  const ehPar = mao.cartas.length === 2 && primeira !== undefined && segunda !== undefined && valorNoBlackjack(primeira) === valorNoBlackjack(segunda)
  return ehPar && pares(valorNoBlackjack(primeira), banca) ? ['dividir', ...resto] : resto
}

/** Quanto apostar: quase sempre pouco, às vezes mais, e nunca além do que a mesa aceita. */
function aposta(lances: readonly LanceBlackjack[], acaso: () => number): number {
  const valores = [10, 20, 20, 30, 50, 50, 100]
  const quer = valores[Math.floor(acaso() * valores.length)] ?? 10
  const cabem = lances.flatMap((l, i) => (l.tipo === 'apostar' && l.valor <= quer ? [i] : []))
  return cabem.at(-1) ?? 0
}

export function escolherNoBlackjack(visao: VisaoBlackjack, lances: readonly LanceBlackjack[], acaso: () => number, erro = ERRO_DE_GENTE): number {
  const onde = (tipo: LanceBlackjack['tipo']): number => lances.findIndex((l) => l.tipo === tipo)
  if (visao.fase === 'apostas') return aposta(lances, acaso)
  if (visao.fase === 'seguro') {
    const faz = acaso() < erro
    return Math.max(0, lances.findIndex((l) => l.tipo === 'seguro' && l.faz === faz))
  }
  const mao = visao.vez === null ? undefined : visao.jogadores[visao.vez.lugar]?.maos[visao.vez.mao]
  const aberta = visao.banca[0]
  if (mao === undefined || aberta === undefined || aberta === null) return 0
  const [melhor] = estrategiaBasica(mao, valorNoBlackjack(aberta)).filter((j) => onde(j) >= 0)
  const certo = melhor === undefined ? onde('parar') : onde(melhor)
  if (acaso() >= erro) return Math.max(0, certo)
  // O engano de gente é pedir ou parar na hora errada; com 19 ou mais ninguém pede.
  const { total } = pontosDaMao(mao.cartas)
  const troca = lances[certo]?.tipo === 'parar' && total < 19 ? onde('pedir') : onde('parar')
  return Math.max(0, troca)
}

export const roboDoBlackjack: RoboDoJogo<LanceBlackjack, VisaoBlackjack> = {
  espera(visao, acaso) {
    const pensar = PENSAR_MIN_MS + acaso() * (PENSAR_MAX_MS - PENSAR_MIN_MS)
    return Math.round(REACAO_MS + CARTAS_CHEGANDO_MS + (visao.fase === 'jogando' ? pensar : pensar / 2))
  },
  escolher: (visao, lances, acaso) => escolherNoBlackjack(visao, lances, acaso),
}
