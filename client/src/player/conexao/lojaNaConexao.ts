/**
 * A LOJA NA PÁGINA DO JOGADOR: o que o mestre manda (`loja.vitrine`, `loja.mesa`, `loja.selo`, `loja.nao`, `loja.fechou`) e os pedidos dela. A
 * página não decide nada: mostra a última mesa do mestre. Recarregou no meio, a vitrine e a mesa voltam sozinhas.
 */
import type { RespostaDaLoja } from '../../loja/jogadora/respostas'
import { parseLojaHostMessage, type AcaoDaLoja, type LeilaoParaEla, type LojaPlayerMessage, type MotivoDeSair } from '../../net/protocoloDaLoja'
import type { MesaDela, VitrineParaEla } from '../../regras/loja/vista'
import type { PlayerState } from './estado'

export interface LojaDaPagina {
  pinId: string
  vitrine: VitrineParaEla
  mesa: MesaDela | null
  /** As últimas respostas do mestre aos gestos dela, da mais velha para a mais nova. */
  respostas: RespostaDaLoja[]
}
/** Por que a loja se fechou sem ela pedir. `n` cresce a cada aviso. */
export interface AvisoDaLoja {
  n: number
  pinId: string
  motivo: Exclude<MotivoDeSair, 'saiu'>
}
/** O leilão que ela acompanha, dentro ou fora da loja. */
export interface LeilaoDaPagina {
  pinId: string
  leilao: LeilaoParaEla
  /** Quando chegou, no relógio da página: o que falta para a batida conta daqui. */
  chegouEm: number
  /** Por que o último lance dela não valeu. `n` cresce a cada recusa. */
  recusa?: { n: number; texto: string }
}
export interface PedidosDaLoja {
  /** Pede para entrar na loja do ponto. `false` = nada saiu. A vitrine chega em `PlayerState.loja`. */
  entrarNaLoja(pinId: string): boolean
  sairDaLoja(): void
  /** Manda um gesto e devolve o nome do pedido, que volta na resposta; `null` = nada saiu. */
  fazerNaLoja(acao: AcaoDaLoja): string | null
  /** O lance dela no leilão. `false` = nada saiu. */
  darLance(valor: number): boolean
  /** Tira da tela o leilão que acabou. */
  fecharOLeilao(): void
}

const RESPOSTAS_LEMBRADAS = 12
const AVISO_MS = 5000

interface ContextoDaLoja {
  state: PlayerState
  setState: (patch: Partial<PlayerState>) => void
  send: (msg: LojaPlayerMessage) => boolean
}

export function criarLojaNaConexao(ctx: ContextoDaLoja) {
  let vez = 0
  let pedidos = 0
  /** Ela já saiu deste ponto: a mesa que ainda vinha no caminho não reabre a tela. */
  let saiuDe: string | null = null
  let ultimoLance: string | null = null
  // Outra página dela, recarregada, não pode repetir o nome de um pedido já atendido.
  const daPagina = Math.random().toString(36).slice(2, 8)
  const mandar = (msg: LojaPlayerMessage): boolean => ctx.state.status === 'playing' && ctx.send(msg)

  const pedidosDaLoja: PedidosDaLoja = {
    entrarNaLoja(pinId) {
      saiuDe = null
      return mandar({ type: 'loja.entrar', pinId })
    },
    sairDaLoja() {
      const { loja } = ctx.state
      if (loja === undefined) return
      saiuDe = loja.pinId
      mandar({ type: 'loja.sair', pinId: loja.pinId })
      ctx.setState({ loja: undefined })
    },
    fazerNaLoja(acao) {
      const { loja } = ctx.state
      if (loja === undefined) return null
      const pedido = `${daPagina}-${(pedidos += 1)}`
      return mandar({ type: 'loja.fazer', pinId: loja.pinId, pedido, acao }) ? pedido : null
    },
    darLance(valor) {
      const { leilao } = ctx.state
      if (leilao === undefined) return false
      ultimoLance = `${daPagina}-${(pedidos += 1)}`
      return mandar({ type: 'loja.fazer', pinId: leilao.pinId, pedido: ultimoLance, acao: { t: 'lance', valor } })
    },
    fecharOLeilao() {
      if (ctx.state.leilao !== undefined) ctx.setState({ leilao: undefined })
    },
  }
  /** Ela saiu sem ligação, e o mestre ainda a tem lá dentro: a despedida vai de novo. */
  const despedirDeNovo = (pinId: string): void => void (saiuDe === pinId && mandar({ type: 'loja.sair', pinId }))

  return {
    pedidosDaLoja,
    despacharLoja(data: Record<string, unknown>): void {
      const msg = parseLojaHostMessage(data)
      if (msg === null) return
      if (msg.type === 'loja.leilao') return ctx.setState({ leilao: msg.leilao === null ? undefined : { pinId: msg.pinId, leilao: msg.leilao, chegouEm: performance.now() } })
      const { leilao } = ctx.state
      if (msg.type === 'loja.nao' && msg.pedido !== undefined && msg.pedido === ultimoLance) {
        if (leilao !== undefined) ctx.setState({ leilao: { ...leilao, recusa: { n: (vez += 1), texto: msg.texto } } })
        return
      }
      const antes = ctx.state.loja?.pinId === msg.pinId ? ctx.state.loja : undefined
      const responder = (loja: LojaDaPagina, r: RespostaDaLoja): void => ctx.setState({ loja: { ...loja, respostas: [...loja.respostas, r].slice(-RESPOSTAS_LEMBRADAS) } })
      if (msg.type === 'loja.fechou') {
        saiuDe = null
        if (msg.motivo === 'saiu') return ctx.setState({ ...(antes === undefined ? {} : { loja: undefined }) })
        const aviso: AvisoDaLoja = { n: (vez += 1), pinId: msg.pinId, motivo: msg.motivo }
        ctx.setState({ loja: undefined, avisoDaLoja: aviso })
        setTimeout(() => {
          if (ctx.state.avisoDaLoja?.n === aviso.n) ctx.setState({ avisoDaLoja: undefined })
        }, AVISO_MS)
      } else if (msg.type === 'loja.vitrine') {
        if (saiuDe === msg.pinId) return despedirDeNovo(msg.pinId)
        ctx.setState({ loja: { pinId: msg.pinId, vitrine: msg.vitrine, mesa: antes?.mesa ?? null, respostas: antes?.respostas ?? [] }, avisoDaLoja: undefined })
      } else if (antes === undefined) return despedirDeNovo(msg.pinId)
      else if (msg.type === 'loja.mesa') {
        const loja = { ...antes, mesa: msg.mesa }
        if (msg.pedido === undefined) ctx.setState({ loja })
        else responder(loja, { t: 'mesa', vez: (vez += 1), pedido: msg.pedido })
      } else {
        const eco = { vez: (vez += 1), ...(msg.pedido === undefined ? {} : { pedido: msg.pedido }) }
        if (msg.type === 'loja.nao') responder(antes, { t: 'nao', texto: msg.texto, ...eco })
        else responder(antes, { t: 'selo', saldo: msg.saldo, poupou: msg.poupou, levou: msg.levou, vendeu: msg.vendeu, ...eco })
      }
    },
  }
}
