/** As outras TÁBUAS TORTAS: só duas, e as três com a do meio partida. */
import { montarDuasTabuas, montarTabuaPartida } from '../tabuasTortas'
import type { VersoesDesenhadas } from '.'

export const versoesDasTabuasTortas = { duas: montarDuasTabuas, partida: montarTabuaPartida } as const satisfies VersoesDesenhadas
