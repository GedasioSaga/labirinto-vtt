/** Os pedidos de espiar um pino, do laser e da medida compartilhada. Saiu do objeto que `createPlayerConnection` devolve. */
import type { RegionPoint } from '../../types/map'
import type { PlayerMessage, SomFalhouMessage, CutsceneCarregandoMessage, CutsceneProntaMessage, CutsceneVideoDoJogador } from '../../net/protocol'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { MedidaCompartilhada } from '../../lib/batalha/ferramentasDoJogador'
import { LASER_MAX_POINTS_PER_MESSAGE } from '../../lib/laser'
import { isDaVista } from '../../lib/espiar'
import type { PlayerState } from './estado'
import { PEEK_WAIT_TIMEOUT_MS, SOCKET_OPEN } from './prazos'
import type { SocketLike } from './opcoes'
import type { PlayerConnection } from './contrato'

/** O que criarPedidosDeEspiarELaser usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDeEspiarELaser {
  readonly state: PlayerState
  readonly socket: SocketLike | null
  nextNoticeId: number
  medidaEsperando: { medida: MedidaCompartilhada | null } | null
  readonly medidaTimer: ReturnType<typeof setTimeout> | null
  readonly enviarMedida: (medida: MedidaCompartilhada | null) => void
  readonly armarMedidaTimer: () => void
  peekTimer: ReturnType<typeof setTimeout> | null
  readonly clearPeekTimer: () => void
  readonly failPeek: (pinId: string) => void
  readonly ownLaserBuffer: RegionPoint[]
  readonly ownLaserTimer: ReturnType<typeof setTimeout> | null
  ownLaserSent: boolean
  readonly armOwnLaserTimer: () => void
  readonly resetOwnLaser: () => void
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
}

/** Os métodos de `PlayerConnection` que criarPedidosDeEspiarELaser monta. */
export type PedidosDeEspiarELaser = Pick<
  PlayerConnection,
  | 'peek'
  | 'dismissPeek'
  | 'laserMove'
  | 'laserOff'
  | 'compartilharMedida'
>

export function criarPedidosDeEspiarELaser(ctx: ContextoDeEspiarELaser): PedidosDeEspiarELaser {
  return {
    peek(pinId) {
      if (ctx.state.status !== 'playing') return false
      // Uma espiada por vez: esperando, ou com o recorte ainda na tela.
      if (ctx.state.pinPeek !== undefined && ctx.state.pinPeek.phase !== 'rejected') return false
      const pin = ctx.state.map?.pins.find((p) => p.id === pinId)
      if (pin === undefined || pin.kind !== 'viagem' || !isDaVista(pin.daVista)) return false
      if (!ctx.send({ type: 'pin.peek', pinId })) return false
      ctx.clearPeekTimer()
      const id = ctx.nextNoticeId++
      ctx.setState({ pinPeek: { id, phase: 'waiting', pinId } })
      // Sem resposta a tempo (o pedido ou a resposta se perdeu): o botão volta.
      ctx.peekTimer = setTimeout(() => {
        ctx.peekTimer = null
        if (ctx.state.pinPeek?.id === id && ctx.state.pinPeek.phase === 'waiting') ctx.failPeek(pinId)
      }, PEEK_WAIT_TIMEOUT_MS)
      return true
    },

    dismissPeek() {
      ctx.clearPeekTimer()
      if (ctx.state.pinPeek !== undefined) ctx.setState({ pinPeek: undefined })
    },

    laserMove(x, y) {
      if (ctx.state.status !== 'playing' || !Number.isFinite(x) || !Number.isFinite(y)) return false
      if (ctx.socket === null || ctx.socket.readyState !== SOCKET_OPEN) return false
      // Inteiro basta para o rastro e encurta o payload que sai 20 vezes por segundo.
      const point = { x: Math.round(x), y: Math.round(y) }
      if (ctx.ownLaserTimer === null) {
        ctx.ownLaserSent = ctx.send({ type: 'laser', points: [point] }) || ctx.ownLaserSent
        ctx.armOwnLaserTimer()
        return true
      }
      // Acima do teto sai o ponto mais antigo: o host descartaria o lote inteiro.
      if (ctx.ownLaserBuffer.length >= LASER_MAX_POINTS_PER_MESSAGE) ctx.ownLaserBuffer.shift()
      ctx.ownLaserBuffer.push(point)
      ctx.ownLaserSent = true
      return true
    },

    laserOff() {
      if (!ctx.ownLaserSent) return
      // O que ainda esperava a janela sai antes do `off`: é a ponta onde o dedo parou.
      const rest = ctx.ownLaserBuffer
      ctx.resetOwnLaser()
      if (rest.length > 0) ctx.send({ type: 'laser', points: rest })
      ctx.send({ type: 'laser', off: true })
    },

    compartilharMedida(medida) {
      // Apagar sai na hora: a marca no mestre não pode ficar depois que o jogador desligou.
      if (medida === null || ctx.medidaTimer === null) {
        ctx.medidaEsperando = null
        ctx.enviarMedida(medida)
        if (ctx.medidaTimer === null) ctx.armarMedidaTimer()
        return
      }
      ctx.medidaEsperando = { medida }
    }
  }
}
