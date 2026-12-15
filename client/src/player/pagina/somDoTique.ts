/**
 * O SOM DO TIQUE do cronômetro (`Cronometro.tsx`, últimos 10 s): um estalo curto e
 * baixo, que não briga com os sons da mesa. Separado da tela para a jornada
 * (`e2e/cronometro-jornada.spec.ts`) renderizar o mesmo som num
 * `OfflineAudioContext` e medir volume, pico e clique.
 */

const TIQUE_HZ = 1_150
export const TIQUE_MS = 45
const TIQUE_GANHO_MAX = 0.22
/** Subida curta: o ganho saltando de 0 ao topo numa amostra estala. */
const TIQUE_ATAQUE_S = 0.002
/** Fim do decaimento: -80 dB, já mudo quando o oscilador para. */
const TIQUE_FIM_GANHO = 0.0001

/** Agenda um tique em `inicio` (segundos do contexto), no volume de 0 a 1. */
export function montarTique(contexto: BaseAudioContext, inicio: number, volume: number): void {
  const osc = contexto.createOscillator()
  const ganho = contexto.createGain()
  const fim = inicio + TIQUE_MS / 1000
  osc.frequency.value = TIQUE_HZ
  ganho.gain.setValueAtTime(0, inicio)
  ganho.gain.linearRampToValueAtTime(TIQUE_GANHO_MAX * Math.min(1, Math.max(0, volume)), inicio + TIQUE_ATAQUE_S)
  ganho.gain.exponentialRampToValueAtTime(TIQUE_FIM_GANHO, fim)
  osc.connect(ganho).connect(contexto.destination)
  osc.start(inicio)
  osc.stop(fim)
}
