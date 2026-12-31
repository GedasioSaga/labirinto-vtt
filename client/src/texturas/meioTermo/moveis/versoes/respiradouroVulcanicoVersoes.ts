/**
 * As versões do RESPIRADOURO VULCÂNICO (lote L09 do plano de arte por tema, 28/11/2026,
 * `docs/design/arte-temas/PLANO.md`). A 1ª, ATIVO, é o desenho de `MONTADORES` (`montarRespiradouroVulcanico`: a lava
 * acesa na garganta; o vapor é do animador `vapor`, `ANIMACAO_DO_RESPIRADOURO_VULCANICO`). Ficam aqui o ADORMECIDO, com a
 * garganta tampada pela crosta fria e sem vapor, e o SÓ FUMAÇA (30/12/2026), com a garganta vazia e a fumaça saindo dela.
 * Desenhadas no arquivo do tipo, para a crosta e o cone serem os mesmos.
 */
import type { VersoesDesenhadas } from '.'
import { montarRespiradouroVulcanicoAdormecido, montarRespiradouroVulcanicoSoFumaca } from '../respiradouroVulcanico'

export const versoesDoRespiradouroVulcanico: VersoesDesenhadas = {
  adormecido: montarRespiradouroVulcanicoAdormecido,
  soFumaca: montarRespiradouroVulcanicoSoFumaca,
}
