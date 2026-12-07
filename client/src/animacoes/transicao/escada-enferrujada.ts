import type { CriarCena } from '../../transicoes/tipos'
import { criarEscadaEnferrujada } from './_escadaEnferrujada'

/**
 * "Escada enferrujada subindo": primeira pessoa subindo, devagar, uma escada de
 * mão de ferro enferrujado num poço de concreto, saindo do escuro para a
 * lâmpada lá em cima, degrau por degrau. Só a câmera sobe, sem mão nem braço na
 * tela, como no Resident Evil. A cena é a mesma da descida, com o sentido
 * trocado (`_escadaEnferrujada.ts`, `escada-enferrujada-descendo.ts`).
 */
const criar: CriarCena = criarEscadaEnferrujada('primeira-pessoa', 1)

export default criar
