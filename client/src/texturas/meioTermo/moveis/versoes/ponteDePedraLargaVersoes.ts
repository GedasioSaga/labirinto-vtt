/**
 * As VERSÕES da ponte de pedra larga (22/12/2026, item 16 do goal): a 1ª, de lajota torta, é o desenho de
 * `../ponteDePedraLarga.ts`.
 *
 * - PEDRINHA: o piso de pedra miúda e redonda, da rua velha.
 * - PILARETES: um pilarete quadrado de tampa em quatro águas em cima de cada contraforte.
 * - QUEBRADA: um lado caiu: falta um trecho da mureta e um pedaço do piso, com o miolo de entulho à mostra, o contraforte
 *   sozinho no rombo e os blocos espalhados.
 * - NEVE: a neve deitada na mureta e encostada no pé dela, e o caminho pisado no meio.
 */
import type { VersoesDesenhadas } from '.'
import { ponteDePedra } from '../ponteDePedraLarga'

export const versoesDaPonteDePedraLarga: VersoesDesenhadas = {
  pedrinha: (c, cena) => ponteDePedra(c, cena, { piso: 'pedrinha' }),
  pilaretes: (c, cena) => ponteDePedra(c, cena, { pilaretes: true }),
  quebrada: (c, cena) => ponteDePedra(c, cena, { quebrada: true }),
  neve: (c, cena) => ponteDePedra(c, cena, { neve: true }),
}
