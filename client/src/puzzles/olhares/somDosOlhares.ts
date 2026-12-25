import { obterSaidaDeSom } from '../../lib/sons/contexto'
import type { Voz } from '../../lib/sons/receitas'
import { tocarReceita } from '../../lib/sons/sintetizador'
import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import type { MaterialDosOlhares } from '../tipos'
import { ETAPAS_MAX } from '../tipos'

/**
 * OS SONS de "Cada um vê uma parte" (24/12/2026), sintetizados no Web Audio da
 * mesa (`lib/sons`): nada baixado.
 *
 *   tecla   a tecla desce (o esmalte no latão, ou a pedra no encaixe)
 *   certa   ela trava e acende: um sino por etapa, cada um mais alto que o de antes
 *   errada  a trava recusa e, se o painel embaralha, as teclas viram uma a uma
 *   acerto  a porta: a chave gira e as metades correm, ou a mó rola na pedra
 *
 * Respeita o mudo e o volume gerais da mesa (`somStore`). Não toca antes de um
 * gesto destravar o áudio, e o mesmo som não repete em rajada.
 */
export type SomDosOlhares = 'tecla' | 'certa' | 'errada' | 'viram' | 'acerto'

const ruido = (inicio: number, duracao: number, pico: number, hz: number, q = 1, tipo: 'bandpass' | 'lowpass' = 'bandpass', ataque = 0.002): Voz => ({ fonte: 'ruido', inicio, ataque, duracao, pico, filtro: tipo === 'lowpass' ? { tipo, hz } : { tipo, hz, q } })
const tom = (inicio: number, duracao: number, pico: number, hzIni: number, hzFim?: number, ataque = 0.003): Voz => ({ fonte: 'osc', forma: 'sine', hzIni, ...(hzFim === undefined ? {} : { hzFim }), inicio, ataque, duracao, pico })

/** As teclas viram uma depois da outra (`olhares.css`, `ol-vira`): um estalo por tecla. */
const VIRADAS = 9
const PASSO_DA_VIRADA_S = 0.045

const RECEITAS: Readonly<Record<MaterialDosOlhares, Readonly<Record<Exclude<SomDosOlhares, 'certa'>, readonly Voz[]>>>> = {
  cofre: {
    tecla: [ruido(0, 0.014, 0.2, 2600, 3, 'bandpass', 0.001), tom(0, 0.07, 0.15, 210, 96), ruido(0.045, 0.01, 0.09, 4200, 5, 'bandpass', 0.001)],
    errada: [tom(0, 0.2, 0.2, 128, 74), ruido(0, 0.05, 0.12, 620, 1.4), ruido(0.07, 0.05, 0.1, 480, 1.2)],
    viram: Array.from({ length: VIRADAS }, (_, i) => ruido(0.06 + i * PASSO_DA_VIRADA_S, 0.02, 0.26 - i * 0.014, 1900 + (i % 3) * 520, 4, 'bandpass', 0.001)),
    acerto: [
      // A chave gira: três dentes, e a trava solta.
      ruido(0.04, 0.02, 0.14, 1700, 4), ruido(0.13, 0.02, 0.14, 1900, 4), ruido(0.22, 0.02, 0.15, 2100, 4),
      tom(0.32, 0.3, 0.24, 96, 48), ruido(0.32, 0.05, 0.16, 900, 1.2),
      // As metades correm no trilho e batem no fim.
      ruido(0.36, 0.52, 0.22, 360, 0.8, 'bandpass', 0.12), tom(0.9, 0.3, 0.2, 82, 44), ruido(0.9, 0.05, 0.1, 700, 1),
      // O brilho lá de dentro.
      tom(0.86, 1.5, 0.05, 523.25, undefined, 0.02), tom(0.94, 1.4, 0.045, 659.25, undefined, 0.02), tom(1.02, 1.4, 0.04, 783.99, undefined, 0.02), tom(1.1, 1.5, 0.03, 1046.5, undefined, 0.02),
    ],
  },
  pedra: {
    tecla: [ruido(0, 0.05, 0.13, 760, 1.1), tom(0, 0.1, 0.18, 140, 62), ruido(0.05, 0.02, 0.08, 1500, 2.4)],
    errada: [tom(0, 0.24, 0.22, 96, 52), ruido(0, 0.12, 0.13, 300, 0.9), ruido(0.1, 0.08, 0.08, 520, 1.2)],
    viram: Array.from({ length: VIRADAS }, (_, i) => ruido(0.06 + i * PASSO_DA_VIRADA_S, 0.045, 0.24 - i * 0.013, 620 + (i % 3) * 160, 1.6, 'bandpass', 0.004)),
    acerto: [
      // A mó solta e rola: um ronco que cresce, com os trancos da pedra.
      tom(0.02, 0.34, 0.24, 70, 38), ruido(0.02, 0.1, 0.14, 420, 1),
      ruido(0.14, 0.86, 0.32, 190, 0.8, 'lowpass', 0.24), ruido(0.3, 0.07, 0.18, 340, 1.2), ruido(0.52, 0.07, 0.2, 300, 1.2), ruido(0.74, 0.07, 0.18, 320, 1.2),
      tom(1.0, 0.36, 0.24, 62, 34), ruido(1.0, 0.09, 0.12, 380, 1),
      // O cristal canta.
      tom(0.96, 1.7, 0.05, 440, undefined, 0.03), tom(1.04, 1.6, 0.045, 659.25, undefined, 0.03), tom(1.12, 1.6, 0.035, 987.77, undefined, 0.03),
    ],
  },
}

/** A escala dos sinos, um por etapa (pentatônica: qualquer parada soa inteira). */
const SINOS_HZ: readonly number[] = [392, 440, 523.25, 587.33, 659.25, 783.99, 880, 1046.5]

function certa(material: MaterialDosOlhares, etapa: number): readonly Voz[] {
  const hz = (SINOS_HZ[Math.min(SINOS_HZ.length, Math.max(1, etapa)) - 1] ?? 392) * (material === 'pedra' ? 0.75 : 1)
  return [ruido(0, 0.012, 0.1, material === 'pedra' ? 900 : 2400, 3, 'bandpass', 0.001), tom(0.01, 0.75, 0.12, hz, undefined, 0.004), tom(0.01, 0.4, 0.045, hz * (material === 'pedra' ? 2 : 2.76), undefined, 0.003), tom(0.02, 0.5, 0.03, hz * 2, undefined, 0.004)]
}

/** A receita inteira de um som: quem mede (o estúdio de provas) toca a mesma que a tela. */
export function receitaDosOlhares(som: SomDosOlhares, material: MaterialDosOlhares, etapa = 1): readonly Voz[] {
  return som === 'certa' ? certa(material, Math.min(ETAPAS_MAX, etapa)) : RECEITAS[material][som]
}

/** O mesmo som não repete antes disto (a rede repetindo a vista). */
const INTERVALO_MS = 60
const ultimoToque = new Map<SomDosOlhares, number>()

/** Toca um som do painel agora. Devolve se tocou. */
export function tocarSomDosOlhares(som: SomDosOlhares, material: MaterialDosOlhares, etapa = 1): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (estaCalado(preferencia)) return false
  const agora = performance.now()
  const anterior = ultimoToque.get(som)
  if (anterior !== undefined && agora - anterior < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, receitaDosOlhares(som, material, etapa), preferencia.volume)
  if (tocou) ultimoToque.set(som, agora)
  return tocou
}
