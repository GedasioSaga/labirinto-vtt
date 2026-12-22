/**
 * AS VERSÕES DA PLATAFORMA DE FERRO (22/12/2026, item 16): a quadrada é a 1ª e não aparece aqui.
 *
 * - `comprida`: nunca mais larga que a metade do comprimento, com a travessa no meio e dois pistões. Na pegada quadrada ela
 *   ocupa a faixa do meio; na de 4 por 2, tudo.
 * - `redonda`: o aro com dentes, as duas vigas em X e o cubo; o diâmetro é o lado menor da pegada.
 * - `abaixada`: a plataforma lá embaixo, um tom mais escura, dentro do poço. A troca com a quadrada conta que ela desceu.
 */
import type { VersoesDesenhadas } from '.'
import { plataformaAbaixada, plataformaComprida, plataformaRedonda } from '../plataformaDeFerro'

export const versoesDaPlataformaDeFerro: VersoesDesenhadas = {
  comprida: plataformaComprida,
  redonda: plataformaRedonda,
  abaixada: plataformaAbaixada,
}
