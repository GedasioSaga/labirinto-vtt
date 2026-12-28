import { obterSaidaDeSom } from '../sons/contexto'
import type { Voz } from '../sons/receitas'
import { tocarReceita } from '../sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'

/**
 * OS SONS DO ECO DO MECANISMO (27/12/2026), sintetizados no Web Audio como os outros (`lib/sons`):
 *
 *   raspa  perto: a pedra pesada corre no trilho por uns 2 s e assenta com um baque
 *   baque  longe: o mesmo peso ouvido através das paredes, só o grave
 *
 * Pelo canal "efeitos", com o mudo e o volume dele, e só depois de um gesto (o navegador exige).
 *
 * O volume (medido em 27/12/2026, sem ouvir): com a barra cheia o pico fica abaixo de -6 dBFS e nada corta; na barra de fábrica a pedra
 * sai a uns -38 LUFS, perto das estátuas (`puzzles/estatuas/somDasEstatuas.ts`), e o baque de longe, 4 abaixo.
 */
export type SomDoEco = 'raspa' | 'baque'

/** Começou do "arrasta" das estátuas, esticado para o tempo de uma porta de pedra. */
export const RECEITAS_DO_ECO: Readonly<Record<SomDoEco, readonly Voz[]>> = {
  raspa: [
    { fonte: 'ruido', inicio: 0, ataque: 0.18, sustentar: 1.45, duracao: 2, pico: 0.8, filtro: { tipo: 'bandpass', hz: 210, hzFim: 260, q: 0.9 } },
    { fonte: 'ruido', inicio: 0.06, ataque: 0.2, sustentar: 1.3, duracao: 1.85, pico: 0.6, filtro: { tipo: 'bandpass', hz: 1300, hzFim: 1000, q: 2.2 } },
    { fonte: 'osc', forma: 'sine', hzIni: 52, hzFim: 46, vibrato: { hz: 11, profundidade: 5 }, inicio: 0.05, ataque: 0.2, sustentar: 1.2, duracao: 1.9, pico: 0.14 },
    { fonte: 'osc', forma: 'sine', hzIni: 96, hzFim: 52, inicio: 1.66, ataque: 0.004, duracao: 0.42, pico: 0.4 },
    { fonte: 'ruido', inicio: 1.66, ataque: 0.002, duracao: 0.09, pico: 0.22, filtro: { tipo: 'lowpass', hz: 900 } },
  ],
  baque: [
    { fonte: 'osc', forma: 'sine', hzIni: 88, hzFim: 44, inicio: 0, ataque: 0.012, duracao: 0.7, pico: 0.45 },
    { fonte: 'ruido', inicio: 0, ataque: 0.02, duracao: 0.55, pico: 0.7, filtro: { tipo: 'lowpass', hz: 190 } },
    { fonte: 'ruido', inicio: 0.08, ataque: 0.1, duracao: 0.72, pico: 0.3, filtro: { tipo: 'bandpass', hz: 130, q: 1 } },
  ],
}

/** A receita na força que o mestre deu ao som, de 0 a 1. */
export const vozesDoEco = (som: SomDoEco, forca: number): Voz[] => RECEITAS_DO_ECO[som].map((voz) => ({ ...voz, pico: voz.pico * forca }))

/** O mesmo som não repete antes disto (duas alavancas puxadas juntas). */
const INTERVALO_MS = 80
const ultimoToque = new Map<SomDoEco, number>()

/** Toca agora. Devolve se tocou. */
export function tocarEco(som: SomDoEco, forca = 1): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (forca <= 0 || estaCalado(preferencia)) return false
  const agora = performance.now()
  if (agora - (ultimoToque.get(som) ?? -Infinity) < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, vozesDoEco(som, forca), preferencia.volume)
  if (tocou) ultimoToque.set(som, agora)
  return tocou
}
