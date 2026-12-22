import type { PassagemDoPeriodo } from '../regras/luz/passagem'
import type { MapData } from '../types/map'

/**
 * A TROCA DE PERÍODO EM CURSO (22/12/2026, item 12): quando o mestre troca o período, a luz passa aos poucos na tela dele e
 * na dos jogadores. Estado do programa aberto: não vai ao disco. NEUTRO até a frente A2 encher: nunca há passagem.
 */

/** Liga a vigia da troca de período; devolve quem a desliga. */
export function vigiarPassagemDaLuz(): () => void {
  return () => undefined
}

/** A passagem em curso nesta cena; `null` = nenhuma (a cena interior e a de período fixo não passam por ela). */
export function passagemDaCena(_map: MapData): PassagemDoPeriodo | null {
  return null
}
