import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DO PAINEL DE SENHA (docs/design/fechaduras/PLANO.md, tipo 3),
 * sintetizados no mesmo Web Audio dos puzzles (`lib/sons`): nada baixado,
 * curtos e baixos, todos abaixo do abafador de 4 kHz do app.
 *
 *   tecla   o bipe curto de cada tecla (é o que mais toca: o mais baixo)
 *   apagar  um bipe que desce (apagar um, ou o visor cheio)
 *   limpou  um bipe que desce mais (Limpar, ou o Difícil esqueceu a entrada)
 *   negado  dois zumbidos graves: senha errada
 *   aceito  dois tons que sobem e o ferrolho que recolhe
 *
 * Medidos offline em docs/design/fechaduras/senha/gerar-provas.mts (LUFS,
 * pico, cliques; o .wav fica nas provas). Respeita o mudo e o volume da mesa.
 */
export type SomDaSenha = 'tecla' | 'apagar' | 'limpou' | 'negado' | 'aceito'

/** O ganho de todas as vozes, acertado pela medida (LUFS e pico da gravação em gerar-provas.mts). */
const GANHO = 1.6

const BRUTAS: Readonly<Record<SomDaSenha, readonly Voz[]>> = {
  tecla: [
    { fonte: 'osc', forma: 'sine', hzIni: 1175, inicio: 0, ataque: 0.003, sustentar: 0.03, duracao: 0.075, pico: 0.16 },
    { fonte: 'osc', forma: 'triangle', hzIni: 2350, inicio: 0, ataque: 0.002, duracao: 0.04, pico: 0.04 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.012, pico: 0.1, filtro: { tipo: 'bandpass', hz: 2600, q: 3 } },
  ],
  apagar: [
    { fonte: 'osc', forma: 'sine', hzIni: 880, hzFim: 700, inicio: 0, ataque: 0.003, sustentar: 0.03, duracao: 0.09, pico: 0.17 },
    { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.01, pico: 0.08, filtro: { tipo: 'bandpass', hz: 2200, q: 3 } },
  ],
  limpou: [
    { fonte: 'osc', forma: 'sine', hzIni: 784, hzFim: 440, inicio: 0, ataque: 0.004, sustentar: 0.06, duracao: 0.18, pico: 0.18 },
    { fonte: 'osc', forma: 'sine', hzIni: 392, hzFim: 262, inicio: 0.06, ataque: 0.006, duracao: 0.16, pico: 0.1 },
  ],
  negado: [
    { fonte: 'osc', forma: 'square', hzIni: 185, inicio: 0, ataque: 0.006, sustentar: 0.12, duracao: 0.17, pico: 0.16, filtro: { tipo: 'lowpass', hz: 1300 } },
    { fonte: 'osc', forma: 'sine', hzIni: 370, inicio: 0, ataque: 0.006, sustentar: 0.12, duracao: 0.17, pico: 0.12 },
    { fonte: 'osc', forma: 'square', hzIni: 165, inicio: 0.22, ataque: 0.006, sustentar: 0.16, duracao: 0.22, pico: 0.16, filtro: { tipo: 'lowpass', hz: 1200 } },
    { fonte: 'osc', forma: 'sine', hzIni: 330, inicio: 0.22, ataque: 0.006, sustentar: 0.16, duracao: 0.22, pico: 0.12 },
  ],
  aceito: [
    { fonte: 'osc', forma: 'sine', hzIni: 988, inicio: 0, ataque: 0.004, sustentar: 0.05, duracao: 0.16, pico: 0.16 },
    { fonte: 'osc', forma: 'sine', hzIni: 1319, inicio: 0.1, ataque: 0.004, sustentar: 0.08, duracao: 0.3, pico: 0.15 },
    { fonte: 'osc', forma: 'sine', hzIni: 2638, inicio: 0.1, ataque: 0.003, duracao: 0.12, pico: 0.025 },
    // O ferrolho elétrico recolhe: um zumbido curto e o baque.
    { fonte: 'ruido', inicio: 0.32, ataque: 0.02, sustentar: 0.12, duracao: 0.2, pico: 0.14, filtro: { tipo: 'bandpass', hz: 700, q: 1.5 } },
    { fonte: 'osc', forma: 'sine', hzIni: 150, hzFim: 105, inicio: 0.5, ataque: 0.004, duracao: 0.22, pico: 0.32 },
    { fonte: 'ruido', inicio: 0.5, ataque: 0.001, duracao: 0.03, pico: 0.2, filtro: { tipo: 'bandpass', hz: 1800, q: 3 } },
  ],
}

const comGanho = (vozes: readonly Voz[]): Voz[] => vozes.map((voz) => ({ ...voz, pico: voz.pico * GANHO }))

export const RECEITAS_DA_SENHA: Readonly<Record<SomDaSenha, readonly Voz[]>> = {
  tecla: comGanho(BRUTAS.tecla),
  apagar: comGanho(BRUTAS.apagar),
  limpou: comGanho(BRUTAS.limpou),
  negado: comGanho(BRUTAS.negado),
  aceito: comGanho(BRUTAS.aceito),
}

/** O mesmo som não repete antes disto (a tecla dobrada de verdade fica em ~70 ms: toca as duas). */
const INTERVALO_MS = 40
const ultimoToque = new Map<SomDaSenha, number>()

/** Toca um som do painel agora. Devolve se tocou. */
export function tocarSomDaSenha(id: SomDaSenha): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(id)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITAS_DA_SENHA[id], preferencia.volume)
  if (tocou) ultimoToque.set(id, agora)
  return tocou
}
