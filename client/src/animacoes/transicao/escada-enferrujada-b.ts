import type { CriarCena } from '../../transicoes/tipos'
import { criarEscadaEnferrujada } from './_escadaEnferrujada'

/**
 * "Escada enferrujada (vista de fora)": a mesma escada e o mesmo ritmo da
 * primeira pessoa, agora com uma figura escura descendo, em silhueta contra o
 * concreto, e a câmera acompanhando devagar de fora do poço (`_escadaEnferrujada.ts`).
 */
const criar: CriarCena = criarEscadaEnferrujada('silhueta')

export default criar
