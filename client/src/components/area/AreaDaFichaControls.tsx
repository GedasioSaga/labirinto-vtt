import type { Token } from '../../types/map'
import type { CartaoDoToken } from '../livro/FichaDoToken'

/** As áreas presas na ficha: até 3, cada uma com forma, cor e força (22/12/2026, item 32). VAZIO até a frente G encher. */
export function AreaDaFichaControls(_props: { token: Token }) {
  return null
}

/** O cartão "Área em volta" da ficha do token. Lista vazia = sem cartão: um cartão de corpo vazio já mudaria a tela. */
export function cartaoDaArea(_token: Token): CartaoDoToken[] {
  return []
}
