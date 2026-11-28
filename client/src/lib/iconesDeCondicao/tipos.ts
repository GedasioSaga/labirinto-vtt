import type { SimboloDeCondicao } from '../condicoesProprias'
import type { DesenhoDoIcone, PartesDoIcone } from './traco'

/**
 * Um ícone do catálogo grande de pastilhas (pedido de 28/11/2026). As partes (`t`, `c`, `p`, `f`) vão no
 * quadrado de -10 a 10 (`lib/iconesDeCondicao/traco.ts`); quem reusa uma pastilha de fábrica traz o desenho
 * `pronto`.
 */
export interface IconeDoCatalogo extends PartesDoIcone {
  /** O que fica gravado no campo `desenho` da condição. Nunca muda depois de publicado. */
  readonly id: string
  /** O nome que a dica, o leitor de tela e a busca mostram. */
  readonly nome: string
  /** O que mais a busca acha (sinônimos, a condição que costuma usar o ícone), em minúsculas. */
  readonly palavras: readonly string[]
  /** Um dos 14 de antes, no `simbolo`: o que o app de antes desenha no lugar deste. */
  readonly reserva: SimboloDeCondicao
  readonly pronto?: DesenhoDoIcone
}
