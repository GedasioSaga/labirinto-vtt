/**
 * AS VERSÕES DA PONTE DE FERRO (22/12/2026, item 16): a de tela é a 1ª e não aparece aqui.
 *
 * - `chapa`: o miolo fechado de chapa vincada em X. É a que serve de piso: não deixa ver o fundo.
 * - `enferrujada`: a ferrugem toma quase tudo, a tela tem rombos e um tirante partiu.
 * - `quebrada`: o módulo do meio soltou de um lado e pende, torto e cada vez mais fundo, com o vão aberto depois dele.
 */
import type { VersoesDesenhadas } from '.'
import { DE_TELA, ponteDeFerroCom } from '../ponteDeFerro'

export const versoesDaPonteDeFerro: VersoesDesenhadas = {
  chapa: ponteDeFerroCom({ ...DE_TELA, miolo: 'chapa' }),
  enferrujada: ponteDeFerroCom({ ...DE_TELA, ferrugem: 0.04, comida: true }),
  quebrada: ponteDeFerroCom({ ...DE_TELA, ferrugem: 0.36, pendurado: true }),
}
