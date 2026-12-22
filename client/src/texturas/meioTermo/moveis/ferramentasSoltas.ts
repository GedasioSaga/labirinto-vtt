/**
 * FERRAMENTAS DE BANCADA vistas de cima (22/12/2026, família "Miudezas de mesa" do item 16 do goal): quatro ferramentas
 * largadas no tampo, cada uma num giro (o serrote pequeno, o martelo, a tenaz e o formão), e uns pregos em volta. Vai em
 * cima da bancada, da mesa, do barril ou no chão da oficina: até aqui só havia ferramenta presa no desenho da bancada.
 *
 * O que manda é a SILHUETA de cada uma: a folha clara do serrote com o cabo vazado, o T do martelo, a boca redonda da
 * tenaz. As quatro não se amontoam: só a haste da tenaz passa por baixo do cabo do martelo, e é essa sombra que diz que
 * foram largadas ali, e não arrumadas num painel.
 *
 * A 25% de zoom sobram três riscos cruzados, claros e escuros, em cima da mesa: "tem ferramenta aqui".
 *
 * Material: `cabo` (a madeira dos cabos; a ficha entra crua e clara, para o cabo não sumir no tampo de madeira). O ferro
 * e o aço são fixos. As outras versões estão em `versoes/ferramentasSoltasVersoes.ts`.
 */
import type { MontarMovel } from './contexto'
import type { Ponto } from './formas'
import { madeiraCrua } from './apoioDosCaixotes'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO, formao, martelo, prego, serrote, tenaz } from './apoioDasMiudezasDeMesa'

/** A medida de partida (px do protótipo): 0,6 x 0,4 casa. */
export const PEGADA_DAS_FERRAMENTAS: Ponto = [33.6, 22.4]

export const montarFerramentasSoltas: MontarMovel = (c, cena) => {
  const cabo = madeiraCrua(c.m.cabo)
  cena.corDoPiso = ESCURO_DO_FERRO
  noTamanho(c, cena, PEGADA_DAS_FERRAMENTAS, (alvo) => {
    formao(c, alvo, { x: -8.4, y: -8.6, ang: -0.08 }, cabo, 8110)
    serrote(c, alvo, { x: -4.4, y: 0.2, ang: -0.66 }, cabo, 8120)
    tenaz(c, alvo, { x: 6, y: 6.1, ang: -0.1 }, 8130)
    martelo(c, alvo, { x: 7.2, y: 0.2, ang: -1.05 }, cabo, 8140)
    prego(c, alvo, { x: 1.6, y: 0.4, ang: -0.95 }, 8150)
    prego(c, alvo, { x: 14.2, y: -8.8, ang: 0.6 }, 8152)
    prego(c, alvo, { x: -14.4, y: -4, ang: 0.5 }, 8154)
    prego(c, alvo, { x: -8.2, y: -4.4, ang: 0.1 }, 8156)
  })
}
