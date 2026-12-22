import type { CampanhaDaJogadora } from '../conexao/despachoDaCampanha'
import type { PedidosDaCampanha } from '../conexao/pedidosDaCampanha'

export interface CampanhaDoJogadorProps {
  campanha: CampanhaDaJogadora | undefined
  acoes: PedidosDaCampanha
}

/** A página que o mestre mostra, as cartas na mão e a data (22/12/2026, itens 42 a 44). VAZIO até a frente H2 encher. */
export function CampanhaDoJogador(_props: CampanhaDoJogadorProps) {
  return null
}
