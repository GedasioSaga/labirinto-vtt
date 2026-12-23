import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DO ARROMBAR (docs/design/fechaduras/PLANO.md, tipo 6), sintetizados
 * no mesmo Web Audio dos puzzles (`lib/sons`): nada baixado, curtos, graves.
 * Arrombar FAZ barulho de propósito: o ombro na madeira se ouve.
 *
 *   golpe   o ombro acertou o ponto fraco: baque cheio e a madeira estala
 *   baque   empurrou fora da zona: baque surdo, a porta nem mexe
 *   abriu   a madeira racha, o ferrolho salta e a porta bate na parede
 *   falhou  o último baque, sem fôlego
 *   zona    (G3b) a madeira range: a zona vem aí, dois tempos antes do meio dela
 *   quase   (G3b) range de novo, mais agudo, um tempo antes: o próximo tempo é a hora
 *
 * Os dois rangidos são a contagem de quem não vê ("um, dois, JÁ"; `PASSO_DO_RANGIDO_MS`
 * em logica.ts): curtos, médios e mais baixos que os golpes, para não cansar.
 *
 * Tudo abaixo de 4 kHz (o abafador geral do app, lib/sons/contexto.ts). Medidos
 * offline em docs/design/fechaduras/arrombar/gerar-provas.mts (LUFS, pico,
 * cliques; o .wav fica em docs/design/fechaduras/provas/). Respeita o mudo e o
 * volume da mesa.
 */
export type SomDoArrombar = 'golpe' | 'baque' | 'abriu' | 'falhou' | 'zona' | 'quase'

/** O ganho de todas as vozes, acertado pela medida (LUFS e pico da gravação em gerar-provas.mts). */
const GANHO = 1.35

const BRUTAS: Readonly<Record<SomDoArrombar, readonly Voz[]>> = {
  golpe: [
    { fonte: 'osc', forma: 'sine', hzIni: 120, hzFim: 62, inicio: 0, ataque: 0.004, duracao: 0.26, pico: 0.62 },
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.09, pico: 0.34, filtro: { tipo: 'lowpass', hz: 700 } },
    { fonte: 'ruido', inicio: 0.012, ataque: 0.001, duracao: 0.045, pico: 0.3, filtro: { tipo: 'bandpass', hz: 2300, q: 3 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 340, hzFim: 260, inicio: 0.008, ataque: 0.003, duracao: 0.14, pico: 0.14 },
  ],
  baque: [
    { fonte: 'osc', forma: 'sine', hzIni: 95, hzFim: 58, inicio: 0, ataque: 0.006, duracao: 0.22, pico: 0.5 },
    { fonte: 'ruido', inicio: 0, ataque: 0.003, duracao: 0.12, pico: 0.26, filtro: { tipo: 'lowpass', hz: 420 } },
  ],
  abriu: [
    { fonte: 'osc', forma: 'sine', hzIni: 130, hzFim: 55, inicio: 0, ataque: 0.003, duracao: 0.3, pico: 0.6 },
    { fonte: 'ruido', inicio: 0.01, ataque: 0.001, duracao: 0.06, pico: 0.42, filtro: { tipo: 'bandpass', hz: 2600, q: 2.5 } },
    { fonte: 'ruido', inicio: 0.05, ataque: 0.002, duracao: 0.05, pico: 0.3, filtro: { tipo: 'bandpass', hz: 1900, q: 3 } },
    { fonte: 'ruido', inicio: 0.09, ataque: 0.002, duracao: 0.07, pico: 0.22, filtro: { tipo: 'bandpass', hz: 1500, q: 3 } },
    { fonte: 'osc', forma: 'sine', hzIni: 900, hzFim: 760, inicio: 0.12, ataque: 0.002, duracao: 0.18, pico: 0.14 },
    { fonte: 'ruido', inicio: 0.1, ataque: 0.05, sustentar: 0.18, duracao: 0.4, pico: 0.12, filtro: { tipo: 'bandpass', hz: 600, q: 1.2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 110, hzFim: 70, inicio: 0.52, ataque: 0.004, duracao: 0.3, pico: 0.5 },
    { fonte: 'ruido', inicio: 0.52, ataque: 0.002, duracao: 0.1, pico: 0.22, filtro: { tipo: 'lowpass', hz: 900 } },
  ],
  falhou: [
    { fonte: 'osc', forma: 'sine', hzIni: 90, hzFim: 48, inicio: 0, ataque: 0.008, duracao: 0.36, pico: 0.5 },
    { fonte: 'ruido', inicio: 0, ataque: 0.004, duracao: 0.16, pico: 0.22, filtro: { tipo: 'lowpass', hz: 380 } },
    { fonte: 'osc', forma: 'sine', hzIni: 220, hzFim: 170, inicio: 0.02, ataque: 0.01, duracao: 0.4, pico: 0.1 },
  ],
  // O rangido: a fibra da madeira roçando (triângulo que desce um tom) e o chiado estreito dela.
  zona: [
    { fonte: 'osc', forma: 'triangle', hzIni: 300, hzFim: 262, inicio: 0, ataque: 0.008, duracao: 0.1, pico: 0.34 },
    { fonte: 'ruido', inicio: 0, ataque: 0.006, duracao: 0.08, pico: 0.22, filtro: { tipo: 'bandpass', hz: 950, q: 5 } },
  ],
  quase: [
    { fonte: 'osc', forma: 'triangle', hzIni: 420, hzFim: 370, inicio: 0, ataque: 0.008, duracao: 0.1, pico: 0.34 },
    { fonte: 'ruido', inicio: 0, ataque: 0.006, duracao: 0.08, pico: 0.22, filtro: { tipo: 'bandpass', hz: 1350, q: 5 } },
  ],
}

const comGanho = (vozes: readonly Voz[]): Voz[] => vozes.map((voz) => ({ ...voz, pico: voz.pico * GANHO }))

export const RECEITAS_DO_ARROMBAR: Readonly<Record<SomDoArrombar, readonly Voz[]>> = {
  golpe: comGanho(BRUTAS.golpe),
  baque: comGanho(BRUTAS.baque),
  abriu: comGanho(BRUTAS.abriu),
  falhou: comGanho(BRUTAS.falhou),
  zona: comGanho(BRUTAS.zona),
  quase: comGanho(BRUTAS.quase),
}

/** O mesmo som não repete antes disto. */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDoArrombar, number>()

/** Toca um som do arrombar agora. Devolve se tocou. */
export function tocarSomDoArrombar(id: SomDoArrombar): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DO_ARROMBAR[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
