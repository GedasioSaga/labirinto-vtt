/**
 * As versões do AUTÔMATO (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`). A 1ª, DE
 * CORDA, é o desenho de `MONTADORES` (`montarAutomato`: o boneco de madeira no plinto, com a chave no flanco). Ficam
 * aqui o A VAPOR (o guarda de chapa com o peito de caldeira, o elmo de grade e a chaminé; no catálogo pede ferro e
 * cobre) e o DESMONTADO (o monte no chão). Desenhadas no arquivo do tipo, para as juntas, a cabeça e a chave serem as
 * mesmas. Nenhuma mexe.
 */
import type { VersoesDesenhadas } from '.'
import { montarAutomatoAVapor, montarAutomatoDesmontado } from '../automato'

export const versoesDoAutomato: VersoesDesenhadas = {
  aVapor: montarAutomatoAVapor,
  desmontado: montarAutomatoDesmontado,
}
