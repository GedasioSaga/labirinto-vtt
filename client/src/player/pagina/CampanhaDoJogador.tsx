import type { CampanhaDaJogadora } from '../conexao/despachoDaCampanha'
import type { PedidosDaCampanha } from '../conexao/pedidosDaCampanha'

export interface CampanhaDoJogadorProps {
  campanha: CampanhaDaJogadora | undefined
  acoes: PedidosDaCampanha
}

/** A página que o mestre mostra e as cartas na mão (22/12/2026, itens 42 e 43): VAZIO até eles. A data fica no canto (`campanha/DataDaCampanha.tsx`). */
export function CampanhaDoJogador(_props: CampanhaDoJogadorProps) {
  return null
}
