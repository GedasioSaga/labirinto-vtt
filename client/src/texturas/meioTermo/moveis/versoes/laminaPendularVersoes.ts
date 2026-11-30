/**
 * As versões da LÂMINA PENDULAR (lote L02 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`).
 * A 1ª, PARADA, é o desenho de `MONTADORES` (`montarLaminaPendularParada`: a viga e a lâmina a prumo numa imagem só).
 * A BALANÇANDO, no mapa, é a parte parada (a viga, a chapa, o eixo e o sulco no chão, `montarLaminaPendular`) com o
 * braço e a lâmina de `montarLaminaPendularQueMexe` por cima, no animador `oscilar` em volta do eixo
 * (`ANIMACAO_DO_LAMINA_PENDULAR`). Com "menos movimento" a peça fica a prumo, e a imagem fica igual à da PARADA.
 */
import type { VersoesDesenhadas } from '.'
import { montarLaminaPendularParada } from '../laminaPendular'

/**
 * A imagem INTEIRA da Balançando (29/11/2026) é a parte parada mais o braço e a lâmina no repouso, a prumo, como em
 * todo móvel que mexe: é a do catálogo e a da 3/4 (que não mexe). Só com a parte parada, o catálogo mostrava a viga
 * sem o braço. No mapa (vista de cima), a parte parada fica embaixo e o braço balança por cima (`pecasQueMexem.ts`).
 */
export const versoesDoLaminaPendular: VersoesDesenhadas = {
  balancando: montarLaminaPendularParada,
}
