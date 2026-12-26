import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/** O som de colher: o galho que estala, a folha que roça e o item que cai na bolsa. Curto e baixo, no canal "efeitos". */
const COLHER: readonly Voz[] = [
  { fonte: 'ruido', inicio: 0, ataque: 0.001, duracao: 0.03, pico: 0.09, filtro: { tipo: 'bandpass', hz: 2600, q: 1.3 } },
  { fonte: 'ruido', inicio: 0.03, ataque: 0.02, duracao: 0.13, pico: 0.07, filtro: { tipo: 'bandpass', hz: 3300, hzFim: 1900, q: 0.8 } },
  { fonte: 'osc', forma: 'sine', hzIni: 175, hzFim: 110, inicio: 0.15, ataque: 0.003, duracao: 0.09, pico: 0.1 },
]

export function tocarSomDeColher(): void {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return
  tocarReceita(saida, COLHER, preferencia.volume)
}
