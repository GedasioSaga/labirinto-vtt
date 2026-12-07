import type { CriarCena } from '../../transicoes/tipos'
import { criarEscadaEnferrujada } from './_escadaEnferrujada'

/**
 * "Escada enferrujada descendo": primeira pessoa descendo, devagar, uma escada
 * de mão de ferro enferrujado num poço de concreto, no escuro, degrau por
 * degrau. Só a câmera desce, sem mão nem braço na tela, como no Resident Evil
 * (`_escadaEnferrujada.ts`). A subida é `escada-enferrujada.ts`.
 */
const criar: CriarCena = criarEscadaEnferrujada('primeira-pessoa', -1)

export default criar
