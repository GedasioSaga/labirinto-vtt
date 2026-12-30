/**
 * CANHÃO QUE ATIRA (ideia 18) na conexão da jogadora: os tiros que chegam (já cortados pela luz dela), e o canhão na mão
 * dela (25/12/2026): os três pedidos e as respostas do mestre. A página não decide nada: guarda o que o mestre disse, e a
 * mira dela roda a mesma regra (`regras/canhao.ts`).
 */
import type { PlayerMessage } from '../../net/protocol'
import { parseCanhaoHostMessage, type CanhaoNaMaoNoFio, type PorqueLargou, type RecusaDoCanhao, type ResultadoDoTiro, type TiroDeCanhaoNoFio } from '../../net/protocoloDoCanhao'
import { motivoNaTela, type FichaRecusada } from '../../net/protocolo/fichaRecusada'
import type { PlayerConnection } from './contrato'
import type { PlayerState } from './estado'

/** Um tiro fica na lista até o voo, a queda e a fumaça acabarem (o mais longo é o gigante, ~2 s, mais a fumaça). */
export const TIRO_NA_TELA_MS = 8000
/** Teto de tiros guardados (o antiaéreo atira a cada 1,1 s). */
const TIROS_MAX = 12
/** Pedido sem resposta depois disto: o botão volta a valer. */
const ESPERA_DA_RESPOSTA_MS = 4000

/** O canhão na mão dela. Os instantes são de `performance.now()`. */
export interface CanhaoNaMao extends CanhaoNaMaoNoFio {
  readonly desde: number
  /** Antes disto o mestre não aceita outro tiro. */
  readonly proximo: number
  /** Quando a última bala do tiro dela cai (0 = nenhum tiro). */
  readonly quedaEm: number
}

/** O último recado do canhão. `n` cresce a cada um: a tela o mostra uma vez por número. */
export interface AvisoDoCanhao {
  readonly n: number
  readonly em: number
  readonly recado: RecadoDoCanhao
}
/** Por que o mestre não deixou ou o canhão se soltou, ou o que ele decidiu do tiro dela. */
export type RecadoDoCanhao = { readonly porque: RecusaDoCanhao | PorqueLargou | FichaRecusada; readonly faltaS?: number } | { readonly resultado: ResultadoDoTiro }

export interface CanhaoDaPagina {
  readonly tiros: ReadonlyArray<TiroDeCanhaoNoFio & { recebidoEm: number }>
  readonly naMao?: CanhaoNaMao
  readonly aviso?: AvisoDoCanhao
}

export interface ContextoDoCanhaoNaConexao {
  readonly state: PlayerState
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly send: (message: PlayerMessage) => boolean
}

export type PedidosDoCanhao = Pick<PlayerConnection, 'pegarCanhao' | 'atirarDoCanhao' | 'largarCanhao'>

const SEM_CANHAO: CanhaoDaPagina = { tiros: [] }
/** O tremor sem tiro (`canhao.tremor`): o mestre não diz que canhão foi. Sem queda nem boca, o palco só treme e faz o baque. */
const SO_TREME = { modelo: 'muralha', forma: 'reta', voo: 0, area: 0, quedas: [] } as const satisfies Omit<TiroDeCanhaoNoFio, 'id'>

export function criarCanhaoNaConexao(ctx: ContextoDoCanhaoNaConexao): { despacharCanhao: (data: Record<string, unknown>) => void; pedidosDoCanhao: PedidosDoCanhao } {
  /** O pegar que saiu e ainda não teve resposta: dois toques seguidos mandam um pedido só. */
  let pedidoEm = Number.NEGATIVE_INFINITY
  /** Quantos recados já saíram. Fica fora do estado: pegar o canhão apaga o `aviso`, e um número repetido a tela não mostra. */
  let recados = 0

  const agoraMesmo = () => ctx.state.canhao ?? SEM_CANHAO
  const guardar = (canhao: CanhaoDaPagina) => ctx.setState({ canhao })
  const avisar = (recado: RecadoDoCanhao, naMao: CanhaoNaMao | undefined) => {
    recados += 1
    guardar({ tiros: agoraMesmo().tiros, ...(naMao === undefined ? {} : { naMao }), aviso: { n: recados, em: performance.now(), recado } })
  }

  function despacharCanhao(data: Record<string, unknown>): void {
    if (ctx.state.status !== 'playing') return
    const msg = parseCanhaoHostMessage(data)
    if (msg === null) return
    const agora = performance.now()
    const antes = agoraMesmo()
    if (msg.type === 'canhao.tiro' || msg.type === 'canhao.tremor') {
      const tiro: TiroDeCanhaoNoFio =
        msg.type === 'canhao.tiro' ? msg.tiro : { ...SO_TREME, id: `tremor-${agora}`, tremor: { px: msg.px, s: msg.s }, ...(msg.som === undefined ? {} : { efeitos: { som: msg.som } }) }
      const tiros = antes.tiros.filter((t) => agora - t.recebidoEm < TIRO_NA_TELA_MS && t.id !== tiro.id)
      guardar({ ...antes, tiros: [...tiros, { ...tiro, recebidoEm: agora }].slice(-TIROS_MAX) })
      return
    }
    if (msg.type === 'canhao.resultado') {
      avisar({ resultado: { decisao: msg.decisao, pegos: msg.pegos } }, antes.naMao)
      return
    }
    pedidoEm = Number.NEGATIVE_INFINITY
    const naMao = antes.naMao?.peca === msg.peca ? antes.naMao : undefined
    if (msg.type === 'canhao.naMao') {
      const { peca, modelo, alcance, esperaS, municao, som, coice, vista, atravessa, altura } = msg
      const proximo = esperaS === undefined ? (naMao?.proximo ?? 0) : agora + esperaS * 1000
      // Algo mudou no meio (o alcance, a recarga, uma bala a menos): a mira continua, com o número novo.
      guardar({ tiros: antes.tiros, naMao: { peca, modelo, alcance, ...(municao === undefined ? {} : { municao }), ...(som === undefined ? {} : { som }), ...(coice === undefined ? {} : { coice }), ...(vista === undefined ? {} : { vista }), ...(atravessa === undefined ? {} : { atravessa }), ...(altura === undefined ? {} : { altura }), desde: naMao?.desde ?? agora, proximo, quedaEm: naMao?.quedaEm ?? 0 } })
      return
    }
    if (msg.type === 'canhao.foi') {
      if (naMao !== undefined) guardar({ tiros: antes.tiros, naMao: { ...naMao, proximo: agora + msg.esperaS * 1000, quedaEm: agora + msg.ultimaQuedaS * 1000 } })
      return
    }
    if (msg.type === 'canhao.largou') {
      // O "largou" de um canhão que ela já não tem não tira o de agora nem diz nada.
      if (naMao !== undefined) avisar({ porque: msg.porque }, undefined)
      return
    }
    avisar({ porque: motivoNaTela(data, msg.porque), ...(msg.faltaS === undefined ? {} : { faltaS: msg.faltaS }) }, antes.naMao)
  }

  return {
    despacharCanhao,
    pedidosDoCanhao: {
      pegarCanhao(propId) {
        const agora = performance.now()
        if (ctx.state.status !== 'playing' || agoraMesmo().naMao !== undefined || agora - pedidoEm < ESPERA_DA_RESPOSTA_MS) return false
        const saiu = ctx.send({ type: 'canhao.pegar', propId })
        if (saiu) pedidoEm = agora
        return saiu
      },
      atirarDoCanhao(x, y, firmeza) {
        const naMao = agoraMesmo().naMao
        return ctx.state.status === 'playing' && naMao !== undefined && ctx.send({ type: 'canhao.atirar', propId: naMao.peca, x, y, firmeza })
      },
      largarCanhao() {
        const antes = agoraMesmo()
        if (antes.naMao === undefined) return
        ctx.send({ type: 'canhao.largar' })
        guardar({ tiros: antes.tiros })
      },
    },
  }
}
