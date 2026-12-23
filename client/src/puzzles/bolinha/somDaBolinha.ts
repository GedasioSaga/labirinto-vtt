import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { MaterialDaBolinha } from '../tipos'
import type { FimDaRolagem } from './bolinha'

/**
 * OS SONS DO LABIRINTO DA BOLINHA (28/11), sintetizados no mesmo Web Audio dos
 * outros puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   rolar    o aço correndo no fundo (madeira surda ou latão chiado), do
 *            tamanho da rolagem, e no fim a batida na parede, a queda no
 *            buraco (um baque oco e o tilintar lá embaixo) ou o tinido da saída
 *   encosta  a bolinha já está na parede: um toque seco, sem rolar
 *   volta    a bolinha reaparece no começo: um clique leve
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`). Não toca antes de um
 * gesto destravar o áudio, e o mesmo som não repete em rajada.
 */
export type SomDaBolinha = 'encosta' | 'volta' | 'acerto'

const CORPO: Readonly<Record<MaterialDaBolinha, { rola: { tipo: 'lowpass' | 'bandpass'; hz: number; q?: number }; bate: number; tine: number }>> = {
  madeira: { rola: { tipo: 'lowpass', hz: 520 }, bate: 150, tine: 2350 },
  latao: { rola: { tipo: 'bandpass', hz: 2100, q: 1.4 }, bate: 210, tine: 3100 },
}

/** O fim da rolagem: bate, cai no buraco ou cai na saída. */
function fimDaRolagem(fim: FimDaRolagem, material: MaterialDaBolinha, t: number): Voz[] {
  const corpo = CORPO[material]
  if (fim === 'parou') {
    return [
      { fonte: 'osc', forma: 'sine', hzIni: corpo.bate, hzFim: corpo.bate * 0.66, inicio: t, ataque: 0.002, duracao: 0.09, pico: 0.07 },
      { fonte: 'ruido', inicio: t, ataque: 0.001, duracao: 0.03, pico: 0.05, filtro: { tipo: 'bandpass', hz: 1500, q: 1.6 } },
      { fonte: 'osc', forma: 'triangle', hzIni: corpo.tine, inicio: t + 0.002, ataque: 0.001, duracao: 0.07, pico: 0.006 },
    ]
  }
  if (fim === 'caiu') {
    return [
      { fonte: 'osc', forma: 'sine', hzIni: 120, hzFim: 62, inicio: t + 0.04, ataque: 0.004, duracao: 0.22, pico: 0.08 },
      { fonte: 'ruido', inicio: t + 0.04, ataque: 0.002, duracao: 0.08, pico: 0.035, filtro: { tipo: 'lowpass', hz: 700 } },
      { fonte: 'osc', forma: 'triangle', hzIni: 1900, inicio: t + 0.24, ataque: 0.001, duracao: 0.05, pico: 0.006 },
      { fonte: 'osc', forma: 'triangle', hzIni: 1650, inicio: t + 0.33, ataque: 0.001, duracao: 0.05, pico: 0.004 },
    ]
  }
  return [
    { fonte: 'osc', forma: 'triangle', hzIni: corpo.tine * 1.2, inicio: t + 0.03, ataque: 0.001, duracao: 0.32, pico: 0.012 },
    { fonte: 'osc', forma: 'sine', hzIni: 880, inicio: t + 0.05, ataque: 0.002, duracao: 0.4, pico: 0.02 },
    { fonte: 'osc', forma: 'sine', hzIni: 180, hzFim: 120, inicio: t + 0.03, ataque: 0.003, duracao: 0.12, pico: 0.05 },
  ]
}

/** As vozes de uma rolagem que chega ao fim em `chegadaS` segundos (o teste olha o envelope). */
export function vozesDaRolagem(material: MaterialDaBolinha, chegadaS: number, fim: FimDaRolagem): Voz[] {
  const corpo = CORPO[material].rola
  const sustentar = Math.max(0, chegadaS - 0.06)
  return [{ fonte: 'ruido', inicio: 0, ataque: 0.05, sustentar, duracao: chegadaS + 0.05, pico: 0.03, filtro: corpo }, ...fimDaRolagem(fim, material, chegadaS)]
}

const PEQUENOS: Readonly<Record<SomDaBolinha, readonly Voz[]>> = {
  encosta: [
    { fonte: 'osc', forma: 'sine', hzIni: 160, hzFim: 120, inicio: 0, ataque: 0.002, duracao: 0.05, pico: 0.045 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.02, pico: 0.03, filtro: { tipo: 'bandpass', hz: 1300, q: 2 } },
  ],
  volta: [{ fonte: 'osc', forma: 'triangle', hzIni: 1400, inicio: 0, ataque: 0.001, duracao: 0.06, pico: 0.007 }],
  // A caixa destrava: um trinco de latão e um acorde grave, quente, que sobe.
  acerto: [
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.04, pico: 0.04, filtro: { tipo: 'bandpass', hz: 2400, q: 2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 196, inicio: 0.12, ataque: 0.02, duracao: 1.4, pico: 0.05 },
    { fonte: 'osc', forma: 'sine', hzIni: 293.66, inicio: 0.2, ataque: 0.02, duracao: 1.3, pico: 0.035 },
    { fonte: 'osc', forma: 'sine', hzIni: 392, inicio: 0.28, ataque: 0.02, duracao: 1.2, pico: 0.026 },
    { fonte: 'osc', forma: 'triangle', hzIni: 783.99, inicio: 0.36, ataque: 0.02, duracao: 0.9, pico: 0.007, filtro: { tipo: 'lowpass', hz: 2600 } },
  ],
}

/** O mesmo som não repete antes disto (a rede repetindo a vista, dois jogadores no mesmo instante). */
const INTERVALO_MS = 60
const ultimoToque = new Map<string, number>()

function tocar(id: string, vozes: readonly Voz[]): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, vozes, preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}

/** Toca a rolagem inteira agora: o correr até `chegadaS` e o fim dela. */
export function tocarRolagem(material: MaterialDaBolinha, chegadaS: number, fim: FimDaRolagem): boolean {
  return tocar('rolar', vozesDaRolagem(material, chegadaS, fim))
}

/** Toca um som curto da caixa (a bolinha encostada, ou de volta no começo). */
export function tocarSomDaBolinha(id: SomDaBolinha): boolean {
  return tocar(id, PEQUENOS[id])
}
