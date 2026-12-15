/**
 * As versões da roda de empurrar (`../rodaDeEmpurrar.ts`): a girando (as correntes arrastadas para trás, as pegadas
 * frescas) e a partida (duas barras quebradas, a coroa rachada, uma corrente solta). A parada, a primeira, é o desenho
 * do arquivo principal. As três saem de `rodaDeEmpurrarNo`.
 */
import { rodaDeEmpurrarNo } from '../rodaDeEmpurrar'
import type { VersoesDesenhadas } from '.'

export const versoesDaRodaDeEmpurrar: VersoesDesenhadas = {
  girando: rodaDeEmpurrarNo('girando'),
  partida: rodaDeEmpurrarNo('partida'),
}
