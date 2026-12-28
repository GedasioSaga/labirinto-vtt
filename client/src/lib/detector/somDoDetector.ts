import { estaCalado, preferenciaDoCanal } from '../../stores/somStore'
import { obterSaidaDeSom } from '../sons/contexto'
import type { Voz } from '../sons/receitas'
import { tocarReceita } from '../sons/sintetizador'

/**
 * O APITO DO PÓRTICO DETECTOR (28/12/2026): dois bipes curtos, sintetizados no Web Audio como os outros (`lib/sons`). Pelo canal
 * "efeitos", com o mudo e o volume dele, e só depois de um gesto (o navegador exige).
 */
const BIPE_HZ = 1568
/** Do começo de um bipe ao do outro. */
const ENTRE_BIPES_S = 0.19
const BIPE_S = 0.13

/** A nota e uma oitava acima bem baixa, para o bipe soar de aparelho e não de flauta. */
const bipe = (inicio: number): readonly Voz[] => [
  { fonte: 'osc', forma: 'triangle', hzIni: BIPE_HZ, inicio, ataque: 0.004, sustentar: 0.085, duracao: BIPE_S, pico: 0.26 },
  { fonte: 'osc', forma: 'sine', hzIni: BIPE_HZ * 2, inicio, ataque: 0.004, sustentar: 0.07, duracao: BIPE_S, pico: 0.05 },
]
export const RECEITA_DO_APITO: readonly Voz[] = [...bipe(0), ...bipe(ENTRE_BIPES_S)]

/** O mesmo pórtico não apita de novo antes disto: o grupo que passa em fila não vira uma metralhadora. */
const INTERVALO_MS = 600
const ultimoApito = new Map<string, number>()

/** Apita agora, na força que o mestre deu (0 a 1). Devolve se tocou. */
export function tocarApito(porticoId: string, forca: number): boolean {
  const preferencia = preferenciaDoCanal('efeitos')
  if (forca <= 0 || estaCalado(preferencia)) return false
  const agora = performance.now()
  if (agora - (ultimoApito.get(porticoId) ?? -Infinity) < INTERVALO_MS) return false
  const saida = obterSaidaDeSom()
  if (saida === null || saida.ctx.state !== 'running') return false
  const tocou = tocarReceita(saida, RECEITA_DO_APITO.map((voz) => ({ ...voz, pico: voz.pico * forca })), preferencia.volume)
  if (tocou) ultimoApito.set(porticoId, agora)
  return tocou
}
