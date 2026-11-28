/**
 * As versões da ESFERA ARMILAR (lote L10 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`). A
 * 1ª, ARMILAR, é o desenho de `MONTADORES` (`montarEsferaArmilarInteira`: os anéis em repouso numa imagem só; eles
 * giram pelo animador `girar` por cima de `montarEsferaArmilar`). O PLANETÁRIO fica aqui: o sol aceso no meio e os
 * quatro braços com os planetas em repouso; cada braço gira com o próprio período
 * (`PECAS_QUE_GIRAM_DA_ESFERA_ARMILAR.planetario`, por cima de `montarEsferaArmilarPlanetarioParado`).
 */
import type { VersoesDesenhadas } from '.'
import { montarEsferaArmilarPlanetario } from '../esferaArmilar'

export const versoesDoEsferaArmilar: VersoesDesenhadas = {
  planetario: montarEsferaArmilarPlanetario,
}
