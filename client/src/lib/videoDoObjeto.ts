/**
 * VÍDEO COMO PEÇA DO MAPA (22/12/2026, item 29; `types/mapa/video.ts`): a leitura do arquivo e do fio, e a mudança que a
 * ficha do objeto pede. Sempre mudo e em repetição. O objeto de vídeo é imutável: toda mudança cria outro. Pura.
 */
import { limitarComPasso, type Faixa } from '../regras/faixa'
import type { Prop } from '../types/map'
import type { VideoDoObjeto } from '../types/mapa/video'
import { ehNumeroFinito, isRecord } from './fio/validar'
import { ehRefDeVideo } from './midia'

/** Um dia de vídeo: o teto do segundo em que ele fica parado. */
const PAUSA_MAXIMA_S = 86_400
export const OPACIDADE_DO_VIDEO: Faixa = { minimo: 0.1, maximo: 1, padrao: 1 }
export const PASSO_DA_OPACIDADE_DO_VIDEO = 0.05

/** `midia` torta = `undefined`; `pausadoEm` torto sai (volta a tocar); `opacidade` torta sai; fora da faixa vai ao limite. */
export function lerVideo(valor: unknown): VideoDoObjeto | undefined {
  if (!isRecord(valor) || !ehRefDeVideo(valor.midia)) return undefined
  const { midia, pausadoEm, opacidade } = valor
  return {
    midia,
    ...(ehNumeroFinito(pausadoEm) && pausadoEm >= 0 ? { pausadoEm: Math.min(PAUSA_MAXIMA_S, pausadoEm) } : {}),
    ...(ehNumeroFinito(opacidade) ? { opacidade: limitarComPasso(opacidade, OPACIDADE_DO_VIDEO, PASSO_DA_OPACIDADE_DO_VIDEO) } : {}),
  }
}

/** O objeto do arquivo: vídeo torto sai e a peça fica. Sem o campo, o MESMO objeto. */
export function lerVideoDoObjeto(prop: Prop): Prop {
  if (!Object.hasOwn(prop, 'video')) return prop
  const { video: bruto, ...resto } = prop
  const video = lerVideo(bruto)
  return video === undefined ? resto : { ...resto, video }
}

/** O vídeo como o jogador o recebe: relido, sempre outro objeto. Só vai com a peça que ele já vê (`propForPlayer`). */
export function videoParaJogador(prop: Pick<Prop, 'video'>): VideoDoObjeto | undefined {
  return lerVideo(prop.video)
}

/** O que muda no vídeo. `pausadoEm: null` = volta a tocar. */
export interface MudancaDoVideo {
  midia?: string
  pausadoEm?: number | null
  opacidade?: number
}

/** O objeto com a mudança no vídeo. Mudança que não serve, ou que nada muda: o MESMO objeto. */
export function comVideo(prop: Prop, mudanca: MudancaDoVideo): Prop {
  const antes = prop.video
  const video = lerVideo({
    midia: mudanca.midia ?? antes?.midia,
    pausadoEm: mudanca.pausadoEm === undefined ? antes?.pausadoEm : mudanca.pausadoEm,
    opacidade: mudanca.opacidade ?? antes?.opacidade,
  })
  if (video === undefined) return prop
  // Opacidade cheia é o ausente: não ocupa o arquivo.
  if (video.opacidade === OPACIDADE_DO_VIDEO.maximo) delete video.opacidade
  const igual = antes?.midia === video.midia && antes.pausadoEm === video.pausadoEm && antes.opacidade === video.opacidade
  return igual ? prop : { ...prop, video }
}
