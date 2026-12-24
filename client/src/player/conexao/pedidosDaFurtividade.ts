/** A pedra e a lanterna da Furtividade (23/12/2026) na conexão do jogador: os dois pedidos e a resposta da pedra. */
import type { PlayerMessage } from '../../net/protocol'
import { parseFurtividadeHostMessage, type FurtividadeHostMessage } from '../../net/protocoloDaFurtividade'
import type { PlayerConnection } from './contrato'
import type { PlayerState } from './estado'
import type { PendingMove } from './ajudantesDoEstado'
import { folegoDaFicha } from './folegoDaFicha'

/** A última resposta do mestre à pedra dela. `n` cresce a cada uma: o voo e o recado tocam uma vez por número. */
export interface RespostaDaPedra {
  n: number
  /** Quando chegou, no relógio da página (`performance.now()`, que não volta quando o do aparelho volta): dali saem o voo, a espera e o recado. */
  em: number
  resposta: FurtividadeHostMessage
}

export interface ContextoDaFurtividade {
  readonly state: PlayerState
  readonly pending: ReadonlyMap<string, PendingMove>
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage) => boolean
}

export type PedidosDaFurtividade = Pick<PlayerConnection, 'jogarPedra' | 'acenderLanterna' | 'folegoDa'>

export function criarFurtividadeNaConexao(ctx: ContextoDaFurtividade): { pedidosDaFurtividade: PedidosDaFurtividade; receberPedra: (data: Record<string, unknown>) => void } {
  /** A ficha DELA que a tela da furtividade nomeia, só com o botão liberado nesta cena. */
  const ficha = (botao: 'pd' | 'la'): string | undefined => {
    const tela = ctx.state.status === 'playing' ? ctx.state.avisosDaVida?.furtividade : undefined
    return tela?.[botao] === undefined ? undefined : tela.t
  }
  return {
    pedidosDaFurtividade: {
      folegoDa(tokenId) {
        // Quem pergunta é o arrasto, pela ficha na mão dela: o mostrador já conta o fôlego dessa.
        if (ctx.state.fichaDoFolego !== tokenId) ctx.setState({ fichaDoFolego: tokenId })
        return folegoDaFicha(ctx.state, ctx.pending, tokenId, performance.now())
      },
      jogarPedra(x, y) {
        const tokenId = ficha('pd')
        return tokenId !== undefined && ctx.send({ type: 'furtiva.pedra', tokenId, x, y })
      },
      acenderLanterna(acesa) {
        const tokenId = ficha('la')
        return tokenId !== undefined && ctx.send({ type: 'furtiva.lanterna', tokenId, acesa })
      },
    },
    receberPedra(data) {
      const resposta = parseFurtividadeHostMessage(data)
      if (resposta === null || ctx.state.status !== 'playing') return
      ctx.setState({ pedra: { n: (ctx.state.pedra?.n ?? 0) + 1, em: performance.now(), resposta } })
    },
  }
}
