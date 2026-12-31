/**
 * A PLACA É DE QUEM ESTÁ TOCANDO. A prévia avisa aqui enquanto toca, e a tela cheia avisa em `lib/telaCoberta.ts`: as miniaturas esperam as duas,
 * para nenhuma animação perder quadro por causa de uma figurinha.
 */
import { telaEstaCoberta } from '../../../lib/telaCoberta'

let tocando = 0
export const placaOcupada = (): boolean => tocando > 0 || telaEstaCoberta()

/** Devolve o liberar. */
export function ocuparAPlaca(): () => void {
  tocando += 1
  return () => void (tocando -= 1)
}
