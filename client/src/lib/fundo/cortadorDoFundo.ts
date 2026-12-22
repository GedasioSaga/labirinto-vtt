import type { FundoHostMessage } from '../../net/protocoloDoFundo'
import type { PedidoDeFundo } from '../../net/sessao/fundoNaSessao'

/**
 * O CORTADOR DA IMAGEM DE FUNDO (22/12/2026, item 27b): abre a imagem do mestre e monta a folha com as casas que uma
 * jogadora pode receber (`net/sessao/fundoNaSessao.ts` decide quais). Só no app do mestre.
 * NEUTRO até a frente E2 encher: nenhuma imagem fica pronta, e nenhuma folha sai.
 */
export interface CortadorDoFundo {
  /** A imagem de `src` já está aberta para cortar? Se não, começa a abrir (`aoFicarPronta` avisa). */
  pronta(src: string): boolean
  /** A folha do pedido, já no formato do fio. `null` = não deu para cortar. */
  folha(pedido: PedidoDeFundo): Promise<FundoHostMessage | null>
}

export function criarCortadorDoFundo(_aoFicarPronta: () => void): CortadorDoFundo {
  return { pronta: () => false, folha: () => Promise.resolve(null) }
}
