/**
 * As VERSÕES do colosso de pedra caído (22/12/2026, item 16, família Pedaços de colosso e carranca): a 1ª, o rosto inteiro, é o
 * desenho de `../colossoCaido.ts`. São pedaços da MESMA estátua, e cada um enche a pegada de 7 x 6:
 *
 * - `peito`: os ombros e o peito, com a gargantilha, os braços cortados em reto e a barriga que some na areia. O rosto a 4,6 x 3,9 casas cabe no pescoço dele.
 * - `braco`: o braço dobrado, com o bracelete, o antebraço partido e a mão aberta. A 5,4 x 4,6 casas ele é do tamanho do peito.
 * - `meioRosto`: outra cabeça, enterrada até o nariz, com a coroa em pé e a sombra comprida.
 */
import type { VersoesDesenhadas } from '.'
import { montarBracoDoColosso, montarMeioRosto, montarPeitoDoColosso } from '../colossoCaido'

export const versoesDoColossoCaido: VersoesDesenhadas = {
  peito: montarPeitoDoColosso,
  braco: montarBracoDoColosso,
  meioRosto: montarMeioRosto,
}
