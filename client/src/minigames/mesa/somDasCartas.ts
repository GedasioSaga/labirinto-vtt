import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * Os sons da mesa de cartas, sintetizados na mesma saída dos sons de clima:
 * papel no feltro e um toque de latão. Curtos e baixos, porque tocam dezenas
 * de vezes por partida. Seguem o volume e o mudo do canal "Efeitos".
 */

export type SomDasCartas = 'jogar' | 'comprar' | 'dar' | 'suaVez' | 'grito' | 'bateu' | 'truco' | 'aceito' | 'ficha' | 'virar' | 'pote' | 'tudo' | 'relogio'

/** O papel deslizando: ruído num passa-banda que sobe devagar e some. */
function deslize(inicio: number, pico: number): Voz[] {
  return [{ fonte: 'ruido', inicio, ataque: 0.018, duracao: 0.09, pico, filtro: { tipo: 'bandpass', hz: 2100, q: 1.1 } }]
}

export const RECEITAS_DAS_CARTAS: Readonly<Record<SomDasCartas, readonly Voz[]>> = {
  // A carta que bate no feltro: um estalo de papel e o toque surdo da mesa.
  jogar: [
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.045, pico: 0.1, filtro: { tipo: 'bandpass', hz: 1700, q: 0.9 } },
    { fonte: 'osc', forma: 'sine', hzIni: 190, hzFim: 120, inicio: 0.004, ataque: 0.003, duracao: 0.08, pico: 0.09 },
  ],
  comprar: deslize(0, 0.14),
  dar: [...deslize(0, 0.085), ...deslize(0.07, 0.085), ...deslize(0.14, 0.085), ...deslize(0.21, 0.07)],
  suaVez: [
    { fonte: 'osc', forma: 'triangle', hzIni: 392, inicio: 0.05, ataque: 0.012, duracao: 0.2, pico: 0.045, filtro: { tipo: 'lowpass', hz: 1900 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 587.33, inicio: 0.13, ataque: 0.012, duracao: 0.26, pico: 0.04, filtro: { tipo: 'lowpass', hz: 1900 } },
  ],
  grito: [
    { fonte: 'osc', forma: 'sine', hzIni: 880, inicio: 0, ataque: 0.004, duracao: 0.34, pico: 0.06 },
    { fonte: 'osc', forma: 'sine', hzIni: 2428, inicio: 0, ataque: 0.003, duracao: 0.16, pico: 0.018 },
  ],
  // O tapa na mesa de quem pede truco: madeira grave, o estalo da palma e o latão que treme um instante.
  truco: [
    { fonte: 'osc', forma: 'sine', hzIni: 132, hzFim: 58, inicio: 0, ataque: 0.003, duracao: 0.24, pico: 0.26 },
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.07, pico: 0.13, filtro: { tipo: 'lowpass', hz: 900 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 220, inicio: 0.03, ataque: 0.008, duracao: 0.3, pico: 0.035, filtro: { tipo: 'lowpass', hz: 1600 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 311.13, inicio: 0.03, ataque: 0.008, duracao: 0.26, pico: 0.028, filtro: { tipo: 'lowpass', hz: 1600 } },
  ],
  // Quem aceita responde com dois nós dos dedos na madeira.
  aceito: [
    { fonte: 'osc', forma: 'sine', hzIni: 210, hzFim: 140, inicio: 0, ataque: 0.002, duracao: 0.07, pico: 0.11 },
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.025, pico: 0.045, filtro: { tipo: 'lowpass', hz: 1400 } },
    { fonte: 'osc', forma: 'sine', hzIni: 230, hzFim: 150, inicio: 0.13, ataque: 0.002, duracao: 0.08, pico: 0.12 },
    { fonte: 'ruido', inicio: 0.13, ataque: 0.002, duracao: 0.025, pico: 0.05, filtro: { tipo: 'lowpass', hz: 1400 } },
  ],
  // Barro contra barro: dois estalos secos e agudos, o segundo assentando.
  ficha: [
    { fonte: 'osc', forma: 'triangle', hzIni: 1960, hzFim: 1500, inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.05 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.018, pico: 0.05, filtro: { tipo: 'bandpass', hz: 3400, q: 1.4 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 1720, hzFim: 1380, inicio: 0.048, ataque: 0.001, duracao: 0.035, pico: 0.035 },
  ],
  // O monte de fichas arrastado para o vencedor: barro rolando no feltro, cada batida um pouco mais baixa.
  pote: [
    { fonte: 'ruido', inicio: 0, ataque: 0.03, duracao: 0.3, pico: 0.07, filtro: { tipo: 'bandpass', hz: 1300, q: 0.8 } },
    ...[0, 0.055, 0.1, 0.165, 0.22, 0.3].map((inicio, i): Voz => ({ fonte: 'osc', forma: 'triangle', hzIni: 1980 - i * 90, hzFim: 1480 - i * 70, inicio, ataque: 0.001, duracao: 0.034, pico: 0.07 - i * 0.0056 })),
    ...[0, 0.1, 0.22].map((inicio): Voz => ({ fonte: 'ruido', inicio, ataque: 0.001, duracao: 0.018, pico: 0.056, filtro: { tipo: 'bandpass', hz: 3300, q: 1.4 } })),
  ],
  // Tudo na mesa: a pilha inteira cai de uma vez, com o peso dela na madeira.
  tudo: [
    { fonte: 'osc', forma: 'sine', hzIni: 118, hzFim: 62, inicio: 0, ataque: 0.004, duracao: 0.26, pico: 0.17 },
    { fonte: 'ruido', inicio: 0, ataque: 0.002, duracao: 0.06, pico: 0.09, filtro: { tipo: 'lowpass', hz: 1100 } },
    ...[0.012, 0.05, 0.082, 0.128].map((inicio, i): Voz => ({ fonte: 'osc', forma: 'triangle', hzIni: 1820 - i * 110, hzFim: 1360 - i * 80, inicio, ataque: 0.001, duracao: 0.04, pico: 0.055 - i * 0.007 })),
  ],
  // O fim do tempo: um tique de madeira seca, baixo, para avisar sem assustar.
  relogio: [
    { fonte: 'osc', forma: 'sine', hzIni: 1080, hzFim: 860, inicio: 0, ataque: 0.001, duracao: 0.045, pico: 0.084 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.012, pico: 0.042, filtro: { tipo: 'bandpass', hz: 2300, q: 1.2 } },
  ],
  // A carta da banca que gira: o papel levanta e bate de cara para cima.
  virar: [
    ...deslize(0, 0.07),
    { fonte: 'ruido', inicio: 0.09, ataque: 0.002, duracao: 0.05, pico: 0.12, filtro: { tipo: 'bandpass', hz: 1500, q: 0.9 } },
    { fonte: 'osc', forma: 'sine', hzIni: 170, hzFim: 105, inicio: 0.094, ataque: 0.003, duracao: 0.1, pico: 0.1 },
  ],
  bateu: [
    { fonte: 'osc', forma: 'triangle', hzIni: 293.66, inicio: 0, ataque: 0.01, duracao: 0.3, pico: 0.05, filtro: { tipo: 'lowpass', hz: 2000 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 440, inicio: 0.09, ataque: 0.01, duracao: 0.32, pico: 0.05, filtro: { tipo: 'lowpass', hz: 2000 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 587.33, inicio: 0.18, ataque: 0.01, duracao: 0.4, pico: 0.05, filtro: { tipo: 'lowpass', hz: 2000 } },
  ],
}

/** O mesmo som não repete antes disto: duas jogadas coladas não viram matraca. */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDasCartas, number>()

export function tocarSomDasCartas(id: SomDasCartas): void {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return
  const agora = performance.now()
  if (agora - (ultimoToque.get(id) ?? Number.NEGATIVE_INFINITY) < INTERVALO_MS) return
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return
  if (tocarReceita(saida, RECEITAS_DAS_CARTAS[id], preferencia.volume)) ultimoToque.set(id, agora)
}
