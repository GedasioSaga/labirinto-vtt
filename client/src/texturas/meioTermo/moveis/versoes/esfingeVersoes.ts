/**
 * As versões da ESFINGE (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`). A 1ª,
 * INTEIRA, é o desenho do próprio tipo (`montarEsfinge`); aqui fica a EM RUÍNA, desenhada no mesmo arquivo do tipo
 * para o plinto, o corpo e a cabeça serem os mesmos: o rosto caído, a aba do nemes partida no plinto, as rachas, o
 * canto do sudeste desabado e a areia do vento no noroeste e entre as patas.
 */
import type { VersoesDesenhadas } from '.'
import { montarEsfingeEmRuina } from '../esfinge'

export const versoesDoEsfinge: VersoesDesenhadas = {
  emRuina: montarEsfingeEmRuina,
}
