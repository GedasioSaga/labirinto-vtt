import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import { INSTANTE_DO_FERROLHO_S, INSTANTE_DO_TRAVAR_S, tiquesDaCatraca } from './giro'
import type { Resultado } from './logica'

/**
 * OS SONS DO MECANISMO (PLANO das fechaduras, tipo 2), sintetizados no mesmo
 * Web Audio dos puzzles (`lib/sons`): nada baixado, curtos e baixos.
 *
 *   encaixe  a engrenagem assenta no eixo: tique metálico curto e um baque leve
 *   bate     não cabe, ferro contra ferro: baque grave e abafado
 *   abriu    a catraca tica a cada dente da manivela (os mesmos instantes do desenho), o ferrolho corre e assenta
 *   solto    a catraca tica e perde força: a ponta está sem carga
 *   travou   a catraca anda um pouco e para no tranco (falta a peça, ou a trava gira ao contrário)
 *
 * Medidos offline em docs/design/fechaduras/mecanismo/gerar-provas.mts (LUFS,
 * pico, cliques; o .wav fica em docs/design/fechaduras/provas/). Respeita o
 * mudo e o volume da mesa.
 */
export type SomDoMecanismo = 'encaixe' | 'bate' | 'abriu' | 'solto' | 'travou'

/** Dentes da catraca da manivela: um tique a cada 30 graus. */
const DENTES_DA_CATRACA = 12

const ENCAIXE: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.2, filtro: { tipo: 'bandpass', hz: 3000, q: 4 } },
  { fonte: 'osc', forma: 'sine', hzIni: 1900, hzFim: 1750, inicio: 0, ataque: 0.001, duracao: 0.16, pico: 0.12 },
  { fonte: 'osc', forma: 'sine', hzIni: 2870, inicio: 0, ataque: 0.001, duracao: 0.12, pico: 0.05 },
  { fonte: 'osc', forma: 'sine', hzIni: 170, hzFim: 120, inicio: 0.004, ataque: 0.003, duracao: 0.16, pico: 0.15 },
]

function baque(inicio: number, forca: number): Voz[] {
  return [
    { fonte: 'osc', forma: 'sine', hzIni: 120, hzFim: 80, inicio, ataque: 0.003, duracao: 0.34, pico: 0.2 * forca },
    { fonte: 'osc', forma: 'sine', hzIni: 175, hzFim: 140, inicio, ataque: 0.003, duracao: 0.26, pico: 0.12 * forca },
    { fonte: 'ruido', inicio, ataque: 0.002, duracao: 0.14, pico: 0.14 * forca, filtro: { tipo: 'lowpass', hz: 900 } },
    { fonte: 'osc', forma: 'sine', hzIni: 520, hzFim: 480, inicio: inicio + 0.005, ataque: 0.004, duracao: 0.22, pico: 0.04 * forca },
  ]
}

function tique(inicio: number, forca: number): Voz[] {
  return [
    { fonte: 'ruido', inicio, ataque: 0.001, duracao: 0.018, pico: 0.13 * forca, filtro: { tipo: 'bandpass', hz: 2600, q: 5 } },
    { fonte: 'osc', forma: 'sine', hzIni: 2300, hzFim: 2100, inicio, ataque: 0.001, duracao: 0.025, pico: 0.05 * forca },
  ]
}

function catraca(tipo: Resultado['tipo']): Voz[] {
  const tiques = tiquesDaCatraca(tipo, DENTES_DA_CATRACA)
  return tiques.flatMap((t, i) => tique(t, tipo === 'solto' ? 1 - (0.6 * i) / Math.max(1, tiques.length) : 1))
}

const FERROLHO: readonly Voz[] = [
  { fonte: 'ruido', inicio: INSTANTE_DO_FERROLHO_S - 0.42, ataque: 0.2, sustentar: 0.1, duracao: 0.42, pico: 0.16, filtro: { tipo: 'bandpass', hz: 800, q: 1.5 } },
  { fonte: 'osc', forma: 'sine', hzIni: 112, hzFim: 80, inicio: INSTANTE_DO_FERROLHO_S, ataque: 0.004, duracao: 0.2, pico: 0.2 },
  { fonte: 'osc', forma: 'sine', hzIni: 330, hzFim: 250, inicio: INSTANTE_DO_FERROLHO_S, ataque: 0.002, duracao: 0.1, pico: 0.12 },
  { fonte: 'ruido', inicio: INSTANTE_DO_FERROLHO_S, ataque: 0.001, duracao: 0.03, pico: 0.18, filtro: { tipo: 'bandpass', hz: 2200, q: 4 } },
]

/** Ganho comum das receitas, calibrado pela medida da prova (LUFS da jogada entre -24 e -16, pico <= -1 dBFS). */
const GANHO = 3.2

function comGanho(vozes: readonly Voz[]): readonly Voz[] {
  return vozes.map((v) => ({ ...v, pico: v.pico * GANHO }))
}

export const RECEITAS_DO_MECANISMO: Readonly<Record<SomDoMecanismo, readonly Voz[]>> = {
  encaixe: comGanho(ENCAIXE),
  bate: comGanho(baque(0, 1)),
  abriu: comGanho([...catraca('abriu'), ...FERROLHO]),
  solto: comGanho(catraca('solto')),
  travou: comGanho([...catraca('falta_peca'), ...baque(INSTANTE_DO_TRAVAR_S, 1.1)]),
}

/** Qual som acompanha o giro da alavanca. */
export function somDoResultado(tipo: Resultado['tipo']): SomDoMecanismo {
  return tipo === 'abriu' ? 'abriu' : tipo === 'solto' ? 'solto' : 'travou'
}

/** O mesmo som não repete antes disto. */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDoMecanismo, number>()

/** Toca um som do mecanismo agora. Devolve se tocou. */
export function tocarSomDoMecanismo(id: SomDoMecanismo): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DO_MECANISMO[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
