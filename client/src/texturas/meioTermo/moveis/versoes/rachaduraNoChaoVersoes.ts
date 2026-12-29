/** As outras RACHADURAS NO CHÃO: a larga e a em estrela, de onde algo caiu. */
import { montarRachaduraEmEstrela, montarRachaduraLarga } from '../rachaduraNoChao'
import type { VersoesDesenhadas } from '.'

export const versoesDaRachaduraNoChao = { larga: montarRachaduraLarga, estrela: montarRachaduraEmEstrela } as const satisfies VersoesDesenhadas
