/**
 * O que o jogador pede direto ao mestre, fora das passagens: o chamado (a mão
 * levantada), a ação no ponto (e a pista entregue por ela), a ação sobre a
 * ficha e a carta que o mestre entrega ou intercepta. Cada um vira uma linha
 * na caixa com os botões, e a faxina tira a linha que já não espera ninguém.
 * Saiu do `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type {
  HostResult,
  HostSession,
  HostWorld,
  LetterRequest,
  MasterCall,
  PartesDoBroadcast,
  PointActionRequest,
  TokenActionRequest,
} from '../hostSession'
import { CALL_REASON_LABELS, NOTE_MAX_LENGTH } from '../protocol'
import { pointActionMasterText, type PointActionAnswer } from '../../lib/pointActions'
import { distanceLabel, TOKEN_ACTION_LABELS, TOKEN_ACTION_REPLY_MAX_LENGTH } from '../../lib/tokenActions'
import { letterViaPhrase } from '../../lib/correio'
import type { HostBridgeDeps } from './tiposDaPonte'

/** O que os chamados e as ações leem da ponte. A sessão (`let` do `createHostBridge`) entra como `lerSessao`. */
export interface ContextoDasChamadas {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  letterToasts: Map<string, string>
  actionToasts: Map<string, string>
  disputeToasts: Map<string, string>
  callToasts: Map<string, string>
  pointActionToasts: Map<string, string>
  world: () => HostWorld
  notifyPinAudiencesIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
}

export function criarChamadasEAcoesNaPonte(ctx: ContextoDasChamadas) {
  const {
    deps,
    toastSink,
    lerSessao,
    letterToasts,
    actionToasts,
    disputeToasts,
    callToasts,
    pointActionToasts,
    world,
    notifyPinAudiencesIfChanged,
    dispatch,
    broadcastNow,
  } = ctx

  /** Mesma faxina de `pruneTravelToasts`, para os chamados: baixou a mão, caiu, foi expulso, a sala fechou. */
  const pruneCallToasts = () => {
    const session = lerSessao()
    for (const [callId, toastId] of callToasts) {
      if (session !== null && session.isCallOpen(callId)) continue
      callToasts.delete(callId)
      toastSink.dismiss(toastId)
    }
  }

  /** Mesma faxina de `pruneTravelToasts`, para os pedidos de ação sobre ficha e as disputas na porta. */
  const pruneActionToasts = () => {
    const session = lerSessao()
    for (const [requestId, toastId] of actionToasts) {
      if (session !== null && session.isTokenActionPending(requestId)) continue
      actionToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    for (const [requestId, toastId] of disputeToasts) {
      if (session !== null && session.isBarDisputePending(requestId)) continue
      disputeToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
  }

  /** "Visto" ou "Responder": a linha sai e a resposta vai só a quem chamou. */
  const answerCall = (callId: string, answer: (s: HostSession) => HostResult) => {
    const session = lerSessao()
    const toastId = callToasts.get(callId)
    callToasts.delete(callId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session !== null) void dispatch(answer(session))
  }

  /**
   * Chamado novo: uma linha no grupo "Chamados", em ordem de chegada (o
   * Urgente sobe ao topo da caixa). Espera o mestre, como o pedido de
   * passagem: o × vale "Visto" — a mão do jogador não pode ficar acesa para
   * sempre por um aviso fechado sem resposta.
   */
  const announceCall = (call: MasterCall) => {
    const label = CALL_REASON_LABELS[call.reason]
    const text = call.text === undefined ? `${call.playerName}: ${label}` : `${call.playerName}: ${label} — ${call.text}`
    const goTo = deps.onGoToPoint
    const irLa =
      goTo === undefined
        ? []
        : [
            {
              label: 'Ir lá',
              mantem: true,
              run: () => {
                const target = lerSessao()?.callTarget(call.callId, world()) ?? null // null = sala fechada ou ficha fora de cena
                if (target !== null) goTo(target.sceneId, target.x, target.y)
              },
            },
          ]
    const see = () => answerCall(call.callId, (s) => s.seeCall(call.callId))
    const toastId = toastSink.push('instrucao', text, null, {
      actions: [...irLa, { label: 'Visto', run: see }],
      onDismiss: see,
      grupo: 'Chamados',
      urgente: call.reason === 'urgente',
      resposta: {
        rotulo: 'Responder',
        maxLength: NOTE_MAX_LENGTH,
        enviar: (texto) => answerCall(call.callId, (s) => s.replyCall(call.callId, texto)),
      },
    })
    callToasts.set(call.callId, toastId)
    deps.onCall?.(call)
  }

  /** "Nada aqui" ou "Visto": a linha sai e a resposta vai só a quem chamou. */
  const answerPointAction = (requestId: string, answer: PointActionAnswer) => {
    const session = lerSessao()
    const toastId = pointActionToasts.get(requestId)
    pointActionToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    void dispatch(session.answerPointAction(requestId, answer))
  }

  /**
   * "ENTREGAR PISTA…" do chamado no ponto: o cartão do pino oculto abre só em
   * quem chamou (o mesmo `showPin` do "Mostrar agora a…"), e o pedido dele
   * fica respondido ("Visto"). O mestre lê no aviso se saiu — ou por que não: a
   * linha pode ter esperado enquanto o jogador saía da cena ou caía.
   */
  const deliverClue = (request: PointActionRequest, pinId: string) => {
    const session = lerSessao()
    if (session === null) return
    const shown = session.showPin(request.playerId, pinId, world())
    answerPointAction(request.requestId, 'seen')
    if (shown.outbound.length === 0) {
      toastSink.push('error', `Não deu para entregar a pista a ${request.playerName}: saiu desta cena ou perdeu a conexão.`)
      return
    }
    broadcastNow()
    void dispatch(shown)
    notifyPinAudiencesIfChanged()
    toastSink.push('info', `Cartão aberto na tela de ${request.playerName}.`)
  }

  /**
   * CHAMAR O MESTRE AQUI: "Fabi chama o mestre aqui — Ferreiro" na Caixa,
   * junto dos outros chamados (grupo "Chamados"), esperando o mestre. "Ir
   * lá" centra o editor no ponto e deixa a linha; "Nada aqui" e "Visto"
   * respondem só a quem chamou. O × vale "Visto": o chamado nunca some sem
   * resposta. Sem `emLote`: o "Deixar todos" é dos pedidos de passagem.
   */
  const askPointAction = (request: PointActionRequest) => {
    const goTo = deps.onPointActionGo
    const irLa = goTo === undefined ? [] : [{ label: 'Ir lá', mantem: true, run: () => goTo(request) }]
    // Um "Entregar: Carta" por pista oculta da sala do ponto (`hiddenCluesAt`).
    const entregar = (request.pistas ?? []).map((pista) => ({
      label: `Entregar: ${pista.label}`,
      run: () => deliverClue(request, pista.pinId),
    }))
    const toastId = toastSink.push('instrucao', pointActionMasterText(request), null, {
      actions: [
        ...irLa,
        ...entregar,
        { label: 'Nada aqui', run: () => answerPointAction(request.requestId, 'nothing') },
        { label: 'Visto', run: () => answerPointAction(request.requestId, 'seen') },
      ],
      onDismiss: () => answerPointAction(request.requestId, 'seen'),
      grupo: 'Chamados',
    })
    pointActionToasts.set(request.requestId, toastId)
  }

  const answerAction = (requestId: string, accepted: boolean, reply = '') => {
    const session = lerSessao()
    const toastId = actionToasts.get(requestId)
    actionToasts.delete(requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    void dispatch(session.answerTokenAction(requestId, accepted, reply))
  }

  /**
   * AGIR SOBRE UMA FICHA: o pedido entra na Caixa de Pedidos ("Pedidos"), e
   * espera o mestre como o pedido de passagem — o jogador olha "Aguardando…".
   * "Deixar" e "Não", como os outros pedidos; o × vale "Não". Sem "emLote": o
   * "Deixar todos" da caixa é da passagem, e deixar de uma vez um beijo e uma
   * briga não é uma decisão só. O campo "Resposta só para Ana" leva junto o
   * que o NPC responde: o texto vai só a quem pediu, e não à cena (o recado de
   * cena chega a todos). No "Deixar", o dono da ficha-alvo (se for jogador)
   * recebe o aviso do que o colega fez — a sessão decide quem é.
   */
  const askAction = (request: TokenActionRequest) => {
    const where = request.sceneName === undefined ? '' : ` em ${request.sceneName}`
    const text = `${request.playerName} → ${request.targetName}${where}: ${TOKEN_ACTION_LABELS[request.action]} (${distanceLabel(request.distanceCells)}) — "${request.text}"`
    const toastId = toastSink.push('instrucao', text, null, {
      actions: [
        { label: 'Deixar', run: (resposta) => answerAction(request.requestId, true, resposta) },
        { label: 'Não', run: (resposta) => answerAction(request.requestId, false, resposta) },
      ],
      onDismiss: () => answerAction(request.requestId, false),
      grupo: 'Pedidos',
      // No Falar, o que o mestre escreve é a fala do NPC (caça J14): o campo diz isso. O texto continua indo só a quem pediu.
      resposta: {
        rotulo: request.action === 'falar' ? `O que ${request.targetName} responde (opcional)` : `Resposta só para ${request.playerName} (opcional)`,
        maxLength: TOKEN_ACTION_REPLY_MAX_LENGTH,
      },
    })
    actionToasts.set(request.requestId, toastId)
  }

  /** CORREIO: "Entregar" leva o bilhete a quem ia receber; "Interceptar" (e o ×) some com ele. */
  const answerLetter = (letterId: string, deliver: boolean) => {
    const session = lerSessao()
    const toastId = letterToasts.get(letterId)
    letterToasts.delete(letterId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    void dispatch(deliver ? session.deliverLetter(letterId) : session.interceptLetter(letterId))
  }

  /**
   * CORREIO: o bilhete vira um aviso que ESPERA o mestre, com o texto inteiro
   * (ler é só olhar). Atrasar é não responder ainda: o aviso fica. O × vale
   * "Interceptar", como o "Não" do pedido de passagem: o aviso nunca some
   * deixando o bilhete preso no correio. Grupo próprio, fora de "Pedidos": o
   * "Deixar todos" de lá não pode entregar bilhete. O da caixa "Bilhetes (N)"
   * entrega todos: "Entregar" é a resposta em lote (sem ela o botão não fazia nada).
   */
  const askLetter = (letter: LetterRequest) => {
    const text = `${letter.fromName} → ${letter.toName}, ${letterViaPhrase(letter.via)}: "${letter.text}"`
    const toastId = toastSink.push('instrucao', text, null, {
      actions: [
        { label: 'Entregar', run: () => answerLetter(letter.letterId, true), emLote: true },
        { label: 'Interceptar', run: () => answerLetter(letter.letterId, false) },
      ],
      onDismiss: () => answerLetter(letter.letterId, false),
      grupo: 'Bilhetes',
    })
    letterToasts.set(letter.letterId, toastId)
  }

  return { pruneCallToasts, pruneActionToasts, announceCall, askPointAction, askAction, askLetter }
}
