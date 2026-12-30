/**
 * As versões da CALDEIRA A VAPOR (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`). A
 * 1ª, LIGADA, é o desenho de `MONTADORES` (`montarCaldeiraAVapor`: a brasa na grelha e o bafo no chão; o vapor sai da
 * chaminé pelo animador `vapor`, `ANIMACAO_DO_CALDEIRA_A_VAPOR`). A FRIA fica aqui: a cinza na grelha, o ponteiro do
 * manômetro no zero e sem vapor. Desenhadas no arquivo do tipo, para o corpo e a fornalha serem os mesmos.
 */
import type { VersoesDesenhadas } from '.'
import { montarCaldeiraAVaporFria } from '../caldeiraAVapor'
import { soOsDesenhos, VERSOES_NOVAS_DE_ANTES } from '../vapor/indice'

export const versoesDoCaldeiraAVapor: VersoesDesenhadas = {
  fria: montarCaldeiraAVaporFria,
  ...soOsDesenhos(VERSOES_NOVAS_DE_ANTES.caldeiraAVapor),
}
