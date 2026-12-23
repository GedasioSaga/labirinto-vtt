import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DO COFRE DE DISCO (docs/design/fechaduras/PLANO.md, tipo 4),
 * sintetizados no mesmo Web Audio dos puzzles (`lib/sons`): nada baixado,
 * curtos e baixos. O disco girando NÃO faz tique a cada número de propósito:
 * o único som agudo da jogada é o clique, para ele nunca se perder no meio.
 *
 *   pegou      a roda de dentro pegou (meia volta): um toque surdo, "agora escute"
 *   clique     passou pelo número da vez: um clique de metal, claro (é o aviso para soltar)
 *   encaixou   o número ficou: um "tunc" mais cheio
 *   escapou    segurou demais: a roda raspa e escapa
 *   contramao  a catraca não deixa girar para esse lado: um toque abafado
 *   abriu      os ferrolhos correm e a porta destrava
 *   falhou     o mecanismo trava: um baque pesado
 *
 * Medidos offline em docs/design/fechaduras/cofre/gerar-provas.mts (LUFS, pico,
 * cliques; o .wav fica em docs/design/fechaduras/provas/). Respeita o mudo e o
 * volume da mesa.
 */
export type SomDoCofre = 'pegou' | 'clique' | 'encaixou' | 'escapou' | 'contramao' | 'abriu' | 'falhou'

/** O ganho de todas as vozes, acertado pela medida (LUFS e pico da gravação em gerar-provas.mts). */
const GANHO = 2.1

const BRUTAS: Readonly<Record<SomDoCofre, readonly Voz[]>> = {
  pegou: [
    { fonte: 'osc', forma: 'sine', hzIni: 230, hzFim: 185, inicio: 0, ataque: 0.004, duracao: 0.14, pico: 0.22 },
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.035, pico: 0.14, filtro: { tipo: 'lowpass', hz: 700 } },
  ],
  clique: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.022, pico: 0.5, filtro: { tipo: 'bandpass', hz: 3200, q: 6 } },
    { fonte: 'osc', forma: 'sine', hzIni: 2600, hzFim: 2300, inicio: 0, ataque: 0.001, duracao: 0.06, pico: 0.28 },
    { fonte: 'osc', forma: 'sine', hzIni: 1180, hzFim: 1100, inicio: 0.002, ataque: 0.002, duracao: 0.085, pico: 0.2 },
  ],
  encaixou: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.4, filtro: { tipo: 'bandpass', hz: 1800, q: 3 } },
    { fonte: 'osc', forma: 'sine', hzIni: 900, hzFim: 700, inicio: 0, ataque: 0.002, duracao: 0.12, pico: 0.24 },
    { fonte: 'osc', forma: 'sine', hzIni: 330, hzFim: 280, inicio: 0.004, ataque: 0.003, duracao: 0.2, pico: 0.27 },
  ],
  escapou: [
    { fonte: 'ruido', inicio: 0, ataque: 0.01, sustentar: 0.1, duracao: 0.22, pico: 0.28, filtro: { tipo: 'bandpass', hz: 2000, q: 2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 700, hzFim: 420, inicio: 0.02, ataque: 0.004, duracao: 0.16, pico: 0.2 },
  ],
  contramao: [
    { fonte: 'osc', forma: 'sine', hzIni: 300, hzFim: 255, inicio: 0, ataque: 0.002, duracao: 0.075, pico: 0.3 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.18, filtro: { tipo: 'lowpass', hz: 1200 } },
  ],
  abriu: [
    { fonte: 'ruido', inicio: 0, ataque: 0.05, sustentar: 0.24, duracao: 0.4, pico: 0.26, filtro: { tipo: 'bandpass', hz: 700, q: 1.2 } },
    { fonte: 'ruido', inicio: 0.38, ataque: 0.001, duracao: 0.04, pico: 0.4, filtro: { tipo: 'bandpass', hz: 1500, q: 3 } },
    { fonte: 'osc', forma: 'sine', hzIni: 160, hzFim: 110, inicio: 0.38, ataque: 0.01, duracao: 0.3, pico: 0.34 },
    { fonte: 'osc', forma: 'sine', hzIni: 1318.5, inicio: 0.6, ataque: 0.003, duracao: 0.26, pico: 0.12 },
  ],
  falhou: [
    { fonte: 'osc', forma: 'sine', hzIni: 200, hzFim: 120, inicio: 0, ataque: 0.004, duracao: 0.35, pico: 0.36 },
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.1, pico: 0.22, filtro: { tipo: 'lowpass', hz: 700 } },
  ],
}

const comGanho = (vozes: readonly Voz[]): Voz[] => vozes.map((voz) => ({ ...voz, pico: voz.pico * GANHO }))

export const RECEITAS_DO_COFRE: Readonly<Record<SomDoCofre, readonly Voz[]>> = {
  pegou: comGanho(BRUTAS.pegou),
  clique: comGanho(BRUTAS.clique),
  encaixou: comGanho(BRUTAS.encaixou),
  escapou: comGanho(BRUTAS.escapou),
  contramao: comGanho(BRUTAS.contramao),
  abriu: comGanho(BRUTAS.abriu),
  falhou: comGanho(BRUTAS.falhou),
}

/** O mesmo som não repete antes disto. */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDoCofre, number>()

/** Toca um som do cofre agora. Devolve se tocou. */
export function tocarSomDoCofre(id: SomDoCofre): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DO_COFRE[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
