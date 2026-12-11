/**
 * A volta do jogador e os avisos curtos do mapa do mestre: a pergunta "é
 * ela?" de quem voltou (e as fichas guardadas devolvidas), a aba velha
 * derrubada, a espiada pela porta, a passagem que o jogador desistiu, a
 * tentativa na fechadura, a marca no lugar e a chamada da cabine. Saiu do
 * `createHostBridge` (Fase 3).
 */
import type { ToastSink } from '../avisosDaPonte'
import type {
  AppliedMark,
  ChamadaParaMestre,
  HostPeek,
  HostResult,
  HostSession,
  HostWorld,
  LockAttempt,
  PartesDoBroadcast,
  ReturnCandidate,
  TravelCancelled,
} from '../hostSession'
import { PEEK_DURATION_MS, peekNoticeText } from '../hostSession'
import type { StoredToken } from '../../lib/storedTokens'
import type { HostBridgeDeps } from './tiposDaPonte'
import { MARK_NOTICE_MS, PEEK_CLOSE_SLACK_MS, PLAYER_JOINED_TOAST_MS } from './limitesDaPonte'

/** O que as voltas e os avisos leem da ponte. A sessão (`let` do `createHostBridge`) entra como `lerSessao`. */
export interface ContextoDasVoltas {
  deps: HostBridgeDeps
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  travelToasts: Map<string, string>
  peekTimers: Set<ReturnType<typeof setTimeout>>
  lastHeard: Map<string, number>
  awayClients: Set<string>
  gzipClients: Set<string>
  returnToasts: Map<string, string>
  storedTokens: Map<string, StoredToken[]>
  world: () => HostWorld
  notifyPlayersIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  esquecerConexaoDosSons: (clientId: string) => void
  tirarDasLargadas: (clientId: string) => void
  broadcastNow: (partes?: PartesDoBroadcast) => void
  scheduleBroadcast: () => void
  announceReturn: (playerId: string, name: string) => void
  pruneTravelToasts: () => void
  pruneCallToasts: () => void
}

export function criarVoltasEAvisosNaPonte(ctx: ContextoDasVoltas) {
  const {
    deps,
    toastSink,
    lerSessao,
    travelToasts,
    peekTimers,
    lastHeard,
    awayClients,
    gzipClients,
    returnToasts,
    storedTokens,
    world,
    notifyPlayersIfChanged,
    dispatch,
    esquecerConexaoDosSons,
    tirarDasLargadas,
    broadcastNow,
    scheduleBroadcast,
    announceReturn,
    pruneTravelToasts,
    pruneCallToasts,
  } = ctx

  /** A pergunta "voltou?" que já não espera o mestre (a Ana voltou pelo resume, quem entrou caiu, a sala fechou) sai da Caixa. */
  const pruneReturnToasts = () => {
    const session = lerSessao()
    for (const [playerId, toastId] of returnToasts) {
      if (session !== null && session.isReturnPending(playerId)) continue
      returnToasts.delete(playerId)
      toastSink.dismiss(toastId)
    }
  }

  /**
   * Devolve ao mapa as fichas que o mestre guardou de `playerId`, cada uma na
   * cena de onde saiu (sumida a cena, na aberta). `newOwner`: de quem ficam —
   * dele de novo (ele voltou) ou de quem recebeu as fichas dele ("Passar
   * fichas e mapa a…"); `null`, sem dono (Dispensar, sala fechando). Devolve
   * os nomes, para o aviso.
   */
  const restoreStoredOf = (playerId: string, newOwner: string | null): string[] => {
    const session = lerSessao()
    const stored = storedTokens.get(playerId)
    if (stored === undefined) return []
    storedTokens.delete(playerId)
    const current = world()
    const backgroundIds = new Set(current.background.map((scene) => scene.sceneId))
    for (const { token, sceneId } of stored) {
      // Ausente = a cena aberta: a de onde saiu, se é ela agora, ou a cena que sumiu.
      const where = sceneId !== null && sceneId !== current.open.sceneId && backgroundIds.has(sceneId) ? sceneId : undefined
      deps.restoreToken?.(token, where)
      if (newOwner !== null && session !== null) void dispatch(session.assignToken(newOwner, token.id))
    }
    return stored.map(({ token }) => token.name)
  }

  /** "É ela" ou "Outra pessoa". Só o "É ela" muda algo: a conexão nova vira a Ana, e a ficha guardada dela volta. */
  const answerReturn = (candidate: ReturnCandidate, same: boolean) => {
    const session = lerSessao()
    const toastId = returnToasts.get(candidate.playerId)
    returnToasts.delete(candidate.playerId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    if (session === null) return
    if (!same) {
      session.denyReturn(candidate.playerId)
      return
    }
    const result = session.confirmReturn(candidate.playerId, candidate.previousId, world())
    if (result.outbound.length === 0) {
      // A pergunta já não valia: nada mudou.
      notifyPlayersIfChanged()
      return
    }
    void dispatch(result)
    restoreStoredOf(candidate.previousId, candidate.previousId)
    // Voltou: o "Ana caiu" dela sai da tela, como na volta pelo resume.
    announceReturn(candidate.previousId, candidate.name)
    // Uma segunda "ana" que esperava a mesma pergunta: a Ana já voltou, e a pergunta dela sai.
    pruneReturnToasts()
    // A "Ana (2)" deixou de existir, e a sessão esqueceu os pedidos dela (pino,
    // porta, ação no ponto, mão): o "Deixar ir" ou o "Visto" que sobrasse na
    // Caixa não chegaria a ninguém.
    pruneTravelToasts()
    pruneCallToasts()
    broadcastNow()
    notifyPlayersIfChanged()
  }

  /**
   * Alguém entrou com o nome de quem está fora: "Ana voltou?" na Caixa. O ×
   * vale "Outra pessoa" — juntar duas pessoas é o que não pode acontecer sem
   * o mestre dizer. Fica até a resposta: quem entrou está esperando personagem.
   */
  const askReturn = (candidate: ReturnCandidate) => {
    const toastId = toastSink.push('instrucao', `${candidate.name} voltou?`, null, {
      actions: [
        { label: 'É ela', run: () => answerReturn(candidate, true) },
        { label: 'Outra pessoa', run: () => answerReturn(candidate, false) },
      ],
      onDismiss: () => answerReturn(candidate, false),
      grupo: 'Pedidos',
      sempreEmCaixa: true,
    })
    returnToasts.set(candidate.playerId, toastId)
  }

  /** A aba velha de quem voltou por outra aba já leu `session.replaced`: derruba a conexão dela. */
  const dropReplaced = (clientId: string) => {
    lastHeard.delete(clientId)
    awayClients.delete(clientId)
    gzipClients.delete(clientId)
    // O `close` do Rust também passa por `dropClient`, mas só depois do kick: o liberado dela sai já.
    esquecerConexaoDosSons(clientId)
    tirarDasLargadas(clientId)
    deps.invoke('net_kick', { clientId }).catch(() => {
      // Já fechada no Rust (a aba foi fechada antes): era o que se queria.
    })
  }

  /**
   * "Espiar" aceito: o mestre lê quem espiou, quem espiou recebe o cone agora,
   * e no fim do prazo sai o snapshot que o fecha — a sessão já não conta a
   * porta espiada depois de `PEEK_DURATION_MS` (a folga cobre o relógio do timer).
   */
  const announcePeek = (peek: HostPeek) => {
    toastSink.push('info', peekNoticeText(peek), PLAYER_JOINED_TOAST_MS)
    broadcastNow()
    const timer = setTimeout(() => {
      peekTimers.delete(timer)
      broadcastNow()
    }, PEEK_DURATION_MS + PEEK_CLOSE_SLACK_MS)
    peekTimers.add(timer)
  }

  /**
   * DESISTIR DO PEDIDO: o pedido saiu da espera sem o mestre responder. A
   * linha dele some da Caixa de Pedidos (um "Deixar ir" ali não levaria
   * ninguém), e no lugar fica um aviso curto que some sozinho — não pede
   * resposta, só explica por que a linha sumiu.
   */
  const dropTravelToast = (cancelled: TravelCancelled) => {
    const toastId = travelToasts.get(cancelled.requestId)
    travelToasts.delete(cancelled.requestId)
    if (toastId !== undefined) toastSink.dismiss(toastId)
    const text = cancelled.reason === 'far' ? `${cancelled.playerName} se afastou da passagem` : `${cancelled.playerName} desistiu de passar`
    toastSink.push('info', text)
  }

  /**
   * FECHADURA COM SEGREDO: o mestre lê cada tentativa conferida (quem, onde, o
   * que tentou), sem que ela vire pedido — a combinação já respondeu sozinha.
   */
  const tellLockAttempt = (attempt: LockAttempt) => {
    const text = attempt.ok
      ? `${attempt.playerName} abriu a fechadura de ${attempt.pinLabel} com “${attempt.tentativa}”`
      : `${attempt.playerName} tentou “${attempt.tentativa}” em ${attempt.pinLabel}: não abriu`
    toastSink.push('info', text)
  }

  /**
   * BILHETE NO LUGAR: o mestre lê na hora quem deixou o quê e em que cena, com
   * "Apagar" (o bilhete que não cabe na mesa). O aviso fica mais que um "info"
   * comum — é uma oferta de ação —, mas some sozinho: marca não é pedido, e
   * ninguém fica esperando resposta do outro lado.
   */
  const tellMarkPlaced = (mark: AppliedMark) => {
    const { marca, playerName, sceneName } = mark
    const text =
      marca.tipo === 'bilhete'
        ? `${playerName} deixou um bilhete em ${sceneName}: “${marca.texto ?? ''}”`
        : `${playerName} riscou uma seta de giz em ${sceneName}`
    const removeMark = deps.removeMark
    const actions =
      removeMark === undefined
        ? []
        : [
            {
              label: 'Apagar',
              // A cena é a que tem a marca no clique, não a de quando ela chegou.
              run: () => {
                if (removeMark(marca.id)) broadcastNow()
                else toastSink.push('info', marca.tipo === 'bilhete' ? 'Esse bilhete já não está no mapa' : 'Essa seta de giz já não está no mapa')
              },
            },
          ]
    toastSink.push('info', text, MARK_NOTICE_MS, { actions })
  }

  /**
   * CABINE DE TRANSPORTE: "Chamar a cabine" que valeu. A chamada entra na fila
   * pelo integrador; só se entrou, o mestre lê o aviso, que fica até ele
   * dispensar (alguém está parado esperando), com "Mandar a cabine", que a
   * leva até a parada — o mesmo caminho do "Trazer a cabine para cá" do
   * painel, que atende a chamada. O recorte do "aqui" depois de mandar sai
   * pela aventura que mudou (`notifyMapChanged` do App).
   */
  const announceCabineCall = (chamada: ChamadaParaMestre) => {
    const { cabineId, chamada: pedido } = chamada
    if (deps.applyChamadaDeCabine === undefined || !deps.applyChamadaDeCabine({ cabineId, chamada: pedido })) return
    // Quem chamou lê "chamada" logo, mesmo com um integrador que não avisa a mudança.
    scheduleBroadcast()
    const mandar = deps.applyCabine
    toastSink.push(
      'instrucao',
      `${chamada.jogador} chamou a cabine ${chamada.cabine} em ${chamada.cena}`,
      null,
      mandar === undefined ? {} : { actions: [{ label: 'Mandar a cabine', run: () => mandar({ cabineId, parada: pedido.parada }) }] },
    )
  }

  return {
    dropReplaced,
    askReturn,
    restoreStoredOf,
    pruneReturnToasts,
    announcePeek,
    dropTravelToast,
    announceCabineCall,
    tellLockAttempt,
    tellMarkPlaced,
  }
}
