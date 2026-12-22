import type { Token } from '../../types/map'
import type { CartaoDoToken } from '../livro/FichaDoToken'

/** Jeito de andar e altura da ficha (22/12/2026, item 22). VAZIO até a frente F1 encher. */
export function MovimentoDaFichaControls(_props: { token: Token }) {
  return null
}

/** O cartão "Movimento" da ficha do token. Lista vazia = sem cartão: um cartão de corpo vazio já mudaria a tela. */
export function cartaoDoMovimento(_token: Token): CartaoDoToken[] {
  return []
}
