/** O TAMANHO DE CADA CENA PRONTA, em casas. À parte das cenas: a lista dos lugares e a sombra no mapa precisam dele sem levantar nada. Pura. */
import type { TipoDeCena } from '../../types/mapa/lugares'
import type { Ponto } from '../cidade/contas'

export const LADOS_DA_CENA: Readonly<Record<TipoDeCena, Ponto>> = {
  baseNoCeu: [60, 48],
  baseDeTransmissao: [60, 46],
  quadraDieselpunk: [74, 54],
  bairroDoGerador: [108, 82],
}
/** Os andares que a cena também ocupa, contados do andar em que ela é posta. */
export const OUTROS_ANDARES: Readonly<Record<TipoDeCena, readonly number[]>> = { baseNoCeu: [], baseDeTransmissao: [], quadraDieselpunk: [1, 2], bairroDoGerador: [] }
