/**
 * As versões da COLUNA EGÍPCIA (lote L12 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`). A
 * 1ª, INTEIRA, é o desenho do próprio tipo (`montarColunaEgipcia`); aqui fica a QUEBRADA, desenhada no mesmo arquivo
 * do tipo para a base e o fuste serem os mesmos: o fuste partido em dentes pouco acima do meio, o sino do capitel caído
 * ao pé e as lascas em volta da base.
 */
import type { VersoesDesenhadas } from '.'
import { montarColunaEgipciaQuebrada } from '../colunaEgipcia'

export const versoesDoColunaEgipcia: VersoesDesenhadas = {
  quebrada: montarColunaEgipciaQuebrada,
}
