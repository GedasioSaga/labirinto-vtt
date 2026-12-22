import type { Container, Ticker } from 'pixi.js'

/**
 * AS ÁREAS PRESAS ÀS FICHAS no editor (22/12/2026, item 32): as casas da aura de cada ficha, por cima dos rastros e
 * embaixo da gente. Assina a store sozinha e sai do relógio em `destruir`. VAZIA até a frente G encher: nada se desenha.
 */
export interface ContextoDasAreasNoMapa {
  /** A faixa `areasPresasDoMapa` (`lib/camadas/ordem.ts`). */
  readonly camada: Container
  readonly ticker: Pick<Ticker, 'add' | 'remove'>
  /** O zoom de agora: a linha da área tem grossura de tela. */
  readonly escala: () => number
  /** Para o e2e: quantas áreas e quantas casas estão na tela. */
  readonly aoDesenhar?: (areas: number, casas: number) => void
}

export function criarAreasNoMapa(_ctx: ContextoDasAreasNoMapa): { destruir: () => void } {
  return { destruir: () => undefined }
}
