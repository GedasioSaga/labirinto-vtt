/**
 * As VERSÕES da ponte em arco (22/12/2026, item 16 do goal): a 1ª, de laca vermelha, é o desenho de `../ponteEmArco.ts`.
 *
 * - ARROXEADA: a laca funda, com cintas de latão junto do caracol e o tablado de madeira mais escura.
 * - CRUA: sem laca nem latão: o corrimão na cor da madeira nova, com o veio e a cavilha.
 * - VELHA: a laca vermelha em cascas, o tablado cinza com uma tábua que falta e outra partida, e o musgo nas pontas.
 */
import type { VersoesDesenhadas } from '.'
import { LACA_ARROXEADA, ponteEmArco } from '../ponteEmArco'

export const versoesDaPonteEmArco: VersoesDesenhadas = {
  arroxeada: (c, cena) => ponteEmArco(c, cena, { laca: LACA_ARROXEADA, cintas: true, escuro: 0.36 }),
  crua: (c, cena) => ponteEmArco(c, cena, { crua: true }),
  velha: (c, cena) => ponteEmArco(c, cena, { velha: true }),
}
