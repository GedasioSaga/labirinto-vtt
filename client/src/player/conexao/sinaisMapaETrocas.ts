/** Os sinais no mapa, o aviso do mapa passado (`map.shared`/`map.given`), o reenvio do dar depois de um `dar.devagar` e o pedido de troca ao NPC. Saiu da closure de `createPlayerConnection`. */
import { MAX_ACTIVE_SIGNALS, type SignalMark, SIGNAL_TTL_MS } from '../../lib/signals'
import type { DarDevagarMessage } from '../../net/protocoloDoDevagar'
import { REENVIO_DO_DAR_VALE_MS, FOLGA_DO_REENVIO_MS } from './itensETrocas'
import type { PedidoDeTroca } from '../../net/protocoloDaTroca'
import { PEDIDO_DA_MOCHILA_ESPERA_MS } from '../../net/protocoloDaMochila'
import { MAP_SHARED_NOTICE_TTL_MS } from './chatECorreio'
import { parseMapShareMessage } from '../../net/protocol'
import type { PlayerState } from './estado'
import type { criarPedidosNoAr } from './pedidosNoAr'
import type { criarEnvios } from './envios'
import type { VariaveisDaConexao } from './variaveis'

/** O que criarSinaisMapaETrocas usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDosSinaisMapaETrocas extends Pick<VariaveisDaConexao, 'signalTimers' | 'nextSignalId' | 'state' | 'reenviosDoDar' | 'nextNoticeId' | 'nextReqId' | 'pedidosDaTroca' | 'mapSharedTimer'> {
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly showItemNotice: ReturnType<typeof criarPedidosNoAr>['showItemNotice']
  readonly send: ReturnType<typeof criarEnvios>['send']
}

export function criarSinaisMapaETrocas(ctx: ContextoDosSinaisMapaETrocas) {
  function clearSignalTimers(): void {
    for (const timer of ctx.signalTimers.values()) clearTimeout(timer)
    ctx.signalTimers.clear()
  }

  function addSignal(x: number, y: number, from: string, color: string, unheard: boolean): void {
    const id = `s${ctx.nextSignalId++}`
    const current = ctx.state.signals ?? []
    // Acima do teto sai o mais antigo; o timer dele vira no-op ao não achar o id.
    const kept = current.length >= MAX_ACTIVE_SIGNALS ? current.slice(current.length - MAX_ACTIVE_SIGNALS + 1) : current
    const mark: SignalMark = { id, x, y, name: from, color, createdAt: Date.now() }
    if (unheard) mark.unheard = true
    ctx.setState({ signals: [...kept, mark] })
    ctx.signalTimers.set(
      id,
      setTimeout(() => {
        ctx.signalTimers.delete(id)
        ctx.setState({ signals: (ctx.state.signals ?? []).filter((s) => s.id !== id) })
      }, SIGNAL_TTL_MS),
    )
  }

  /**
   * O host leu o pedido cedo demais (`protocoloDoDevagar.ts`). Na 1ª vez, o mesmo pedido volta sozinho,
   * passado o que falta: a jogadora não lê nada. Se o reenvio também voltar devagar, aí ela lê o motivo.
   */
  function receberDarDevagar({ pedido, esperarMs }: DarDevagarMessage): void {
    const chave = JSON.stringify(pedido)
    const agora = Date.now()
    for (const [outra, quando] of ctx.reenviosDoDar) if (agora - quando > REENVIO_DO_DAR_VALE_MS) ctx.reenviosDoDar.delete(outra)
    if (ctx.reenviosDoDar.delete(chave)) {
      ctx.showItemNotice({ id: ctx.nextNoticeId++, phase: pedido.type === 'item.give' ? 'give_rejected' : 'coins_rejected', reason: 'devagar' })
      return
    }
    setTimeout(() => {
      if (ctx.state.status !== 'playing') return
      ctx.reenviosDoDar.set(chave, Date.now())
      ctx.send(pedido)
    }, esperarMs + FOLGA_DO_REENVIO_MS)
  }

  /** A ficha está na tela e não é dele nem de um colega (`partyTokens`, que o host sempre manda): um NPC do mestre. */
  function ehNpcNaTela(tokenId: string): boolean {
    if ((ctx.state.ownTokens ?? []).includes(tokenId) || (ctx.state.partyTokens ?? []).includes(tokenId)) return false
    return (ctx.state.map?.tokens ?? []).some((t) => t.id === tokenId)
  }

  /** Manda o pedido ao NPC; resolve com `null` quando ele chega à Caixa do mestre, ou com o porquê da recusa do host. */
  function pedirAoNpc(pedido: PedidoDeTroca): Promise<string | null> {
    const reqId = `t${ctx.nextReqId++}`
    if (!ctx.send({ ...pedido, reqId })) return Promise.resolve('Sem conexão com o mestre')
    return new Promise((resolve) => {
      ctx.pedidosDaTroca.set(reqId, resolve)
      setTimeout(() => {
        if (ctx.pedidosDaTroca.delete(reqId)) resolve('O mestre não respondeu: tente de novo')
      }, PEDIDO_DA_MOCHILA_ESPERA_MS)
    })
  }

  function clearMapSharedTimer(): void {
    if (ctx.mapSharedTimer !== null) clearTimeout(ctx.mapSharedTimer)
    ctx.mapSharedTimer = null
  }

  /** "Ana mostrou o próprio mapa a você" (ou, com `null`, o mapa de papel do mestre): fica alguns segundos e sai sozinho. */
  function showMapShared(from: string | null): void {
    clearMapSharedTimer()
    ctx.setState({ mapShared: { id: ctx.nextNoticeId++, from } })
    ctx.mapSharedTimer = setTimeout(() => {
      ctx.mapSharedTimer = null
      ctx.setState({ mapShared: undefined })
    }, MAP_SHARED_NOTICE_TTL_MS)
  }

  /** PASSAR O MAPA: o aviso de quem recebe e a resposta do host a quem mostrou. */
  function handleMapShareMessage(data: unknown): void {
    const msg = parseMapShareMessage(data)
    // Sem mapa na tela, não há onde ler o aviso nem a resposta.
    if (msg === null || ctx.state.status !== 'playing') return
    if (msg.type === 'map.shared') {
      showMapShared(msg.from)
      return
    }
    if (msg.type === 'map.given') {
      showMapShared(null)
      return
    }
    if (ctx.state.mapShare?.phase !== 'sending' || ctx.state.mapShare.to !== msg.to) return
    ctx.setState({ mapShare: { to: msg.to, phase: msg.ok ? 'ok' : msg.reason === 'too_soon' ? 'too_soon' : 'failed' } })
  }

  return { clearSignalTimers, addSignal, receberDarDevagar, ehNpcNaTela, pedirAoNpc, clearMapSharedTimer, showMapShared, handleMapShareMessage }
}
