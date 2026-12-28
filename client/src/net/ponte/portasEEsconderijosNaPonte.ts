/**
 * As portas e o esconder-se no mapa do mestre: a porta trancada pedida, o
 * esconder-se, a disputa da barra, a doação, o aviso do ferrolho, a porta que
 * a sessão mandou abrir ou fechar e o nível da água. Saiu do
 * `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type {
  AppliedDoor,
  AppliedNivelDaAgua,
  BarDispute,
  Doacao,
  DoorRequest,
  HideRequest,
  HostResult,
  HostSession,
  HostWorld,
  PartesDoBroadcast,
  TrancaAviso,
} from '../hostSession'
import { TOKEN_ACTION_REPLY_MAX_LENGTH } from '../../lib/tokenActions'
import type { EcoNaPonte, PedidoDeEco } from './ecoNaPonte'
import type { HostBridgeDeps } from './tiposDaPonte'
import { doacaoLine, doorRequestLine, hideRequestLine } from './textosDaPonte'

/** O que as portas leem da ponte. A sessão (`let` do `createHostBridge`) entra como `lerSessao`. */
export interface ContextoDasPortas {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  doorRequestToasts: Map<string, string>
  hideToasts: Map<string, string>
  disputeToasts: Map<string, string>
  world: () => HostWorld
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  prepararEco: EcoNaPonte['preparar']
}

export function criarPortasEEsconderijosNaPonte(ctx: ContextoDasPortas) {
  const { deps, toastSink, lerSessao, doorRequestToasts, hideToasts, disputeToasts, world, dispatch, broadcastNow, prepararEco } = ctx

  /**
   * Resposta ao pedido da porta trancada. "Destrancar e abrir" tira o cadeado
   * e abre pela store (a cena de fundo quando a porta está lá), manda "O
   * mestre abriu" e o snapshot na hora: a porta abre para quem a vê.
   */
  const answerDoor = (requestId: string, allow: boolean, resposta = '') => {
    const session = lerSessao()
    const toastId = doorRequestToasts.get(requestId)
    doorRequestToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denyDoorRequest(requestId, resposta))
      return
    }
    const result = session.approveDoorRequest(requestId, world(), resposta)
    if (result.applyDoor !== undefined) deps.unlockAndOpenDoor?.(result.applyDoor.wallId, result.applyDoor.sceneId)
    void dispatch(result)
    broadcastNow()
  }

  /**
   * Pedido da porta trancada: uma linha no grupo "Pedidos", a mesma caixa dos
   * pedidos de passagem. Espera o mestre como eles (o × vale "Não"), e o
   * "Deixar todos" da caixa responde "Destrancar e abrir" (`emLote`). O campo
   * "Resposta só para <jogador>" (caça J3, molde do pedido de ação) leva o
   * que o mestre escreve, junto com o botão, só a quem pediu.
   */
  const askDoor = (request: DoorRequest) => {
    const toastId = toastSink.push('instrucao', doorRequestLine(request), null, {
      actions: [
        { label: 'Destrancar e abrir', run: (resposta) => answerDoor(request.requestId, true, resposta), emLote: true },
        { label: 'Não', run: (resposta) => answerDoor(request.requestId, false, resposta) },
      ],
      onDismiss: () => answerDoor(request.requestId, false),
      grupo: 'Pedidos',
      // Sozinho já abre a caixa "Pedidos (1)": o mestre, noutra cena, lê que
      // alguém espera — o pedido de passagem sozinho segue o aviso de hoje.
      sempreEmCaixa: true,
      resposta: { rotulo: `Resposta só para ${request.playerName} (opcional)`, maxLength: TOKEN_ACTION_REPLY_MAX_LENGTH },
    })
    doorRequestToasts.set(request.requestId, toastId)
  }

  /**
   * Resposta ao pedido de esconder-se. "Deixar" liga "Oculto para jogadores"
   * na ficha (passo do Ctrl+Z do mestre) e manda o snapshot na hora: os
   * outros deixam de receber a ficha, e o dono a recebe marcada (a tela dele
   * esmaece). "Não" só avisa quem pediu.
   */
  const answerHide = (requestId: string, allow: boolean) => {
    const session = lerSessao()
    const toastId = hideToasts.get(requestId)
    hideToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!allow) {
      void dispatch(session.denyHide(requestId))
      return
    }
    const result = session.approveHide(requestId, world())
    if (result.applyHide !== undefined) deps.hideToken?.(result.applyHide.tokenId, result.applyHide.sceneId)
    void dispatch(result)
    if (result.applyHide !== undefined) broadcastNow()
  }

  /**
   * Pedido de esconder-se: uma linha no grupo "Pedidos", a mesma caixa da
   * porta e da passagem. Espera o mestre como eles (o × vale "Não"; o jogador
   * está vendo "Aguardando o mestre…").
   */
  const askHide = (request: HideRequest) => {
    const toastId = toastSink.push('instrucao', hideRequestLine(request), null, {
      actions: [
        { label: 'Deixar', run: () => answerHide(request.requestId, true), emLote: true },
        { label: 'Não', run: () => answerHide(request.requestId, false) },
      ],
      onDismiss: () => answerHide(request.requestId, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    hideToasts.set(request.requestId, toastId)
  }

  const answerBarDispute = (requestId: string, force: boolean) => {
    const session = lerSessao()
    const toastId = disputeToasts.get(requestId)
    disputeToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    const result = session.answerBarDispute(requestId, force, world())
    void dispatch(result)
    if (result.applyDoor !== undefined) applyDoorAndBroadcast(result.applyDoor)
  }

  /**
   * DISPUTA NA PORTA: alguém força, do outro lado, a porta que um jogador
   * trancou com o ferrolho. Espera o mestre na Caixa de Pedidos, como o pedido
   * de ação: "Arrombar" abre a porta (o ferrolho sai), "Aguenta" deixa como
   * está. O × vale "Aguenta": a porta nunca abre sem o mestre dizer.
   */
  const askBarDispute = (dispute: BarDispute) => {
    const where = dispute.sceneName === undefined ? '' : ` em ${dispute.sceneName}`
    // Pedido com o "o que você faz?" do jogador (caça J3): o texto vai junto, como no pedido da porta do mestre.
    const dito = dispute.texto === undefined ? '' : `: "${dispute.texto}"`
    const toastId = toastSink.push('instrucao', `${dispute.playerName} tenta abrir a porta que ${dispute.barrerName} trancou com o ferrolho${where}${dito}`, null, {
      actions: [
        { label: 'Arrombar', run: () => answerBarDispute(dispute.requestId, true) },
        { label: 'Aguenta', run: () => answerBarDispute(dispute.requestId, false) },
      ],
      onDismiss: () => answerBarDispute(dispute.requestId, false),
      grupo: 'Pedidos',
    })
    disputeToasts.set(dispute.requestId, toastId)
  }

  /**
   * DAR ITEM (decisão 8 do mestre): "Ana deu Faca a Bruno" ao mestre (só
   * informa, some sozinho) e o aviso a quem deu e a quem recebeu.
   */
  const announceDoacao = (doacao: Doacao) => {
    void dispatch({ outbound: doacao.avisos })
    toastSink.push('info', doacaoLine(doacao))
  }

  /** "Ana passou o ferrolho numa porta", "Ana barrou Fundo do poço em Cripta": só informa, some sozinho. */
  const announceTranca = (aviso: TrancaAviso) => {
    const where = aviso.sceneName === undefined ? '' : ` em ${aviso.sceneName}`
    const oQue =
      aviso.alvo === 'porta'
        ? aviso.acao === 'trancou'
          ? 'passou o ferrolho numa porta'
          : 'tirou o ferrolho de uma porta'
        : `${aviso.acao === 'trancou' ? 'barrou' : 'tirou a barra de'} ${aviso.rotulo ?? 'uma passagem'}`
    toastSink.push('info', `${aviso.playerName} ${oQue}${where}`)
  }

  /**
   * Porta que a sessão mandou abrir ou fechar: o mestre vê pela store, os jogadores pelo snapshot imediato. `eco` = a alavanca
   * que a moveu tem o eco ligado: quem percebe se decide entre gravar e difundir (`ecoNaPonte.ts`).
   */
  const applyDoorAndBroadcast = (door: AppliedDoor, eco: PedidoDeEco | null = null) => {
    // CHAVE ABRE PORTA: a chave da mochila tira o cadeado antes de abrir,
    // pelo mesmo caminho do "Destrancar e abrir" do mestre.
    if (door.unlock === true) deps.unlockAndOpenDoor?.(door.wallId, door.sceneId)
    else if (door.sceneId === undefined) deps.applyDoor(door.wallId, door.open)
    else deps.applyDoor(door.wallId, door.open, door.sceneId)
    const { soltar } = prepararEco(eco)
    broadcastNow()
    soltar()
  }

  /**
   * ALAVANCA LIGADA A UMA ÁGUA: o mestre vê pela store e os jogadores pelo
   * snapshot imediato, como a porta; o aviso diz quem puxou e o que a água fez.
   */
  const applyNivelDaAguaAndBroadcast = (agua: AppliedNivelDaAgua) => {
    if (agua.sceneId === undefined) deps.applyNivelDaAgua?.(agua.aguaId, agua.nivel)
    else deps.applyNivelDaAgua?.(agua.aguaId, agua.nivel, agua.sceneId)
    broadcastNow()
    const where = agua.sceneName === undefined ? '' : ` em ${agua.sceneName}`
    toastSink.push('info', `${agua.playerName} puxou a alavanca: a água ${agua.nivel === 'alta' ? 'subiu' : 'baixou'}${where}`)
  }

  return {
    applyDoorAndBroadcast,
    applyNivelDaAguaAndBroadcast,
    announceTranca,
    announceDoacao,
    askBarDispute,
    askDoor,
    askHide,
  }
}
