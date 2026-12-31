/**
 * AS PEÇAS QUE SE USAM (29/12/2026) na conexão da jogadora: o quadro de investigação aberto na tela dela, o extintor e o apito do
 * pórtico. O que o quadro mostra chega montado para ela (`regras/quadro/vista.ts`); aqui só se guarda e se pede.
 */
import type { PlayerMessage } from '../../net/protocol'
import { parsePecaDeUsoHostMessage } from '../../net/protocoloDasPecasDeUso'
import type { RecusaNoQuadro, RespostaDoExtintor } from '../../regras/quadro/textos'
import type { VistaDoQuadro } from '../../regras/quadro/vista'
import type { PlayerConnection } from './contrato'
import type { PlayerState } from './estado'

/** O segundo toque dentro disto é o mesmo gesto. */
const MESMO_GESTO_MS = 350

export interface QuadroAberto {
  readonly propId: string
  readonly vista: VistaDoQuadro
  readonly podePrender: boolean
}

/** O último recado. `n` cresce a cada um: a tela o mostra uma vez por número. */
export interface RecadoDaPeca {
  readonly n: number
  readonly recado: { readonly quadro: RecusaNoQuadro } | { readonly extintor: RespostaDoExtintor } | { readonly novidade: true }
}

export interface PecasDeUsoDaPagina {
  readonly quadro?: QuadroAberto
  readonly recado?: RecadoDaPeca
  /** O último apito do pórtico que só apita com metal. */
  readonly apito?: { readonly n: number; readonly propId: string }
}

export interface ContextoDasPecasDeUsoNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage) => boolean
}

export type PedidosDasPecasDeUso = Pick<PlayerConnection, 'olharQuadro' | 'fecharQuadro' | 'prenderNoQuadro' | 'tirarDoQuadro' | 'usarExtintor' | 'mandarPlataforma'>

export function criarPecasDeUsoNaConexao(ctx: ContextoDasPecasDeUsoNaConexao): { despacharPecaDeUso: (data: Record<string, unknown>) => void; pedidosDasPecasDeUso: PedidosDasPecasDeUso } {
  let ultimoGesto = Number.NEGATIVE_INFINITY
  let conta = 0
  /** O quadro que ela pediu para olhar e ainda não respondeu. */
  let pedido: string | null = null

  const mudar = (patch: Partial<PecasDeUsoDaPagina>): void => ctx.setState({ pecasDeUso: { ...ctx.state.pecasDeUso, ...patch } })
  const proximo = (): number => (conta += 1)
  const gesto = (): boolean => {
    const agora = performance.now()
    if (ctx.state.status !== 'playing' || agora - ultimoGesto < MESMO_GESTO_MS) return false
    ultimoGesto = agora
    return true
  }

  return {
    despacharPecaDeUso(data) {
      const msg = ctx.state.status === 'playing' ? parsePecaDeUsoHostMessage(data) : null
      if (msg === null) return
      const { propId } = msg
      const aberto = ctx.state.pecasDeUso?.quadro
      switch (msg.type) {
        case 'quadro.vista':
          // A vista de um quadro que ela já fechou não o reabre.
          if (pedido !== propId && aberto?.propId !== propId) return
          pedido = null
          mudar({ quadro: { propId, vista: msg.vista, podePrender: msg.podePrender === true } })
          return
        case 'quadro.recusado': {
          const eraOlhar = pedido === propId
          if (eraOlhar) pedido = null
          mudar({ recado: { n: proximo(), recado: { quadro: msg.motivo } }, ...(eraOlhar ? { quadro: undefined } : {}) })
          return
        }
        case 'quadro.novidade':
          mudar({ recado: { n: proximo(), recado: { novidade: true } } })
          return
        case 'extintor.resposta':
          mudar({ recado: { n: proximo(), recado: { extintor: msg.como } } })
          return
        case 'detector.apitou':
          mudar({ apito: { n: proximo(), propId } })
      }
    },
    pedidosDasPecasDeUso: {
      olharQuadro(propId) {
        if (!gesto()) return false
        const saiu = ctx.send({ type: 'quadro.olhar', propId })
        if (saiu) pedido = propId
        return saiu
      },
      fecharQuadro() {
        const aberto = ctx.state.pecasDeUso?.quadro
        pedido = null
        if (aberto === undefined) return
        mudar({ quadro: undefined })
        ctx.send({ type: 'quadro.fechar', propId: aberto.propId })
      },
      prenderNoQuadro(texto) {
        const aberto = ctx.state.pecasDeUso?.quadro
        return aberto !== undefined && gesto() && ctx.send({ type: 'quadro.prender', propId: aberto.propId, texto })
      },
      tirarDoQuadro(itemId) {
        const aberto = ctx.state.pecasDeUso?.quadro
        return aberto !== undefined && gesto() && ctx.send({ type: 'quadro.tirar', propId: aberto.propId, itemId })
      },
      usarExtintor(propId) {
        return gesto() && ctx.send({ type: 'extintor.usar', propId })
      },
      mandarPlataforma(x, y, piso) {
        return gesto() && ctx.send({ type: 'plataforma.ir', x, y, piso })
      },
    },
  }
}
