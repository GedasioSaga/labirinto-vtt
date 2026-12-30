/**
 * O VOLANTE (V2 dos veículos, 26/12/2026) na conexão da jogadora: quem dirige o veículo em que ela está, o que ela pode fazer
 * e os pedidos dela. A página não decide nada: mostra o último `volante.estado` do mestre. O mestre antigo não manda o estado,
 * e a tela fica como era: subir e descer.
 */
import { VOLANTE_LIGADO } from '../../lib/veiculo/volanteLigado'
import type { PlayerMessage } from '../../net/protocol'
import { parseVolanteHostMessage, type MotivoDoVolante, type VolanteDela, type VolantePlayerMessage } from '../../net/protocoloDoVolante'
import type { PlayerConnection } from './contrato'
import type { PlayerState } from './estado'

export interface VolanteDaPagina {
  /** `null` = ela não está em veículo nenhum. */
  readonly dela: VolanteDela | null
  /** `performance.now()` da chegada: os segundos de um pedido correm daqui. */
  readonly desde: number
  /** O último "não". `n` cresce a cada um: a tela o mostra uma vez por número. */
  readonly aviso?: { readonly n: number; readonly motivo: MotivoDoVolante }
}

export interface ContextoDoVolanteNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage) => boolean
}

export type PedidosDoVolante = Pick<PlayerConnection, 'dirigir' | 'pedirVolante' | 'passarVolante' | 'responderVolante' | 'largarVolante' | 'mudarAltura' | 'usarGuindaste'>

/** Outro lugar, outro motorista: o "não" de antes já não diz nada (o "Agora não" ao lado de "Você no leme"). O pedido que caiu não conta: ele chega junto do "não". */
const mudouDeMao = (a: VolanteDela | null, b: VolanteDela | null): boolean => a?.lugar !== b?.lugar || a?.leme !== b?.leme || a?.nome !== b?.nome

export function criarVolanteNaConexao(ctx: ContextoDoVolanteNaConexao): { despacharVolante: (data: Record<string, unknown>) => void; pedidosDoVolante: PedidosDoVolante } {
  let avisos = 0
  const mandar = (msg: VolantePlayerMessage): boolean => ctx.state.status === 'playing' && ctx.send(msg)
  return {
    despacharVolante(data) {
      const msg = VOLANTE_LIGADO ? parseVolanteHostMessage(data) : null
      if (msg === null) return
      // O estado vale mesmo antes do mapa: a tela dela pode sair numa tarefa depois (o passo de um colega adia a dos outros), e o
      // mestre não manda de novo o que ela já recebeu. A página só o mostra com o mapa.
      const antes: VolanteDaPagina = ctx.state.volante ?? { dela: null, desde: 0 }
      if (msg.type === 'volante.estado') {
        const { aviso, ...resto } = antes
        ctx.setState({ volante: { ...resto, dela: msg.volante, desde: performance.now(), ...(aviso === undefined || mudouDeMao(antes.dela, msg.volante) ? {} : { aviso }) } })
      }
      else ctx.setState({ volante: { ...antes, aviso: { n: (avisos += 1), motivo: msg.motivo } } })
    },
    pedidosDoVolante: {
      dirigir: () => mandar({ type: 'volante.dirigir' }),
      pedirVolante: () => mandar({ type: 'volante.pedir' }),
      passarVolante: (para) => mandar(para === undefined ? { type: 'volante.passar' } : { type: 'volante.passar', para }),
      responderVolante: (pedidoId, aceita) => mandar({ type: 'volante.responder', pedidoId, aceita }),
      largarVolante: () => mandar({ type: 'volante.largar' }),
      mudarAltura: (nivel) => mandar({ type: 'volante.altura', nivel }),
      usarGuindaste: () => mandar({ type: 'volante.guindaste' }),
    },
  }
}
