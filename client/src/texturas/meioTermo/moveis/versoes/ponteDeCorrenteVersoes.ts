/**
 * AS VERSÕES DA PONTE DE CORRENTE (30/12/2026, o tema dos vulcões e da lava): a firme é a 1ª e não aparece aqui.
 *
 * - `emBrasa`: a que ficou tempo demais em cima da lava. O ferro arde no meio do vão e a madeira virou carvão, com o fogo nas rachas;
 * - `partida`: as correntes arrebentaram e as tábuas do meio caíram. Sobra uma casa e meia para pular.
 */
import type { VersoesDesenhadas } from '.'
import { ponteDeCorrenteCom } from '../ponteDeCorrente'

export const versoesDaPonteDeCorrente: VersoesDesenhadas = {
  emBrasa: ponteDeCorrenteCom({ brasa: true, partida: false }),
  partida: ponteDeCorrenteCom({ brasa: false, partida: true }),
}
