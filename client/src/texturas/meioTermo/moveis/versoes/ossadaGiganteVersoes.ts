/**
 * AS VERSÕES DA OSSADA GIGANTE (30/12/2026, o tema dos vulcões e da lava): a da areia é a 1ª e não aparece aqui.
 *
 * - `petrificada`: o osso virou basalto debaixo da cinza, com as rachas do tempo;
 * - `emBrasa`: a petrificada com o fogo nas rachas e no fundo das órbitas.
 */
import type { VersoesDesenhadas } from '.'
import { ossadaGiganteCom } from '../ossadaGigante'

export const versoesDaOssadaGigante: VersoesDesenhadas = {
  petrificada: ossadaGiganteCom('petrificada'),
  emBrasa: ossadaGiganteCom('emBrasa'),
}
