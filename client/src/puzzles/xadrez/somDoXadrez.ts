import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DA MESA DO ESTRATEGISTA (29/11, 4ª leva), sintetizados no mesmo Web
 * Audio dos outros puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   lance     a peça de buxo assenta na casa: um toque seco de madeira
 *   resposta  a peça preta assenta: o mesmo toque, mais grave (a vez das pretas)
 *   captura   dois toques, a capturada caindo de lado
 *   xeque     um sino pequeno e claro, curto
 *   recusa    um toque abafado (a peça não vai para lá)
 *   mate      o tabuleiro resolvido: o sino e um acorde aberto por pouco mais de 1 s
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`). Não toca antes de um
 * gesto destravar o áudio, e o mesmo som não repete em rajada.
 */
export type SomDoXadrez = 'lance' | 'resposta' | 'captura' | 'xeque' | 'recusa' | 'mate'

export const RECEITAS_DO_XADREZ: Readonly<Record<SomDoXadrez, readonly Voz[]>> = {
  lance: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.035, pico: 0.151, filtro: { tipo: 'bandpass', hz: 2100, q: 3.5 } },
    { fonte: 'osc', forma: 'sine', hzIni: 330, hzFim: 250, inicio: 0, ataque: 0.002, duracao: 0.07, pico: 0.126 },
    { fonte: 'osc', forma: 'sine', hzIni: 120, hzFim: 90, inicio: 0.004, ataque: 0.003, duracao: 0.09, pico: 0.101 },
  ],
  resposta: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.04, pico: 0.126, filtro: { tipo: 'bandpass', hz: 1400, q: 3 } },
    { fonte: 'osc', forma: 'sine', hzIni: 240, hzFim: 180, inicio: 0, ataque: 0.002, duracao: 0.08, pico: 0.126 },
    { fonte: 'osc', forma: 'sine', hzIni: 92, hzFim: 70, inicio: 0.004, ataque: 0.003, duracao: 0.11, pico: 0.113 },
  ],
  captura: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.04, pico: 0.151, filtro: { tipo: 'bandpass', hz: 1900, q: 3 } },
    { fonte: 'osc', forma: 'sine', hzIni: 300, hzFim: 220, inicio: 0, ataque: 0.002, duracao: 0.07, pico: 0.126 },
    { fonte: 'ruido', inicio: 0.09, ataque: 0.001, duracao: 0.05, pico: 0.101, filtro: { tipo: 'bandpass', hz: 900, q: 2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 150, hzFim: 95, inicio: 0.09, ataque: 0.003, duracao: 0.12, pico: 0.113 },
  ],
  xeque: [
    { fonte: 'osc', forma: 'sine', hzIni: 1046, inicio: 0, ataque: 0.003, duracao: 0.45, pico: 0.063 },
    { fonte: 'osc', forma: 'sine', hzIni: 1046 * 2.4, inicio: 0, ataque: 0.002, duracao: 0.18, pico: 0.018 },
  ],
  recusa: [
    { fonte: 'osc', forma: 'sine', hzIni: 110, hzFim: 80, inicio: 0, ataque: 0.002, duracao: 0.09, pico: 0.126 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.063, filtro: { tipo: 'lowpass', hz: 600 } },
  ],
  mate: [
    { fonte: 'osc', forma: 'sine', hzIni: 1046, inicio: 0, ataque: 0.003, duracao: 0.6, pico: 0.052 },
    { fonte: 'osc', forma: 'sine', hzIni: 262, inicio: 0.18, ataque: 0.006, duracao: 1.2, pico: 0.058 },
    { fonte: 'osc', forma: 'sine', hzIni: 330, inicio: 0.26, ataque: 0.006, duracao: 1.1, pico: 0.046 },
    { fonte: 'osc', forma: 'sine', hzIni: 392, inicio: 0.34, ataque: 0.006, duracao: 1.0, pico: 0.041 },
    { fonte: 'osc', forma: 'sine', hzIni: 523, inicio: 0.42, ataque: 0.006, duracao: 0.9, pico: 0.029 },
  ],
}

/** O mesmo som não repete antes disto (a previsão e a vista do host chegando juntas). */
const INTERVALO_MS = 80
const ultimoToque = new Map<SomDoXadrez, number>()

/** Toca um som da mesa agora. Devolve se tocou. */
export function tocarSomDoXadrez(id: SomDoXadrez): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DO_XADREZ[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
