/**
 * A GRADE, A JAULA E O PORTÃO (ideia 8 do dono, 26/12/2026) na conexão da jogadora: o pedido de mover e o último recado. A peça que se
 * moveu chega no recorte, como tudo do mapa; aqui só entra o "não".
 */
import type { PlayerMessage } from '../../net/protocol'
import { parsePassagemHostMessage, type RecusaNaPassagem } from '../../net/protocoloDaPassagem'
import type { PlayerConnection } from './contrato'
import type { PlayerState } from './estado'

/** O segundo toque dentro disto é o mesmo gesto. */
const MESMO_GESTO_MS = 350

/** O último recado. `n` cresce a cada um: a tela o mostra uma vez por número. */
export interface AvisoDaPassagem {
  readonly n: number
  readonly propId: string
  readonly motivo: RecusaNaPassagem
}

export interface ContextoDaPassagemNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage) => boolean
}

export function criarPassagemNaConexao(ctx: ContextoDaPassagemNaConexao): { despacharPassagem: (data: Record<string, unknown>) => void; pedidosDaPassagem: Pick<PlayerConnection, 'moverPassagem'> } {
  let ultimo = Number.NEGATIVE_INFINITY
  let recados = 0
  return {
    despacharPassagem(data) {
      const msg = ctx.state.status === 'playing' ? parsePassagemHostMessage(data) : null
      if (msg === null) return
      recados += 1
      ctx.setState({ passagem: { n: recados, propId: msg.propId, motivo: msg.motivo } })
    },
    pedidosDaPassagem: {
      moverPassagem(propId, abrir) {
        const agora = performance.now()
        if (ctx.state.status !== 'playing' || agora - ultimo < MESMO_GESTO_MS) return false
        ultimo = agora
        return ctx.send({ type: 'passagem.mover', propId, abrir })
      },
    },
  }
}
