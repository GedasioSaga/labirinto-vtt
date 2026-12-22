/** A HORA DA SESSÃO (22/12/2026, item 44): o que o calendário muda na aventura. Pura. A frente H preenche. */
import type { Adventure } from '../../lib/adventure'
import type { HoraDoSol } from './tipos'

/** A aventura com o calendário de fábrica, se ela não tem um. NEUTRO até a frente H ligar: devolve a mesma aventura. */
export function ligarCalendarioNoVisual(adventure: Adventure): Adventure {
  return adventure
}

/** A hora da agenda como o céu a lê. `null` = sem calendário, ou ele não manda na luz. NEUTRO até a frente H ligar. */
export function horaDoSolDaAventura(_adventure: Adventure | null): HoraDoSol | null {
  return null
}

/** A hora mudou o bastante para a tela mudar? NEUTRO até a frente H ligar. */
export function mudouOCeu(_antes: Adventure | null, _depois: Adventure | null): boolean {
  return false
}
