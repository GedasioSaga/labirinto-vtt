import type { Voz } from '../../lib/sons/receitas'
import { tocadorDaMesa } from './tocadorDaMesa'

/**
 * Os sons do Xadrez, das Damas e do Dominó: madeira com feltro embaixo no
 * tabuleiro, osso na mesa do dominó. Curtos e baixos, no nível dos das cartas,
 * porque tocam a cada lance. Seguem o volume e o mudo do canal "Efeitos".
 */

export type SomDoTabuleiro = 'pegar' | 'pousar' | 'capturar' | 'xeque' | 'pedra' | 'comprar' | 'bater' | 'vitoria' | 'fim'

/** A peça de madeira que assenta: o estalo seco da base e o corpo surdo da mesa. */
function madeira(inicio: number, peso: number): Voz[] {
  return [
    { fonte: 'ruido', inicio, ataque: 0.002, duracao: 0.03, pico: 0.1 * peso, filtro: { tipo: 'bandpass', hz: 1500, q: 1 } },
    { fonte: 'osc', forma: 'sine', hzIni: 430, hzFim: 300, inicio, ataque: 0.002, duracao: 0.05, pico: 0.07 * peso },
    { fonte: 'osc', forma: 'sine', hzIni: 200, hzFim: 125, inicio: inicio + 0.003, ataque: 0.003, duracao: 0.09, pico: 0.11 * peso },
  ]
}

/** Uma nota de latão abafado, da família do "sua vez" das cartas. */
function nota(hz: number, inicio: number, duracao: number, pico: number): Voz {
  return { fonte: 'osc', forma: 'triangle', hzIni: hz, inicio, ataque: 0.01, duracao, pico, filtro: { tipo: 'lowpass', hz: 2000 } }
}

export const RECEITAS_DO_TABULEIRO: Readonly<Record<SomDoTabuleiro, readonly Voz[]>> = {
  // A base sai do feltro: um raspar curto que sobe um pouco.
  pegar: [
    { fonte: 'ruido', inicio: 0, ataque: 0.012, duracao: 0.06, pico: 0.1, filtro: { tipo: 'bandpass', hz: 1900, q: 1.1 } },
    { fonte: 'osc', forma: 'sine', hzIni: 300, hzFim: 420, inicio: 0, ataque: 0.004, duracao: 0.06, pico: 0.065 },
  ],
  pousar: madeira(0, 1),
  // Uma peça bate na outra e depois assenta no lugar dela.
  capturar: [
    { fonte: 'osc', forma: 'triangle', hzIni: 980, hzFim: 760, inicio: 0, ataque: 0.001, duracao: 0.04, pico: 0.075 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.022, pico: 0.09, filtro: { tipo: 'bandpass', hz: 2600, q: 1.2 } },
    ...madeira(0.07, 0.95),
  ],
  // Duas notas que não descansam uma na outra: o rei em perigo, sem alarme.
  xeque: [nota(440, 0, 0.2, 0.075), nota(622.25, 0.07, 0.26, 0.065)],
  // Osso na mesa: mais agudo e mais seco que a madeira.
  pedra: [
    { fonte: 'osc', forma: 'triangle', hzIni: 1240, hzFim: 960, inicio: 0, ataque: 0.001, duracao: 0.035, pico: 0.08 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.022, pico: 0.09, filtro: { tipo: 'bandpass', hz: 2700, q: 1.2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 240, hzFim: 150, inicio: 0.002, ataque: 0.002, duracao: 0.07, pico: 0.09 },
  ],
  // A pedra arrastada do monte, que encosta nas outras da mão.
  comprar: [
    { fonte: 'ruido', inicio: 0, ataque: 0.03, duracao: 0.15, pico: 0.1, filtro: { tipo: 'bandpass', hz: 1300, q: 0.9, hzFim: 1900 } },
    { fonte: 'osc', forma: 'triangle', hzIni: 1180, hzFim: 940, inicio: 0.14, ataque: 0.001, duracao: 0.03, pico: 0.055 },
    { fonte: 'ruido', inicio: 0.14, ataque: 0.001, duracao: 0.018, pico: 0.05, filtro: { tipo: 'bandpass', hz: 2700, q: 1.2 } },
  ],
  // A última da mão, batida com gosto: o osso, o peso da mesa e as outras pedras que tremem.
  bater: [
    { fonte: 'osc', forma: 'triangle', hzIni: 1180, hzFim: 860, inicio: 0, ataque: 0.001, duracao: 0.04, pico: 0.07 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.035, pico: 0.085, filtro: { tipo: 'bandpass', hz: 2200, q: 0.9 } },
    { fonte: 'osc', forma: 'sine', hzIni: 150, hzFim: 72, inicio: 0, ataque: 0.003, duracao: 0.19, pico: 0.09 },
    { fonte: 'osc', forma: 'triangle', hzIni: 1420, hzFim: 1240, inicio: 0.07, ataque: 0.001, duracao: 0.025, pico: 0.022 },
    { fonte: 'osc', forma: 'triangle', hzIni: 1340, hzFim: 1180, inicio: 0.115, ataque: 0.001, duracao: 0.025, pico: 0.015 },
  ],
  // Sobe e descansa.
  vitoria: [nota(293.66, 0, 0.34, 0.043), nota(440, 0.11, 0.36, 0.039), nota(587.33, 0.22, 0.4, 0.035), nota(739.99, 0.34, 0.62, 0.031)],
  // Desce e descansa: serve à derrota e ao empate, sem tristeza de propaganda.
  fim: [nota(392, 0, 0.36, 0.044), nota(329.63, 0.16, 0.4, 0.04), nota(261.63, 0.34, 0.6, 0.044)],
}

export const tocarSomDoTabuleiro = tocadorDaMesa(RECEITAS_DO_TABULEIRO)
