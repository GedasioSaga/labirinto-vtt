/** As outras COLUNAS DE CAVERNA: a fina e a partida. */
import { montarColunaFina, montarColunaPartida } from '../colunaDeCaverna'
import type { VersoesDesenhadas } from '.'

export const versoesDaColunaDeCaverna = { fina: montarColunaFina, partida: montarColunaPartida } as const satisfies VersoesDesenhadas
