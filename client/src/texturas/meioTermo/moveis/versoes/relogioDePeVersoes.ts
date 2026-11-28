/**
 * As versões do RELÓGIO DE PÉ (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`). A
 * 1ª, CLÁSSICO, é o desenho de `MONTADORES` (`montarRelogioDePeClassico`: a caixa e o pêndulo a prumo numa imagem só;
 * o pêndulo balança pelo animador `oscilar`, `ANIMACAO_DO_RELOGIO_DE_PE`, por cima de `montarRelogioDePe`). O
 * QUEBRADO fica aqui: a porta aberta, o pêndulo caído e o vidro trincado. Ele não balança.
 */
import type { VersoesDesenhadas } from '.'
import { montarRelogioDePeQuebrado } from '../relogioDePe'

export const versoesDoRelogioDePe: VersoesDesenhadas = {
  quebrado: montarRelogioDePeQuebrado,
}
