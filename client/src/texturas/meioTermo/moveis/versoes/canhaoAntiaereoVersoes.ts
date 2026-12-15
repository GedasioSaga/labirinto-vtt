/**
 * Versão do CANHÃO ANTIAÉREO: o `quadruplo`, com quatro canos em vez de dois, o berço mais largo e os assentos mais
 * afastados. O desenho é o mesmo do `duplo` (`../canhaoAntiaereo.ts`), na mesma pegada e com os mesmos lugares de material.
 */
import { montarAntiaereoCom, QUADRUPLO } from '../canhaoAntiaereo'
import type { VersoesDesenhadas } from '.'

export const versoesDoCanhaoAntiaereo: VersoesDesenhadas = {
  quadruplo: montarAntiaereoCom(QUADRUPLO),
}
