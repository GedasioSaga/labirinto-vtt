import type { CriarCena } from '../../transicoes/tipos'
import { criarCabine } from './_cabine'

/**
 * "Cabine subindo": primeira pessoa dentro do elevador antigo, a grade
 * sanfonada fecha, o freio solta e a cabine sobe um andar, com a parede de
 * tijolo do poço passando atrás da grade, até o vão do andar de cima, mais
 * claro e quente. Só a câmera e a cabine andam, sem mão na tela. A cena é a
 * mesma da descida, com o sentido trocado (`_cabine.ts`, `cabine-descendo.ts`).
 */
const criar: CriarCena = criarCabine(1)

export default criar
