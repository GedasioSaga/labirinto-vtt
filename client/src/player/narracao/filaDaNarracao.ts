import type { AjustesDaNarracao } from '../../regras/narracao'

/**
 * A FILA DA NARRAÇÃO (26/12/2026): as frases do Narrador que chegaram ao vivo e ainda não subiram, ou estão na tela (a
 * primeira). Uma de cada vez. Quem volta da queda começa com ela vazia: o que perdeu está no chat.
 */
export interface NarracaoNaFila {
  /** O id da linha do chat. */
  id: string
  texto: string
  /** Veio por sussurro: só ela lê, e a tela diz isso. */
  soParaEla?: true
  tela: AjustesDaNarracao
  /** No relógio desta página. */
  recebidaEm: number
  /** Já apareceu uma vez: o mestre foi avisado e o som já tocou. */
  subiu?: true
}

export const FILA_MAX = 12

/** Tela coberta ou aba escondida por este tempo: a frase envelheceu, e sobe só o que chegou depois. */
export const VENCE_EM_MS = 30_000

/** Entra no fim. Fila cheia: sai a mais velha das que esperam, nunca a que está na tela. */
export function comNarracao(fila: readonly NarracaoNaFila[], nova: NarracaoNaFila): readonly NarracaoNaFila[] {
  if (fila.some((uma) => uma.id === nova.id)) return fila
  const junto = [...fila, nova]
  return junto.length <= FILA_MAX ? junto : [junto[0], ...junto.slice(2)]
}

export function semNarracao(fila: readonly NarracaoNaFila[], id: string): readonly NarracaoNaFila[] {
  return fila.some((uma) => uma.id === id) ? fila.filter((uma) => uma.id !== id) : fila
}

/** `cobertaDesde` = quando a tela deixou de poder mostrar (`null` = pode). Esperar a vez não envelhece frase nenhuma. */
export function semVencidas(fila: readonly NarracaoNaFila[], cobertaDesde: number | null, agora: number): readonly NarracaoNaFila[] {
  if (cobertaDesde === null) return fila
  const ficam = fila.filter((uma) => agora - Math.max(uma.recebidaEm, cobertaDesde) < VENCE_EM_MS)
  return ficam.length === fila.length ? fila : ficam
}
