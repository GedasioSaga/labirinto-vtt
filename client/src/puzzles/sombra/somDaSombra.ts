import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { MaterialDaSombra } from '../tipos'

/**
 * OS SONS DA SOMBRA PROJETADA (28/11), sintetizados no mesmo Web Audio dos
 * outros puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   gira    o recorte vira no pino: um estalo de catraca (madeira seca ou ferro)
 *   corre   o pé do recorte corre no sulco e assenta na marca
 *   luz     o lampião anda: a alça de ferro balança e o vidro tine de leve
 *   ponta   o fim do trilho: um toque surdo, sem eco
 *   acerto  a figura fecha: a chama sobe (um sopro) e um acorde grave e quente
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`). Não toca antes de um
 * gesto destravar o áudio, e o mesmo som não repete em rajada.
 */
export type SomDaSombra = 'gira' | 'corre' | 'luz' | 'ponta' | 'acerto'

const ACORDE: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.12, duracao: 0.5, pico: 0.05, filtro: { tipo: 'lowpass', hz: 900 } },
  { fonte: 'osc', forma: 'sine', hzIni: 146.83, inicio: 0.18, ataque: 0.02, duracao: 1.4, pico: 0.05 },
  { fonte: 'osc', forma: 'sine', hzIni: 220, inicio: 0.26, ataque: 0.02, duracao: 1.3, pico: 0.035 },
  { fonte: 'osc', forma: 'sine', hzIni: 293.66, inicio: 0.34, ataque: 0.02, duracao: 1.2, pico: 0.028 },
  { fonte: 'osc', forma: 'triangle', hzIni: 587.33, inicio: 0.42, ataque: 0.02, duracao: 1.0, pico: 0.008, filtro: { tipo: 'lowpass', hz: 2400 } },
]

const LUZ: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.01, duracao: 0.1, pico: 0.03, filtro: { tipo: 'bandpass', hz: 900, q: 1.2 } },
  { fonte: 'osc', forma: 'triangle', hzIni: 1760, inicio: 0.05, ataque: 0.002, duracao: 0.22, pico: 0.006 },
  { fonte: 'osc', forma: 'triangle', hzIni: 2349, inicio: 0.09, ataque: 0.002, duracao: 0.18, pico: 0.004 },
  { fonte: 'osc', forma: 'sine', hzIni: 180, hzFim: 120, inicio: 0.1, ataque: 0.002, duracao: 0.06, pico: 0.04 },
]

export const RECEITAS_DA_SOMBRA: Readonly<Record<MaterialDaSombra, Readonly<Record<SomDaSombra, readonly Voz[]>>>> = {
  madeira: {
    gira: [
      { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.02, pico: 0.06, filtro: { tipo: 'bandpass', hz: 1400, q: 2 } },
      { fonte: 'ruido', inicio: 0.035, ataque: 0.001, duracao: 0.018, pico: 0.045, filtro: { tipo: 'bandpass', hz: 1100, q: 2 } },
      { fonte: 'osc', forma: 'sine', hzIni: 240, hzFim: 160, inicio: 0.04, ataque: 0.002, duracao: 0.05, pico: 0.04 },
    ],
    corre: [
      { fonte: 'ruido', inicio: 0, ataque: 0.02, duracao: 0.1, pico: 0.04, filtro: { tipo: 'bandpass', hz: 600, q: 0.9 } },
      { fonte: 'osc', forma: 'sine', hzIni: 160, hzFim: 95, inicio: 0.09, ataque: 0.002, duracao: 0.07, pico: 0.06 },
    ],
    luz: LUZ,
    ponta: [{ fonte: 'osc', forma: 'sine', hzIni: 130, hzFim: 95, inicio: 0, ataque: 0.002, duracao: 0.06, pico: 0.06 }],
    acerto: ACORDE,
  },
  ferro: {
    gira: [
      { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.015, pico: 0.05, filtro: { tipo: 'bandpass', hz: 3200, q: 3 } },
      { fonte: 'osc', forma: 'triangle', hzIni: 1240, inicio: 0.002, ataque: 0.001, duracao: 0.08, pico: 0.008 },
      { fonte: 'ruido', inicio: 0.03, ataque: 0.001, duracao: 0.015, pico: 0.04, filtro: { tipo: 'bandpass', hz: 2600, q: 3 } },
    ],
    corre: [
      { fonte: 'ruido', inicio: 0, ataque: 0.015, duracao: 0.1, pico: 0.03, filtro: { tipo: 'bandpass', hz: 2000, q: 2 } },
      { fonte: 'osc', forma: 'sine', hzIni: 200, hzFim: 130, inicio: 0.09, ataque: 0.002, duracao: 0.06, pico: 0.05 },
    ],
    luz: LUZ,
    ponta: [
      { fonte: 'osc', forma: 'sine', hzIni: 170, hzFim: 130, inicio: 0, ataque: 0.002, duracao: 0.05, pico: 0.05 },
      { fonte: 'osc', forma: 'triangle', hzIni: 900, inicio: 0, ataque: 0.002, duracao: 0.06, pico: 0.005 },
    ],
    acerto: ACORDE,
  },
}

/** O mesmo som não repete antes disto (a rede repetindo a vista, dois jogadores no mesmo instante). */
const INTERVALO_MS = 60
const ultimoToque = new Map<string, number>()

/** Toca um som da bancada agora. Devolve se tocou. */
export function tocarSomDaSombra(id: SomDaSombra, material: MaterialDaSombra): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DA_SOMBRA[material][id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
