/**
 * As versões do PORTÃO COM GRADE LEVADIÇA (26/12/2026, ideia 8). A 1ª, a grade erguida (aberto), é o desenho do próprio tipo; aqui
 * fica a abaixada, desenhada no arquivo do tipo, para o portão ser o mesmo.
 */
import type { VersoesDesenhadas } from '.'
import { montarPortaoComGradeAbaixada } from '../portaoComGradeLevadica'

export const versoesDoPortaoComGradeLevadica: VersoesDesenhadas = {
  fechada: montarPortaoComGradeAbaixada,
}
