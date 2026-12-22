/** Os pedidos do jogador na campanha (22/12/2026): a carta e o fechar da página mostrada. NEUTRO até a frente H2 encher: nada sai. */
import type { AcaoDaJogadora, CampanhaPlayerMessage } from '../../net/campanha/protocoloDaCampanha'
import type { PlayerState } from './estado'

export interface ContextoDosPedidosDaCampanha {
  readonly state: PlayerState
  nextReqId: number
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: CampanhaPlayerMessage) => boolean
}

export interface PedidosDaCampanha {
  /** MESA DE CARTAS: pede o gesto à mesa do mestre; a resposta volta em `campanha.mesas` ou `campanha.recusa`. */
  pedirCarta(mesaId: string, acao: AcaoDaJogadora): void
  /** Fecha, só nesta tela, a página que o mestre mostrou. */
  fecharPaginaMostrada(): void
}

export function criarPedidosDaCampanha(_ctx: ContextoDosPedidosDaCampanha): PedidosDaCampanha {
  return { pedirCarta: () => undefined, fecharPaginaMostrada: () => undefined }
}
