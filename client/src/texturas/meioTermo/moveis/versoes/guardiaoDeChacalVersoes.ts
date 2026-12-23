/** AS VERSÕES DO GUARDIÃO DE CABEÇA DE CHACAL (22/12/2026, item 16 do goal). A 1ª, com o cajado à direita, é o desenho de `guardiaoDeChacal.ts`. */
import type { VersoesDesenhadas } from '.'
import { montarGuardiaoCanhoto, montarGuardiaoQuebrado } from '../guardiaoDeChacal'

export const versoesDoGuardiaoDeChacal: VersoesDesenhadas = {
  cajadoAEsquerda: montarGuardiaoCanhoto,
  semCajado: montarGuardiaoQuebrado,
}
