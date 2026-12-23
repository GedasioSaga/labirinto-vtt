/**
 * As VERSÕES da carranca que sai da parede (22/12/2026, item 16, família Pedaços de colosso e carranca): a 1ª, seca, de chifres de
 * carneiro, é o desenho de `../carrancaDePedra.ts`. Cada uma é outro bicho, para se reconhecer pela silhueta:
 *
 * - `agua`: o leão que é bica, com o respingo a 0,3 casa da boca.
 * - `lava`: o dragão de chifres para trás, com o fio de lava e a poça. Acende.
 * - `olhosAcesos`: a fera de orelhas pontudas, com a brasa nos olhos. Acende.
 * - `mascara`: a cara lisa, com o dardo na boca redonda e outro caído no chão.
 */
import type { VersoesDesenhadas } from '.'
import { montarCarrancaDeAgua, montarCarrancaDeLava, montarCarrancaDeOlhosAcesos, montarMascaraDeDardo } from '../carrancaDePedra'

export const versoesDaCarrancaDePedra: VersoesDesenhadas = {
  agua: montarCarrancaDeAgua,
  lava: montarCarrancaDeLava,
  olhosAcesos: montarCarrancaDeOlhosAcesos,
  mascara: montarMascaraDeDardo,
}
