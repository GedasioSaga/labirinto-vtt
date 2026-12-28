/**
 * O AVISTAMENTO QUE NÃO DEIXA MARCA no jogador (28/12/2026, `net/protocoloDoAvistamento.ts`): as fichas que vão sair da tela sem
 * virar o contorno "há 2 s". O recado chega antes da tela; a lista junta, e não troca, porque duas telas seguidas podem ser
 * desenhadas numa só. Quem volta ao mapa sai dela (`telaDoMestre.ts`).
 */
import { parseAvistamentoHostMessage } from '../../net/protocoloDoAvistamento'
import type { PlayerState } from './estado'

export interface ContextoDoAvistamentoNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
}

export function criarAvistamentoNaConexao(ctx: ContextoDoAvistamentoNaConexao): { despacharAvistamento: (data: Record<string, unknown>) => void } {
  return {
    despacharAvistamento(data) {
      const msg = ctx.state.status === 'playing' ? parseAvistamentoHostMessage(data) : null
      if (msg !== null) ctx.setState({ semMarca: [...new Set([...(ctx.state.semMarca ?? []), ...msg.tokenIds])] })
    },
  }
}
