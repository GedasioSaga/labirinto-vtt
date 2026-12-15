import type { CriarCena } from '../../transicoes/tipos'
import { criarCabine } from './_cabine'

/**
 * "Cabine descendo": primeira pessoa dentro do elevador antigo, a grade
 * sanfonada fecha, o freio solta e a cabine desce um andar até o vão do andar
 * de baixo, mais escuro e frio (`_cabine.ts`). A subida é `cabine-subindo.ts`.
 */
const criar: CriarCena = criarCabine(-1)

export default criar
