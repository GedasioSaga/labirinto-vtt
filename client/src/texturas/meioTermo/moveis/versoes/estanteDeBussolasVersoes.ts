/** As versões desenhadas da estante de bússolas (14/12/2026): a cheia é o desenho do arquivo principal. */
import type { VersoesDesenhadas } from '.'
import { montarEstanteDeBussolasSaqueada } from '../estanteDeBussolas'

export const versoesDaEstanteDeBussolas: VersoesDesenhadas = {
  saqueada: montarEstanteDeBussolasSaqueada,
}
