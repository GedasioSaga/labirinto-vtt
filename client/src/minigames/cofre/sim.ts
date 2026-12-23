/**
 * O COFRE QUE ABRE (23/12/2026): não é um jogo de destreza. Quem pôs senha já conferiu a senha no mestre; quem não pôs
 * abre na hora. Aqui só anda o relógio da porta girando, no mesmo contrato do baú (`JogoDeAbrir`), para o cofre ter a
 * mesma tela, a mesma armadilha e o mesmo cartão do que tinha dentro. Pura e determinística.
 */
import { DT, type Dificuldade, type Entrada, type Evento, type Fim } from '../abrir/tipos'

export interface Estado {
  t: number
  fim: Fim | null
  /** Quando a porta começou a girar, em s. */
  tFim: number
  ev: Evento[]
}

/** A roda gira e a porta abre, em s. */
export const ABRIR_S = 0.8

export function criar(_semente: string, _dif: Dificuldade): Estado {
  return { t: 0, fim: null, tFim: 0, ev: [] }
}

/** Abre no primeiro passo; depois só o relógio anda, para a porta e a luz. */
export function passo(e: Estado, _entrada: Readonly<Entrada>): Fim | null {
  e.ev = []
  e.t += DT
  if (e.fim === null) {
    e.fim = 'abriu'
    e.tFim = e.t
    e.ev.push({ nome: 'abriu' })
  }
  return e.fim
}

export const eventos = (e: Readonly<Estado>): readonly Evento[] => e.ev
export const tempo = (e: Readonly<Estado>): number => e.t
export const fim = (e: Readonly<Estado>): Fim | null => e.fim
export const progresso = (e: Readonly<Estado>): number => (e.fim === null ? 0 : 1)

/** 0..1 da porta: 0 fechada, 1 aberta. */
export function abertura(e: Readonly<Estado>): number {
  return e.fim === null ? 0 : Math.min(1, Math.max(0, (e.t - e.tFim) / ABRIR_S))
}

export const amostra = (e: Readonly<Estado>): Readonly<Record<string, number>> => ({ abertura: abertura(e) })
