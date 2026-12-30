/**
 * As versões da ENGRENAGEM (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`). A 1ª,
 * SIMPLES, é o desenho de `MONTADORES` (`montarEngrenagemSimples`: o pé em cruz e a roda em repouso numa imagem só).
 * As outras ficam aqui, cada uma inteira, com as rodas em repouso: é a imagem de "menos movimento" e a que fica
 * debaixo das rodas que giram (`PECAS_QUE_GIRAM_DA_ENGRENAGEM[versao]`, por cima de `PARTES_PARADAS_DA_ENGRENAGEM`).
 * Desenhadas no arquivo do tipo, para o pé, o mancal e a roda serem os mesmos nas três.
 */
import type { VersoesDesenhadas } from '.'
import { montarEngrenagemComCatraca, montarEngrenagemGigante, montarEngrenagemGrande, montarEngrenagemPar, montarEngrenagemPequena, montarEngrenagemQuebrada } from '../engrenagem'

export const versoesDoEngrenagem: VersoesDesenhadas = {
  par: montarEngrenagemPar,
  catraca: montarEngrenagemComCatraca,
  pequena: montarEngrenagemPequena,
  grande: montarEngrenagemGrande,
  gigante: montarEngrenagemGigante,
  quebrada: montarEngrenagemQuebrada,
}
