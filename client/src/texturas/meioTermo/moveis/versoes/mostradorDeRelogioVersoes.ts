/**
 * As versões do MOSTRADOR DE RELÓGIO (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`).
 * A 1ª, INTEIRO, é o desenho de `MONTADORES` (`montarMostradorDeRelogioInteiro`: os ponteiros em dez e dez numa imagem
 * só; os dois giram pelo animador `girar` por cima de `montarMostradorDeRelogio`, ver
 * `PECAS_QUE_GIRAM_DO_MOSTRADOR_DE_RELOGIO`). O QUEBRADO fica aqui: o naco do aro no chão, os vidros faltando e
 * trincados, só o ponteiro dos minutos, pendurado. Ele não mexe.
 */
import type { VersoesDesenhadas } from '.'
import { montarMostradorDeRelogioQuebrado } from '../mostradorDeRelogio'

export const versoesDoMostradorDeRelogio: VersoesDesenhadas = {
  quebrado: montarMostradorDeRelogioQuebrado,
}
