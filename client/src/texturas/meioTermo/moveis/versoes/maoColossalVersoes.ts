/**
 * As VERSÕES da mão colossal de pedra (22/12/2026, item 16, família Pedaços de colosso e carranca): a 1ª, a palma para cima, é o
 * desenho de `../maoColossal.ts`.
 *
 * - `garra`: o dorso da mão que rompe o chão, com os dedos dobrados, a terra revirada em volta do pulso e as rachas.
 * - `punho`: a mão fechada, com o polegar por cima dos dedos, o bracelete e o antebraço cortado em reto.
 * - `quebrada`: a palma partida, com dois dedos caídos do lado.
 */
import type { VersoesDesenhadas } from '.'
import { montarMaoEmGarra, montarMaoQuebrada, montarPunhoColossal } from '../maoColossal'

export const versoesDaMaoColossal: VersoesDesenhadas = {
  garra: montarMaoEmGarra,
  punho: montarPunhoColossal,
  quebrada: montarMaoQuebrada,
}
