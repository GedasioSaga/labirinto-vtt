/**
 * O SOM DA FRASE do Narrador (`NarracaoNaTela.tsx`): duas notas graves e macias, a segunda logo atrás da primeira, que somem em
 * pouco mais de um segundo. Separado da tela para a jornada (`e2e/narracao-na-tela.spec.ts`) o desenhar num `OfflineAudioContext`
 * e medir volume, pico e clique.
 */
import { fatorSoDoCanal, useSomStore } from '../../stores/somStore'

export const SOM_DA_NARRACAO_MS = 1400

/** Ré e lá: a quinta não pede resposta, então não compete com a música da mesa. */
const NOTAS: readonly { hz: number; atraso: number; ganho: number }[] = [
  { hz: 146.83, atraso: 0, ganho: 0.2 },
  { hz: 220, atraso: 0.14, ganho: 0.12 },
]
/** A subida longa tira o ataque: a frase chega, não bate. */
const ATAQUE_S = 0.09
/** Fim do decaimento, já mudo quando o oscilador para (-80 dB). */
const FIM_GANHO = 0.0001

/** Agenda o som em `inicio` (segundos do contexto), no volume de 0 a 1. */
export function montarSomDaNarracao(contexto: BaseAudioContext, inicio: number, volume: number): void {
  const nivel = Math.min(1, Math.max(0, volume))
  const fim = inicio + SOM_DA_NARRACAO_MS / 1000
  for (const { hz, atraso, ganho: topo } of NOTAS) {
    const osc = contexto.createOscillator()
    const ganho = contexto.createGain()
    osc.type = 'triangle'
    osc.frequency.value = hz
    ganho.gain.setValueAtTime(FIM_GANHO, inicio + atraso)
    ganho.gain.linearRampToValueAtTime(Math.max(FIM_GANHO, topo * nivel), inicio + atraso + ATAQUE_S)
    ganho.gain.exponentialRampToValueAtTime(FIM_GANHO, fim)
    osc.connect(ganho).connect(contexto.destination)
    osc.start(inicio + atraso)
    osc.stop(fim)
  }
}

let audio: AudioContext | null = null

/** `som` = o ajuste do mestre em %, vezes os efeitos sonoros dela. Sem áudio no navegador (ou bloqueado), fica só na tela. */
export function tocarNarracao(som: number): void {
  const volume = (som / 100) * fatorSoDoCanal(useSomStore.getState(), 'efeitos')
  if (!(volume > 0)) return
  try {
    audio ??= new AudioContext()
    montarSomDaNarracao(audio, audio.currentTime, volume)
  } catch {
    // Sem Web Audio: a frase sobe calada.
  }
}
