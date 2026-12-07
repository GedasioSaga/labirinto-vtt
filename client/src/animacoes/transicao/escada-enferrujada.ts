import type { CriarCena } from '../../transicoes/tipos'
import { criarEscadaEnferrujada } from './_escadaEnferrujada'

/**
 * "Escada enferrujada": descer, em primeira pessoa, uma escada de mão de ferro
 * enferrujado num poço de concreto, no escuro, degrau por degrau, com as luvas
 * agarrando os degraus (`_escadaEnferrujada.ts`). A variante com a figura vista
 * de fora é `escada-enferrujada-b.ts`.
 */
const criar: CriarCena = criarEscadaEnferrujada('primeira-pessoa')

export default criar
