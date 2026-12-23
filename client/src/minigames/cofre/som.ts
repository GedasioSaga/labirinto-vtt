/** SOM DO COFRE: os ferrolhos correm, a dobradiça pesada range e dois sinos. WebAudio com as peças do baú (`abrir/som.ts`). */
import { mtof, rajada, tom } from '../abrir/som'
import type { Evento, PassoDaSequencia } from '../abrir/tipos'

/** O ganho do baú: as mesmas peças, no mesmo volume. */
export const GANHO = 1.7

function abriu(ctx: BaseAudioContext, out: AudioNode, t: number): void {
  // Os ferrolhos saindo da moldura, um de cada vez.
  for (const [atraso, f] of [[0, 1500], [0.09, 1250], [0.18, 1000]] as const) {
    rajada(ctx, out, 'bandpass', f, 2.5, t + atraso, 0.7, 0.001, 0.05)
    tom(ctx, out, 'triangle', f / 5, t + atraso + 0.004, 0.2, 0.002, 0.09, 1800)
  }
  // A porta de ferro: um grave que cede e a dobradiça.
  const grave = tom(ctx, out, 'sine', 92, t + 0.26, 0.24, 0.03, 0.4)
  grave.frequency.setValueAtTime(92, t + 0.26)
  grave.frequency.exponentialRampToValueAtTime(58, t + 0.66)
  const range = tom(ctx, out, 'sawtooth', 96, t + 0.28, 0.14, 0.06, 0.42, 900)
  range.frequency.setValueAtTime(96, t + 0.28)
  range.frequency.exponentialRampToValueAtTime(150, t + 0.5)
  range.frequency.exponentialRampToValueAtTime(108, t + 0.74)
  ;[76, 83].forEach((nota, i) => tom(ctx, out, 'sine', mtof(nota), t + 0.62 + i * 0.09, 0.2, 0.004, 0.55))
}

export function tocar(ctx: BaseAudioContext, out: AudioNode, ev: Evento, t: number): void {
  if (ev.nome === 'abriu') abriu(ctx, out, t)
}

export const SEQUENCIA: readonly PassoDaSequencia[] = [[0.2, { nome: 'abriu' }]]
export const DURACAO_SEQUENCIA = 2
