import type { MolduraNaTela } from '../../../types/mapa/visualDasFichas'
import { TOKEN_FRAME_WIDTH } from '../../constants'
import { raioDaFotoNaMoldura } from './pintura'

/** A largura do aro a 100%, em partes do raio da ficha: cabe o enfeite, e o rosto ainda manda. */
const FAIXA_DO_ARO = 0.18

/**
 * AS MEDIDAS DA MOLDURA (22/12/2026, item 33). O raio de fora é sempre o da ficha: a seleção, a vez e o lado da batalha
 * encostam no mesmo lugar, com moldura ou sem.
 */
export function faixaDaMoldura(raio: number, moldura: MolduraNaTela): number {
  // Nunca mais fina que o aro liso de antes, senão a ficha pequena fica sem moldura.
  return Math.max(TOKEN_FRAME_WIDTH, (raio * FAIXA_DO_ARO * moldura.grossura) / 100)
}

/** O raio em que a foto é recortada. Sem moldura, a conta do aro liso de sempre. */
export function raioDaFoto(raio: number, moldura: MolduraNaTela | null): number {
  if (moldura === null) return Math.max(1, raio - TOKEN_FRAME_WIDTH)
  return Math.max(1, raioDaFotoNaMoldura(moldura.id, raio, faixaDaMoldura(raio, moldura)))
}
