import { luzesComAtmosfera } from '../../regras/atmosfera/noClima'
import type { Periodo } from '../../types/map'
import type { NumerosDaAtmosfera } from '../../types/mapa/atmosfera'
import { canais, corDoHex, type Tinta } from '../luz/partePura'

/** O mestre vê a luz da atmosfera quase cheia: a noite comum fica a meia força para ele trabalhar, mas esta é a cara que ele escolheu. */
export const ATMOSFERA_NO_EDITOR = 0.8

const LUMA = [0.299, 0.587, 0.114] as const
/** Abaixo disto o mapa some: a hora e a atmosfera juntas param aqui. */
const CLARIDADE_MINIMA = 0.16

/**
 * A tinta da hora com a da atmosfera. As duas multiplicam; `alfa` é quanto da atmosfera esta tela mostra (o editor, menos que a jogadora). A
 * tinta volta com opacidade 1: a de cada uma já entrou na cor.
 */
export function tintaComAtmosfera(tinta: Tinta | null, periodo: Periodo, n: Pick<NumerosDaAtmosfera, 'luz' | 'corDaLuz' | 'nuvens'>, alfa: number): Tinta | null {
  if (n.luz <= 0) return tinta
  const daHora = tinta === null ? [1, 1, 1] : canais(tinta.rgb).map((v) => 1 + (v / 255 - 1) * tinta.alfa)
  const daLuz = canais(corDoHex(n.corDaLuz)).map((v) => 1 + (v / 255 - 1) * n.luz * alfa)
  const juntas = daHora.map((v, i) => v * daLuz[i])
  const clara = juntas.reduce((soma, v, i) => soma + v * LUMA[i], 0)
  const sobe = clara >= CLARIDADE_MINIMA ? 1 : CLARIDADE_MINIMA / Math.max(0.02, clara)
  const [r, g, b] = juntas.map((v) => Math.round(Math.min(1, v * sobe) * 255))
  return { periodo: tinta?.periodo ?? periodo, rgb: (r << 16) | (g << 8) | b, alfa: 1, fatorDaLuz: Math.max(tinta?.fatorDaLuz ?? 0, luzesComAtmosfera(n)) }
}
