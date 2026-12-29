/**
 * O QUE SE COLHE AQUI (ideia 5 do dono, 25/12/2026) na conexão da jogadora: o objeto aberto na tela dela, com a lista que
 * o mestre mandou, e os três pedidos. A página não decide nada: a lista, o que entrou na mochila e o "acabou" vêm prontos.
 */
import type { PlayerMessage } from '../../net/protocol'
import type { FichaRecusada } from '../../net/protocolo/fichaRecusada'
import { parseColheitaHostMessage, type RecusaNaColheita } from '../../net/protocoloDaColheita'
import type { ItemNaVista, VistaDaColheita } from '../../regras/colheita/vista'
import type { PlayerConnection } from './contrato'
import type { PlayerState } from './estado'

/** Pedido sem resposta depois disto: o botão volta a valer. */
const ESPERA_DA_RESPOSTA_MS = 4000

/** O último recado. `n` cresce a cada um: a tela o mostra uma vez por número. */
export interface AvisoDaColheita {
  readonly n: number
  readonly recado: { readonly recusa: RecusaNaColheita | FichaRecusada } | { readonly levou: readonly ItemNaVista[]; readonly sobrou: boolean }
}

export interface ColheitaDaPagina {
  readonly aberta?: { readonly propId: string; readonly vista: VistaDaColheita }
  readonly aviso?: AvisoDaColheita
}

export interface ContextoDaColheitaNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage) => boolean
}

export type PedidosDaColheita = Pick<PlayerConnection, 'abrirColheita' | 'colher' | 'fecharColheita'>

export function criarColheitaNaConexao(ctx: ContextoDaColheitaNaConexao): { despacharColheita: (data: Record<string, unknown>) => void; pedidosDaColheita: PedidosDaColheita } {
  /** O pedido que saiu e ainda não teve resposta: dois toques seguidos mandam um só. */
  let esperando: { propId: string; em: number } | null = null
  let recados = 0

  const pedir = (msg: Extract<PlayerMessage, { type: 'colheita.abrir' | 'colheita.colher' }>): boolean => {
    const agora = performance.now()
    if (ctx.state.status !== 'playing' || (esperando !== null && agora - esperando.em < ESPERA_DA_RESPOSTA_MS)) return false
    const saiu = ctx.send(msg)
    if (saiu) esperando = { propId: msg.propId, em: agora }
    return saiu
  }
  const avisar = (recado: AvisoDaColheita['recado']): AvisoDaColheita => {
    recados += 1
    return { n: recados, recado }
  }

  return {
    despacharColheita(data) {
      if (ctx.state.status !== 'playing') return
      const msg = parseColheitaHostMessage(data)
      if (msg === null) return
      const antes = ctx.state.colheita ?? {}
      const pedida = esperando?.propId === msg.propId
      if (pedida) esperando = null
      if (msg.type === 'colheita.recusado') {
        ctx.setState({ colheita: { aviso: avisar({ recusa: msg.fichaRecusada === true ? 'ficha_recusada' : msg.motivo }) } })
        return
      }
      // A lista de um objeto que ela já fechou não reabre a tela.
      if (!pedida && antes.aberta?.propId !== msg.propId) return
      const { propId, vista, levou, sobrou } = msg
      ctx.setState({ colheita: { ...antes, aberta: { propId, vista }, ...(levou === undefined ? {} : { aviso: avisar({ levou, sobrou: sobrou === true }) }) } })
    },
    pedidosDaColheita: {
      abrirColheita: (propId) => pedir({ type: 'colheita.abrir', propId }),
      colher(linha) {
        const propId = ctx.state.colheita?.aberta?.propId
        return propId !== undefined && pedir({ type: 'colheita.colher', propId, ...(linha === undefined ? {} : { linha }) })
      },
      fecharColheita() {
        const { aberta, aviso } = ctx.state.colheita ?? {}
        if (aberta !== undefined) ctx.setState({ colheita: aviso === undefined ? {} : { aviso } })
      },
    },
  }
}
