import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { MaterialDosEspelhos } from '../tipos'

/**
 * OS SONS DOS ESPELHOS (28/11), sintetizados no mesmo Web Audio dos outros
 * puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   gira    o espelho vira no pino: um estalo de catraca e o tinido do metal
 *   move    o espelho sai de uma laje e assenta em outra: pedra raspando
 *   preso   a casa ocupada ou a borda: um toque surdo, sem eco
 *   acende  um olho de cristal acende: um sino de vidro, agudo e curto
 *   acerto  todos os olhos acesos: o zumbido da luz cresce e um acorde claro
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`). Não toca antes de um
 * gesto destravar o áudio, e o mesmo som não repete em rajada.
 */
export type SomDosEspelhos = 'gira' | 'move' | 'preso' | 'acende' | 'acerto'

const MOVE: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.02, duracao: 0.12, pico: 0.045, filtro: { tipo: 'bandpass', hz: 520, q: 0.8 } },
  { fonte: 'osc', forma: 'sine', hzIni: 150, hzFim: 90, inicio: 0.1, ataque: 0.002, duracao: 0.08, pico: 0.06 },
]

const PRESO: readonly Voz[] = [{ fonte: 'osc', forma: 'sine', hzIni: 140, hzFim: 100, inicio: 0, ataque: 0.002, duracao: 0.06, pico: 0.055 }]

const ACENDE: readonly Voz[] = [
  { fonte: 'osc', forma: 'sine', hzIni: 1567.98, inicio: 0, ataque: 0.004, duracao: 0.5, pico: 0.018 },
  { fonte: 'osc', forma: 'sine', hzIni: 2349.32, inicio: 0.02, ataque: 0.004, duracao: 0.38, pico: 0.009 },
  { fonte: 'osc', forma: 'triangle', hzIni: 3135.96, inicio: 0.03, ataque: 0.002, duracao: 0.2, pico: 0.004, filtro: { tipo: 'lowpass', hz: 5200 } },
]

const ACORDE: readonly Voz[] = [
  { fonte: 'osc', forma: 'sawtooth', hzIni: 110, hzFim: 220, inicio: 0, ataque: 0.3, duracao: 0.7, pico: 0.012, filtro: { tipo: 'lowpass', hz: 700 } },
  { fonte: 'osc', forma: 'sine', hzIni: 392, inicio: 0.32, ataque: 0.02, duracao: 1.5, pico: 0.04 },
  { fonte: 'osc', forma: 'sine', hzIni: 493.88, inicio: 0.4, ataque: 0.02, duracao: 1.4, pico: 0.03 },
  { fonte: 'osc', forma: 'sine', hzIni: 587.33, inicio: 0.48, ataque: 0.02, duracao: 1.3, pico: 0.026 },
  { fonte: 'osc', forma: 'triangle', hzIni: 1174.66, inicio: 0.56, ataque: 0.02, duracao: 1.1, pico: 0.007, filtro: { tipo: 'lowpass', hz: 3200 } },
]

export const RECEITAS_DOS_ESPELHOS: Readonly<Record<MaterialDosEspelhos, Readonly<Record<SomDosEspelhos, readonly Voz[]>>>> = {
  bronze: {
    gira: [
      { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.018, pico: 0.05, filtro: { tipo: 'bandpass', hz: 2200, q: 2.5 } },
      { fonte: 'osc', forma: 'triangle', hzIni: 880, inicio: 0.004, ataque: 0.001, duracao: 0.12, pico: 0.008 },
      { fonte: 'ruido', inicio: 0.032, ataque: 0.001, duracao: 0.016, pico: 0.035, filtro: { tipo: 'bandpass', hz: 1700, q: 2.5 } },
    ],
    move: MOVE,
    preso: PRESO,
    acende: ACENDE,
    acerto: ACORDE,
  },
  prata: {
    gira: [
      { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.014, pico: 0.045, filtro: { tipo: 'bandpass', hz: 3400, q: 3 } },
      { fonte: 'osc', forma: 'triangle', hzIni: 1480, inicio: 0.003, ataque: 0.001, duracao: 0.14, pico: 0.007 },
      { fonte: 'ruido', inicio: 0.028, ataque: 0.001, duracao: 0.014, pico: 0.03, filtro: { tipo: 'bandpass', hz: 2800, q: 3 } },
    ],
    move: MOVE,
    preso: PRESO,
    acende: ACENDE,
    acerto: ACORDE,
  },
}

/** O mesmo som não repete antes disto (a rede repetindo a vista, dois jogadores no mesmo instante). */
const INTERVALO_MS = 60
const ultimoToque = new Map<string, number>()

/** Toca um som do tabuleiro agora. Devolve se tocou. */
export function tocarSomDosEspelhos(id: SomDosEspelhos, material: MaterialDosEspelhos): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DOS_ESPELHOS[material][id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
