import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DO SELO RÚNICO (docs/design/fechaduras/PLANO.md, tipo 5),
 * sintetizados no mesmo Web Audio dos puzzles (`lib/sons`): pedra, nada de
 * metal. Tudo abaixo de 4 kHz, curto e baixo, porque o giro toca dezenas de
 * vezes numa tentativa.
 *
 *   giro      um anel de pedra anda um passo: um raspar surdo e um toque grave
 *   arrasto   o vizinho foi junto: um segundo raspar, mais grave e logo depois
 *             (é o som que ensina a regra sem dizer)
 *   alinhou   uma ᛟ chegou à marca: um sino de pedra baixo
 *   abriu     a coluna acende, a laje desliza e assenta
 *   falhou    o tempo acabou: as runas apagam, um tom que desce
 *
 * Medidos offline em docs/design/fechaduras/runas/gerar-provas.mts (LUFS, pico,
 * cliques; o .wav fica em docs/design/fechaduras/provas/). Respeita o mudo e o
 * volume da mesa.
 */
export type SomDasRunas = 'giro' | 'arrasto' | 'alinhou' | 'abriu' | 'falhou'

/** O ganho de todas as vozes, acertado pela medida (LUFS e pico da gravação em gerar-provas.mts). */
const GANHO = 2.4

/** Um sino de pedra: parciais graves, o agudo morre antes. */
function sino(hz: number, inicio: number, duracao: number, pico: number): Voz[] {
  return [
    { fonte: 'osc', forma: 'sine', hzIni: hz, inicio, ataque: 0.004, duracao, pico },
    { fonte: 'osc', forma: 'sine', hzIni: hz * 2, inicio, ataque: 0.004, duracao: duracao * 0.7, pico: pico * 0.45 },
    { fonte: 'osc', forma: 'sine', hzIni: hz * 2.76, inicio, ataque: 0.003, duracao: duracao * 0.4, pico: pico * 0.18 },
  ]
}

const BRUTAS: Readonly<Record<SomDasRunas, readonly Voz[]>> = {
  giro: [
    { fonte: 'ruido', inicio: 0, ataque: 0.012, sustentar: 0.05, duracao: 0.16, pico: 0.2, filtro: { tipo: 'bandpass', hz: 520, q: 1.4 } },
    { fonte: 'osc', forma: 'sine', hzIni: 150, hzFim: 120, inicio: 0.1, ataque: 0.004, duracao: 0.12, pico: 0.2 },
  ],
  arrasto: [
    { fonte: 'ruido', inicio: 0.04, ataque: 0.015, sustentar: 0.06, duracao: 0.18, pico: 0.17, filtro: { tipo: 'bandpass', hz: 330, q: 1.2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 115, hzFim: 95, inicio: 0.15, ataque: 0.005, duracao: 0.12, pico: 0.17 },
  ],
  alinhou: sino(220, 0, 0.55, 0.13),
  abriu: [
    ...sino(220, 0, 0.7, 0.12),
    ...sino(329.63, 0.12, 0.7, 0.1),
    { fonte: 'ruido', inicio: 0.25, ataque: 0.08, sustentar: 0.35, duracao: 0.6, pico: 0.22, filtro: { tipo: 'lowpass', hz: 520 } },
    { fonte: 'osc', forma: 'sine', hzIni: 95, hzFim: 62, inicio: 0.82, ataque: 0.008, duracao: 0.35, pico: 0.36 },
  ],
  falhou: [
    { fonte: 'osc', forma: 'sine', hzIni: 196, hzFim: 110, inicio: 0, ataque: 0.01, duracao: 0.5, pico: 0.24 },
    { fonte: 'ruido', inicio: 0, ataque: 0.02, duracao: 0.25, pico: 0.1, filtro: { tipo: 'lowpass', hz: 600 } },
  ],
}

const comGanho = (vozes: readonly Voz[]): Voz[] => vozes.map((voz) => ({ ...voz, pico: voz.pico * GANHO }))

export const RECEITAS_DAS_RUNAS: Readonly<Record<SomDasRunas, readonly Voz[]>> = {
  giro: comGanho(BRUTAS.giro),
  arrasto: comGanho(BRUTAS.arrasto),
  alinhou: comGanho(BRUTAS.alinhou),
  abriu: comGanho(BRUTAS.abriu),
  falhou: comGanho(BRUTAS.falhou),
}

/** O mesmo som não repete antes disto (giros muito seguidos não viram metralhadora). */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDasRunas, number>()

/** Toca um som do selo agora. Devolve se tocou. */
export function tocarSomDasRunas(id: SomDasRunas): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DAS_RUNAS[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
