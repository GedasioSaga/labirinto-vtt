/**
 * AS VERSÕES DA PONTE DE ROCHAS (22/12/2026, item 16): a de granito é a 1ª e não aparece aqui.
 *
 * - `escura`: a ardósia sobre a lava, com a luz dela subindo pelo pé dos lados. O tampo continua frio: é onde se pisa.
 * - `brasa`: a rocha que ainda não esfriou, acesa no meio de cada bloco e nos pescoços que os ligam.
 * - `vao`: sem as pedras do meio. Sobra uma casa para pular.
 */
import type { VersoesDesenhadas } from '.'
import { DE_GRANITO, naArdosia, ponteDeRochasCom } from '../ponteDeRochas'

export const versoesDaPonteDeRochas: VersoesDesenhadas = {
  escura: ponteDeRochasCom({ ...DE_GRANITO, escada: naArdosia, lava: true }),
  brasa: ponteDeRochasCom({ ...DE_GRANITO, brasa: true }),
  vao: ponteDeRochasCom({ ...DE_GRANITO, vao: true }),
}
