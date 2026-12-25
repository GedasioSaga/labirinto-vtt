import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { ObraDoBarco } from '../tipos'

/**
 * OS SONS DO ESTALEIRO (25/12/2026), sintetizados no Web Audio da mesa (`lib/sons`): nada baixado.
 *
 *   poe      o material pousa: madeira na madeira
 *   prego    a martelada
 *   ponto    a agulha entra e a linha corre
 *   corda    o cabo range
 *   piche    a brocha molhada
 *   ferro    o rebite e a dobradiça
 *   pronta   a parte ficou boa: duas batidas e uma nota
 *   achou    a avaria escondida estala
 *   nada     está inteiro: uma batida só
 *   errada   o material não era esse
 *   agua     o barco desce: o rolar nos toros, o mar que abre e o sino
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`).
 */
export const SONS_DO_BARCO = ['poe', 'prego', 'ponto', 'corda', 'piche', 'ferro', 'pronta', 'achou', 'nada', 'errada', 'agua'] as const
export type SomDoBarco = (typeof SONS_DO_BARCO)[number]

const ruido = (inicio: number, duracao: number, pico: number, hz: number, q = 1, tipo: 'bandpass' | 'lowpass' = 'bandpass', ataque = 0.002): Voz => ({ fonte: 'ruido', inicio, ataque, duracao, pico, filtro: tipo === 'lowpass' ? { tipo, hz } : { tipo, hz, q } })
const tom = (inicio: number, duracao: number, pico: number, hzIni: number, hzFim?: number, ataque = 0.003): Voz => ({ fonte: 'osc', forma: 'sine', hzIni, ...(hzFim === undefined ? {} : { hzFim }), inicio, ataque, duracao, pico })
const madeira = (quando: number, pico: number, hz = 210): Voz[] => [tom(quando, 0.12, pico, hz, hz * 0.55, 0.002), ruido(quando, 0.03, pico * 0.6, 1100, 1.6)]

const RECEITAS: Readonly<Record<SomDoBarco, readonly Voz[]>> = {
  poe: [...madeira(0, 0.2, 170), ...madeira(0.07, 0.1, 240)],
  prego: [ruido(0, 0.014, 0.22, 3100, 3.5, 'bandpass', 0.001), tom(0, 0.07, 0.09, 1480, 1390, 0.001), ...madeira(0.002, 0.26, 190)],
  ponto: [ruido(0, 0.02, 0.1, 4200, 4, 'bandpass', 0.002), ruido(0.03, 0.15, 0.13, 2300, 1.6, 'bandpass', 0.05)],
  corda: [ruido(0, 0.16, 0.16, 760, 5, 'bandpass', 0.04), tom(0.02, 0.15, 0.06, 176, 214, 0.03), ruido(0.11, 0.09, 0.1, 980, 5, 'bandpass', 0.03)],
  piche: [ruido(0, 0.24, 0.24, 620, 0.9, 'lowpass', 0.07), ruido(0.04, 0.16, 0.06, 1500, 1.2, 'bandpass', 0.05)],
  ferro: [ruido(0, 0.014, 0.18, 3600, 4, 'bandpass', 0.001), tom(0, 0.34, 0.08, 1174.66, undefined, 0.002), tom(0, 0.2, 0.05, 2793, undefined, 0.002), tom(0, 0.08, 0.16, 180, 90)],
  pronta: [...madeira(0, 0.2, 180), ...madeira(0.12, 0.22, 220), tom(0.2, 0.7, 0.09, 587.33, undefined, 0.01), tom(0.26, 0.7, 0.06, 880, undefined, 0.01)],
  achou: [ruido(0, 0.05, 0.18, 1500, 2.4), ruido(0.06, 0.03, 0.14, 2100, 3), tom(0, 0.16, 0.18, 150, 80), ruido(0.13, 0.1, 0.1, 900, 2)],
  nada: madeira(0, 0.16, 260),
  errada: [tom(0, 0.2, 0.2, 124, 72), ruido(0, 0.06, 0.12, 560, 1.4), ...madeira(0.1, 0.12, 130)],
  agua: [
    ruido(0, 0.7, 0.2, 190, 0.8, 'lowpass', 0.16), ...madeira(0.12, 0.12, 120), ...madeira(0.34, 0.12, 112), ...madeira(0.54, 0.12, 104),
    ruido(0.6, 1.5, 0.3, 900, 0.7, 'lowpass', 0.16), ruido(0.66, 1.0, 0.1, 2600, 0.8, 'bandpass', 0.12), ruido(1.3, 1.1, 0.12, 700, 0.7, 'lowpass', 0.3),
    tom(1.05, 1.5, 0.07, 587.33, undefined, 0.006), tom(1.05, 0.9, 0.03, 1480, undefined, 0.006), tom(1.42, 1.4, 0.06, 587.33, undefined, 0.006), tom(1.42, 0.8, 0.025, 1480, undefined, 0.006),
  ],
}

/** A receita inteira de um som: quem mede (o estúdio de provas) toca a mesma que a tela. */
export const receitaDoBarco = (som: SomDoBarco): readonly Voz[] => RECEITAS[som]

/** O som de cada passo do gesto. */
export const SOM_DA_OBRA: Readonly<Record<ObraDoBarco, SomDoBarco>> = { casco: 'prego', conves: 'piche', vela: 'ponto', mastro: 'corda', leme: 'ferro', amarras: 'corda', reforco: 'ferro', velaMaior: 'corda', remos: 'poe', porao: 'poe', cabine: 'prego', canhao: 'poe', lanterna: 'ferro', figura: 'prego' }

/** O som deste passo: a mesma obra pega no gancho, pousa e prega. */
export function somDoPasso(obra: ObraDoBarco, passos: number): SomDoBarco {
  if (obra === 'porao' || obra === 'remos') return passos % 2 === 1 ? 'corda' : 'poe'
  if (obra === 'figura') return passos === 1 ? 'corda' : passos === 2 ? 'poe' : 'prego'
  if (obra === 'lanterna') return passos === 1 ? 'corda' : passos === 2 ? 'ferro' : 'ponto'
  return SOM_DA_OBRA[obra]
}

/** O mesmo som não repete antes disto (a rede repetindo a vista). */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDoBarco, number>()

/** Toca um som do estaleiro agora. Devolve se tocou. */
export function tocarSomDoBarco(som: SomDoBarco): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(som)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, receitaDoBarco(som), preferencia.volume)
  if (tocou) ultimoToque.set(som, agora)
  return tocou
}
