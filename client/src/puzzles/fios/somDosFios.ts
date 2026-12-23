import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { MaterialDosFios } from '../tipos'

/**
 * OS SONS DOS FIOS (28/11), sintetizados no mesmo Web Audio dos outros
 * puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   gira    a peça vira no soquete: o estalo da baquelite e o tinido do metal
 *   puxa    o fio passa por um ilhós: o pano do isolante raspando no latão
 *   preso   a casa de outro fio, a borda ou a peça fixa: um toque surdo
 *   liga    um circuito fecha: o clique do relé e o zumbido curto da corrente
 *   curto   duas cores se encontram: o estalo seco e o chiado da faísca
 *   acerto  tudo ligado: o zumbido cresce no painel e um acorde claro
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`). Não toca antes de um
 * gesto destravar o áudio, e o mesmo som não repete em rajada.
 */
export type SomDosFios = 'gira' | 'puxa' | 'preso' | 'liga' | 'curto' | 'acerto'

const PUXA: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.012, duracao: 0.09, pico: 0.03, filtro: { tipo: 'bandpass', hz: 1400, q: 1.2 } },
  { fonte: 'ruido', inicio: 0.03, ataque: 0.01, duracao: 0.07, pico: 0.02, filtro: { tipo: 'bandpass', hz: 2600, q: 1.6 } },
]

const PRESO: readonly Voz[] = [{ fonte: 'osc', forma: 'sine', hzIni: 150, hzFim: 104, inicio: 0, ataque: 0.002, duracao: 0.06, pico: 0.055 }]

const LIGA: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.014, pico: 0.05, filtro: { tipo: 'highpass', hz: 2400 } },
  { fonte: 'osc', forma: 'sawtooth', hzIni: 120, inicio: 0.01, ataque: 0.02, duracao: 0.26, pico: 0.012, filtro: { tipo: 'lowpass', hz: 900 } },
  { fonte: 'osc', forma: 'sine', hzIni: 1318.51, inicio: 0.03, ataque: 0.004, duracao: 0.32, pico: 0.014 },
]

const CURTO: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.07, filtro: { tipo: 'highpass', hz: 3200 } },
  { fonte: 'ruido', inicio: 0.035, ataque: 0.001, duracao: 0.02, pico: 0.04, filtro: { tipo: 'highpass', hz: 4200 } },
  { fonte: 'osc', forma: 'square', hzIni: 60, inicio: 0, ataque: 0.004, duracao: 0.22, pico: 0.016, filtro: { tipo: 'lowpass', hz: 600 } },
  { fonte: 'ruido', inicio: 0.06, ataque: 0.01, duracao: 0.16, pico: 0.018, filtro: { tipo: 'bandpass', hz: 5200, q: 0.9 } },
]

const ACORDE: readonly Voz[] = [
  { fonte: 'osc', forma: 'sawtooth', hzIni: 60, hzFim: 120, inicio: 0, ataque: 0.32, duracao: 0.7, pico: 0.014, filtro: { tipo: 'lowpass', hz: 640 } },
  { fonte: 'ruido', inicio: 0.3, ataque: 0.001, duracao: 0.018, pico: 0.05, filtro: { tipo: 'highpass', hz: 2600 } },
  { fonte: 'osc', forma: 'sine', hzIni: 349.23, inicio: 0.34, ataque: 0.02, duracao: 1.5, pico: 0.04 },
  { fonte: 'osc', forma: 'sine', hzIni: 440, inicio: 0.42, ataque: 0.02, duracao: 1.4, pico: 0.03 },
  { fonte: 'osc', forma: 'sine', hzIni: 523.25, inicio: 0.5, ataque: 0.02, duracao: 1.3, pico: 0.026 },
  { fonte: 'osc', forma: 'triangle', hzIni: 1046.5, inicio: 0.58, ataque: 0.02, duracao: 1.1, pico: 0.007, filtro: { tipo: 'lowpass', hz: 3200 } },
]

export const RECEITAS_DOS_FIOS: Readonly<Record<MaterialDosFios, Readonly<Record<SomDosFios, readonly Voz[]>>>> = {
  latao: {
    gira: [
      { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.016, pico: 0.05, filtro: { tipo: 'bandpass', hz: 1900, q: 2.5 } },
      { fonte: 'osc', forma: 'triangle', hzIni: 760, inicio: 0.004, ataque: 0.001, duracao: 0.11, pico: 0.008 },
      { fonte: 'ruido', inicio: 0.03, ataque: 0.001, duracao: 0.014, pico: 0.03, filtro: { tipo: 'bandpass', hz: 1500, q: 2.5 } },
    ],
    puxa: PUXA,
    preso: PRESO,
    liga: LIGA,
    curto: CURTO,
    acerto: ACORDE,
  },
  ferro: {
    gira: [
      { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.014, pico: 0.055, filtro: { tipo: 'bandpass', hz: 1200, q: 2 } },
      { fonte: 'osc', forma: 'square', hzIni: 330, hzFim: 300, inicio: 0.003, ataque: 0.001, duracao: 0.07, pico: 0.006, filtro: { tipo: 'lowpass', hz: 1800 } },
      { fonte: 'ruido', inicio: 0.026, ataque: 0.001, duracao: 0.014, pico: 0.035, filtro: { tipo: 'bandpass', hz: 950, q: 2 } },
    ],
    puxa: PUXA,
    preso: PRESO,
    liga: LIGA,
    curto: CURTO,
    acerto: ACORDE,
  },
}

/** O mesmo som não repete antes disto (a rede repetindo a vista, dois jogadores no mesmo instante). */
const INTERVALO_MS = 60
const ultimoToque = new Map<string, number>()

/** Toca um som do painel agora. Devolve se tocou. */
export function tocarSomDosFios(id: SomDosFios, material: MaterialDosFios): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DOS_FIOS[material][id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
