import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DO LOCK PICK (docs/design/fechaduras/PLANO.md, tipo 1), sintetizados
 * no mesmo Web Audio dos puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   ponto      o pino chegou no ponto: um estalo pequeno e claro (é o aviso para soltar)
 *   travou     o pino assentou: um clique mais cheio, de metal em madeira
 *   escorregou passou do ponto: a gazua raspa e o pino cai
 *   abriu      o cilindro gira e o trinco recolhe
 *   falhou     o lock pick entortou: um baque surdo
 *
 * Medidos offline em docs/design/fechaduras/lockpick/gerar-provas.mts (LUFS,
 * pico, cliques; o .wav fica nas provas). Respeita o mudo e o volume da mesa.
 */
export type SomDoLockPick = 'ponto' | 'travou' | 'escorregou' | 'abriu' | 'falhou'

/** O ganho de todas as vozes, acertado pela medida (LUFS e pico da gravação em gerar-provas.mts). */
const GANHO = 1.6

const BRUTAS: Readonly<Record<SomDoLockPick, readonly Voz[]>> = {
  ponto: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.024, pico: 0.5, filtro: { tipo: 'bandpass', hz: 3400, q: 6 } },
    { fonte: 'osc', forma: 'sine', hzIni: 2800, hzFim: 2450, inicio: 0, ataque: 0.001, duracao: 0.07, pico: 0.3 },
    { fonte: 'osc', forma: 'sine', hzIni: 1400, hzFim: 1300, inicio: 0.002, ataque: 0.002, duracao: 0.09, pico: 0.22 },
  ],
  travou: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.45, filtro: { tipo: 'bandpass', hz: 2600, q: 4 } },
    { fonte: 'osc', forma: 'sine', hzIni: 1250, hzFim: 980, inicio: 0, ataque: 0.002, duracao: 0.11, pico: 0.3 },
    { fonte: 'osc', forma: 'sine', hzIni: 620, hzFim: 520, inicio: 0.004, ataque: 0.003, duracao: 0.18, pico: 0.3 },
  ],
  escorregou: [
    { fonte: 'ruido', inicio: 0, ataque: 0.012, sustentar: 0.12, duracao: 0.27, pico: 0.32, filtro: { tipo: 'bandpass', hz: 1800, q: 2 } },
    { fonte: 'ruido', inicio: 0.02, ataque: 0.01, duracao: 0.18, pico: 0.16, filtro: { tipo: 'bandpass', hz: 3300, q: 3 } },
    { fonte: 'osc', forma: 'sine', hzIni: 300, hzFim: 190, inicio: 0.2, ataque: 0.003, duracao: 0.18, pico: 0.42 },
  ],
  abriu: [
    { fonte: 'ruido', inicio: 0, ataque: 0.04, sustentar: 0.2, duracao: 0.34, pico: 0.28, filtro: { tipo: 'bandpass', hz: 900, q: 1.5 } },
    { fonte: 'ruido', inicio: 0.32, ataque: 0.001, duracao: 0.035, pico: 0.42, filtro: { tipo: 'bandpass', hz: 2200, q: 4 } },
    { fonte: 'osc', forma: 'sine', hzIni: 440, hzFim: 330, inicio: 0.32, ataque: 0.002, duracao: 0.16, pico: 0.34 },
    { fonte: 'osc', forma: 'sine', hzIni: 180, hzFim: 130, inicio: 0.325, ataque: 0.014, duracao: 0.24, pico: 0.34 },
    { fonte: 'ruido', inicio: 0.56, ataque: 0.001, duracao: 0.03, pico: 0.34, filtro: { tipo: 'bandpass', hz: 3000, q: 5 } },
    { fonte: 'osc', forma: 'sine', hzIni: 1568, inicio: 0.56, ataque: 0.002, duracao: 0.2, pico: 0.12 },
  ],
  falhou: [
    { fonte: 'osc', forma: 'sine', hzIni: 260, hzFim: 160, inicio: 0, ataque: 0.004, duracao: 0.3, pico: 0.42 },
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.08, pico: 0.22, filtro: { tipo: 'lowpass', hz: 900 } },
    { fonte: 'osc', forma: 'sine', hzIni: 640, hzFim: 520, inicio: 0.01, ataque: 0.004, duracao: 0.34, pico: 0.14 },
  ],
}

const comGanho = (vozes: readonly Voz[]): Voz[] => vozes.map((voz) => ({ ...voz, pico: voz.pico * GANHO }))

export const RECEITAS_DO_LOCK_PICK: Readonly<Record<SomDoLockPick, readonly Voz[]>> = {
  ponto: comGanho(BRUTAS.ponto),
  travou: comGanho(BRUTAS.travou),
  escorregou: comGanho(BRUTAS.escorregou),
  abriu: comGanho(BRUTAS.abriu),
  falhou: comGanho(BRUTAS.falhou),
}

/** O mesmo som não repete antes disto. */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDoLockPick, number>()

/** Toca um som do lock pick agora. Devolve se tocou. */
export function tocarSomDoLockPick(id: SomDoLockPick): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DO_LOCK_PICK[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
