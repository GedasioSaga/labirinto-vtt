/**
 * AS VERSÕES DA VIGA TRELIÇADA (14/12/2026). A primeira, a viga reta, é a do próprio `vigaTrelicada.ts`; estas duas saem
 * do mesmo ferro: `comPassarela` (uma tábua de grade no meio, por onde se anda) e `partida` (rompida no meio, com as
 * pontas dobradas até o chão e o que se soltou caído no vão).
 */
import { montarVigaTrelicadaComPassarela, montarVigaTrelicadaPartida } from '../vigaTrelicada'
import type { VersoesDesenhadas } from '.'

export const versoesDaVigaTrelicada: VersoesDesenhadas = {
  comPassarela: montarVigaTrelicadaComPassarela,
  partida: montarVigaTrelicadaPartida,
}
