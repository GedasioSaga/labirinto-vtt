/**
 * O VOLANTE NA PONTE (V2 dos veículos, 26/12/2026): aplica as mudanças de quem dirige (a ficha que vai para cima do veículo, a
 * marca de motorista, a que volta para dentro) todas antes de mandar uma tela, põe o pedido do lugar do NPC na Caixa do
 * mestre e tira de lá o que caiu, e conta os 30 s de cada pedido (`net/sessao/volanteNaSessao.ts`).
 */
import type { ToastSink } from '../avisosDaPonte'
import type { AppliedTransfer, HostResult, HostSession, HostWorld } from '../hostSession'
import type { PassoDoVolante } from '../sessao/tiposDosPedidos'
import { volanteRequestLine } from './textosDaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'

export interface ContextoDoVolanteNaPonte {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  world: () => HostWorld
  /** O relógio da sessão: o prazo do pedido é contado nele. */
  clock: () => number
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: () => void
  /** A ficha e quem a acompanha trocam de cena; fora do diário de viagens: ir ao leme não é viagem. */
  applyTransferAlong: (transfer: AppliedTransfer) => boolean
  pruneTravelToasts: () => void
  notifyPlayersIfChanged: () => void
}

export function criarVolanteNaPonte(ctx: ContextoDoVolanteNaPonte) {
  const { deps, toastSink, lerSessao, world, clock, dispatch, broadcastNow, applyTransferAlong, pruneTravelToasts, notifyPlayersIfChanged } = ctx
  const avisos = new Map<string, string>()
  let relogio: ReturnType<typeof setTimeout> | null = null

  const aplicar = (passo: PassoDoVolante): boolean => {
    if (passo.tipo === 'travessia') return applyTransferAlong(passo.transfer)
    if (deps.applyVehicle === undefined) return false
    deps.applyVehicle(passo.change)
    return true
  }

  /** Todas as mudanças, depois os avisos, depois uma tela só. O primeiro passo que não der (a ficha sumiu) para tudo. */
  const concluirVolante = (result: HostResult, passos: readonly PassoDoVolante[]): void => {
    const foi = passos.every(aplicar)
    if (foi) void dispatch(result)
    pruneTravelToasts()
    broadcastNow()
    notifyPlayersIfChanged()
    acertarVolante()
  }

  const responder = (id: string, aceita: boolean): void => {
    const session = lerSessao()
    if (session === null) return
    const result = session.responderPedidoDoVolante(id, aceita, world())
    if (result.volante !== undefined) concluirVolante(result, result.volante)
    else {
      void dispatch(result)
      acertarVolante()
    }
  }

  const vencer = (): void => {
    relogio = null
    const session = lerSessao()
    if (session === null) return
    void dispatch(session.vencerPedidosDoVolante(world()))
    acertarVolante()
  }

  /** A Caixa e o relógio do jeito dos pedidos em aberto: linha nova entra, a que caiu (respondida, vencida, sem sentido) sai. */
  function acertarVolante(): void {
    const session = lerSessao()
    const vence = session?.vencimentoDoVolante() ?? null
    if (relogio !== null) clearTimeout(relogio)
    relogio = vence === null ? null : setTimeout(vencer, Math.max(0, vence - clock()))
    if (avisos.size === 0 && vence === null) return
    const abertos = session === null || vence === null ? [] : session.pedidosDoVolante(world())
    for (const [id, toastId] of [...avisos]) {
      if (abertos.some((p) => p.id === id)) continue
      avisos.delete(id)
      toastSink.dismiss(toastId)
    }
    for (const pedido of abertos) {
      if (avisos.has(pedido.id)) continue
      avisos.set(
        pedido.id,
        toastSink.push('instrucao', volanteRequestLine(pedido), null, {
          actions: [
            { label: 'Deixar', run: () => responder(pedido.id, true) },
            { label: 'Recusar', run: () => responder(pedido.id, false) },
          ],
          onDismiss: () => responder(pedido.id, false),
          grupo: 'Pedidos',
          sempreEmCaixa: true,
        }),
      )
    }
  }

  /**
   * Quem caiu, foi expulso ou saiu por um instante já não segura o volante, e quem voltou lê quem o tem: agora, sem esperar o
   * mapa mudar. Quem chama é `notifyPlayersIfChanged` (`paineisDoMestreNaPonte.ts`), o lugar por onde toda essa mudança passa.
   */
  const atualizarVolante = (): void => {
    const session = lerSessao()
    if (session === null) return acertarVolante()
    const result = session.atualizarVolante(world())
    if (result.volante !== undefined) return concluirVolante(result, result.volante)
    void dispatch(result)
    acertarVolante()
  }

  const esquecerVolante = (): void => {
    if (relogio !== null) clearTimeout(relogio)
    relogio = null
    for (const toastId of avisos.values()) toastSink.dismiss(toastId)
    avisos.clear()
  }

  return { concluirVolante, acertarVolante, atualizarVolante, esquecerVolante }
}
