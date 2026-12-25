import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { MaterialDaBalanca } from '../tipos'

/**
 * OS SONS DA BALANÇA (25/12/2026), sintetizados no Web Audio da mesa
 * (`lib/sons`): nada baixado.
 *
 *   poe     a peça pousa: metal no metal, ou pedra no bronze
 *   pesa    a alavanca solta, as correntes correm e o prato assenta
 *   igual   o fiel para no meio: um sino limpo, que diz "empatou" sem olhar
 *   errada  a tampa recusa
 *   acerto  a tampa corre e o que estava guardado brilha
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`).
 */
export type SomDaBalanca = 'poe' | 'pesa' | 'igual' | 'errada' | 'acerto'

const ruido = (inicio: number, duracao: number, pico: number, hz: number, q = 1, tipo: 'bandpass' | 'lowpass' = 'bandpass', ataque = 0.002): Voz => ({ fonte: 'ruido', inicio, ataque, duracao, pico, filtro: tipo === 'lowpass' ? { tipo, hz } : { tipo, hz, q } })
const tom = (inicio: number, duracao: number, pico: number, hzIni: number, hzFim?: number, ataque = 0.003): Voz => ({ fonte: 'osc', forma: 'sine', hzIni, ...(hzFim === undefined ? {} : { hzFim }), inicio, ataque, duracao, pico })

/** Os elos das correntes: estalos miúdos que rareiam conforme o prato assenta (a mola de `balanca.css` dura 1,15 s). */
const correntes = (hz: number, pico: number): Voz[] => [0.1, 0.16, 0.21, 0.27, 0.34, 0.43, 0.56, 0.72].map((quando, i) => ruido(quando, 0.018, pico * (1 - i * 0.09), hz + (i % 3) * hz * 0.22, 5, 'bandpass', 0.001))

const RECEITAS: Readonly<Record<MaterialDaBalanca, Readonly<Record<SomDaBalanca, readonly Voz[]>>>> = {
  mercador: {
    poe: [ruido(0, 0.012, 0.14, 3800, 4, 'bandpass', 0.001), tom(0, 0.16, 0.07, 2093, undefined, 0.001), tom(0, 0.1, 0.05, 3322, undefined, 0.001), tom(0, 0.06, 0.1, 240, 130)],
    pesa: [ruido(0, 0.03, 0.2, 1500, 3), tom(0, 0.09, 0.16, 190, 90), ...correntes(3200, 0.2), tom(0.3, 0.24, 0.14, 120, 72), ruido(0.3, 0.05, 0.1, 700, 1.2)],
    igual: [tom(0.7, 1.1, 0.1, 1046.5, undefined, 0.004), tom(0.7, 0.7, 0.05, 1567.98, undefined, 0.004)],
    errada: [tom(0, 0.2, 0.2, 128, 74), ruido(0, 0.05, 0.13, 620, 1.4), ruido(0.07, 0.05, 0.1, 480, 1.2)],
    acerto: [
      ruido(0.05, 0.02, 0.15, 1900, 4), tom(0.16, 0.24, 0.22, 110, 56), ruido(0.16, 0.05, 0.16, 900, 1.2),
      ruido(0.22, 0.5, 0.2, 420, 0.8, 'bandpass', 0.1), tom(0.74, 0.26, 0.18, 92, 50),
      // As moedas escorregam lá dentro.
      ...[0.8, 0.86, 0.95, 1.07, 1.22].map((quando, i) => tom(quando, 0.22, 0.05, 2093 + (i % 3) * 420, undefined, 0.001)),
      tom(0.78, 1.4, 0.05, 523.25, undefined, 0.02), tom(0.86, 1.3, 0.045, 659.25, undefined, 0.02), tom(0.94, 1.3, 0.04, 783.99, undefined, 0.02),
    ],
  },
  templo: {
    poe: [ruido(0, 0.02, 0.13, 1700, 2.4, 'bandpass', 0.001), tom(0, 0.09, 0.14, 210, 104), tom(0, 0.14, 0.035, 1318.5, undefined, 0.001)],
    pesa: [ruido(0, 0.05, 0.18, 820, 1.8), tom(0, 0.12, 0.2, 130, 62), ...correntes(2100, 0.2), tom(0.3, 0.3, 0.16, 96, 56), ruido(0.3, 0.07, 0.1, 460, 1.1)],
    igual: [tom(0.7, 1.4, 0.1, 659.25, undefined, 0.006), tom(0.7, 0.9, 0.05, 987.77, undefined, 0.006)],
    errada: [tom(0, 0.24, 0.22, 96, 52), ruido(0, 0.12, 0.14, 300, 0.9), ruido(0.1, 0.08, 0.09, 520, 1.2)],
    acerto: [
      tom(0.1, 0.3, 0.22, 84, 44), ruido(0.1, 0.09, 0.14, 420, 1),
      ruido(0.2, 0.54, 0.3, 200, 0.8, 'lowpass', 0.14), tom(0.76, 0.32, 0.22, 66, 36), ruido(0.76, 0.08, 0.12, 380, 1),
      tom(0.8, 1.7, 0.05, 440, undefined, 0.03), tom(0.9, 1.6, 0.045, 659.25, undefined, 0.03), tom(1.0, 1.6, 0.035, 987.77, undefined, 0.03),
    ],
  },
}

/** A receita inteira de um som: quem mede (o estúdio de provas) toca a mesma que a tela. */
export function receitaDaBalanca(som: SomDaBalanca, material: MaterialDaBalanca): readonly Voz[] {
  return RECEITAS[material][som]
}

/** O mesmo som não repete antes disto (a rede repetindo a vista). */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDaBalanca, number>()

/** Toca um som da balança agora. Devolve se tocou. */
export function tocarSomDaBalanca(som: SomDaBalanca, material: MaterialDaBalanca): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(som)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, receitaDaBalanca(som, material), preferencia.volume)
  if (tocou) ultimoToque.set(som, agora)
  return tocou
}
