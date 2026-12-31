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
/** Um leilão que ela acompanha, dentro ou fora da loja: um por loja da cena. */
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
  /** O lance dela no leilão da loja do ponto. `false` = nada saiu. */
  darLance(pinId: string, valor: number): boolean
  /** Tira da tela o leilão que acabou nessa loja. */
  fecharOLeilao(pinId: string): void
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
  let ultimoLance: { pedido: string; pinId: string } | null = null
  // Outra página dela, recarregada, não pode repetir o nome de um pedido já atendido.
  const daPagina = Math.random().toString(36).slice(2, 8)
  const mandar = (msg: LojaPlayerMessage): boolean => ctx.state.status === 'playing' && ctx.send(msg)

  /** Os leilões da tela com o desta loja trocado, cada um no lugar em que apareceu; `null` = tira o dela, e os das outras lojas ficam. */
  const comOLeilao = (pinId: string, novo: LeilaoDaPagina | null): Pick<PlayerState, 'leiloes'> => {
    const antes = ctx.state.leiloes ?? []
    const novos = novo === null ? [] : [novo]
    const depois = antes.some((l) => l.pinId === pinId) ? antes.flatMap((l) => (l.pinId === pinId ? novos : [l])) : [...antes, ...novos]
    return { leiloes: depois.length === 0 ? undefined : depois }
  }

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
    darLance(pinId, valor) {
      const dela = ctx.state.leiloes?.find((l) => l.pinId === pinId)
      if (dela === undefined) return false
      const pedido = `${daPagina}-${(pedidos += 1)}`
      ultimoLance = { pedido, pinId }
      return mandar({ type: 'loja.fazer', pinId, pedido, acao: { t: 'lance', valor, leilao: dela.leilao.id } })
    },
    fecharOLeilao(pinId) {
      if (ctx.state.leiloes?.some((l) => l.pinId === pinId) === true) ctx.setState(comOLeilao(pinId, null))
    },
  }
  /** Ela saiu sem ligação, e o mestre ainda a tem lá dentro: a despedida vai de novo. */
  const despedirDeNovo = (pinId: string): void => void (saiuDe === pinId && mandar({ type: 'loja.sair', pinId }))

  return {
    pedidosDaLoja,
    despacharLoja(data: Record<string, unknown>): void {
      const msg = parseLojaHostMessage(data)
      if (msg === null) return
      if (msg.type === 'loja.leilao') return ctx.setState(comOLeilao(msg.pinId, msg.leilao === null ? null : { pinId: msg.pinId, leilao: msg.leilao, chegouEm: performance.now() }))
      const lance = ultimoLance
      if (msg.type === 'loja.nao' && lance !== null && msg.pedido === lance.pedido) {
        const { pinId } = lance
        const dela = ctx.state.leiloes?.find((l) => l.pinId === pinId)
        if (dela !== undefined) ctx.setState(comOLeilao(pinId, { ...dela, recusa: { n: (vez += 1), texto: msg.texto } }))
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
