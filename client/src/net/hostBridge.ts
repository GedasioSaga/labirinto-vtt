import { isTauri } from '@tauri-apps/api/core'
import { gravarJogadoresVistos, lerJogadoresVistos, registrarVistos, type JogadorVisto } from '../lib/livros/jogadoresVistos'
import { findTokenSpawn, tokenRadiusFor } from '../lib/tokenPlacement'
import { tamanhoPadraoDaCena } from '../lib/tamanhoAoEntrar'
import type { UnlistenFn } from '@tauri-apps/api/event'
import { PILHA_DO_EDITOR, type ToastSink } from './avisosDaPonte'
import type { RegionPoint, Token } from '../types/map'
import { LASER_MAX_POINTS_PER_MESSAGE, LASER_SEND_INTERVAL_MS } from '../lib/laser'
import type { StoredToken } from '../lib/storedTokens'
import { addTravel, travelLogEntry, withoutTravel, type TravelLogEntry } from '../lib/travelLog'
import { CHEGADA_TOAST_MS, createArrivalAnnouncer } from './avisoDeChegada'
import {
  preferredRoomCode,
  reclaimText,
  roomCodeChangedText,
} from '../lib/savedTable'
import type { ChatHistory } from '../lib/chatStore'
import {
  createHostSession,
  singleSceneWorld,
  tableSceneKey,
  type AppliedMove,
  type AppliedTransfer,
  type CaravanStop,
  type HazardEntryNotice,
  type HeldTokens,
  type AreaTriggerEntryNotice,
  type HostResult,
  type HostSession,
  type HostWorld,
  type MapChangeCause,
  type PlayerInfo,
  type ReclaimedSeat,
  type ContaEntrou,
  type FichasPeloNome,
  type PersonagemSemToken,
  type PartesDoBroadcast,
} from './hostSession'
import {
  lerBatalhaIniciada,
  lerCutsceneAquecer,
  type CutsceneTocarMessage,
  type LaserMessage,
} from './protocol'
import { BATIDA_DE_CARREGANDO_MS, combinarLargada, type Combinado } from '../transicoes/largada'
import { registrarRedeDaCutscene, type LugarDaCutscene } from './redeDaCutscene'
import { aberturaPretendida, assinarAberturaPretendida } from '../transicoes/intencao'
import { destinatarios, type TelasDaMesa } from './audienciaDosSons'
import { createPlayerScreens } from './playerScreens'
import { criarSaidaEmOrdem } from './pacoteComprimido'
import { midiasDaMensagem } from './liberacaoDosSons'
import { guardSightingNotices } from './guardNotices'
import { hazardEntryLine } from '../lib/hazards'
import { areaTriggerEntryLine } from '../lib/areaTriggers'
import { useDocumentosStore } from '../stores/documentosStore'
import { useMiraNoMapa } from '../stores/batalha/miraNoMapa'
import { ligarMirasDoMestreAoChao, miraDaTelaNoFio, useMiraNaMesa } from '../stores/batalha/miraNaMesa'
import { muralhasDasZonas } from '../lib/batalha/zona'
import { itemParaDar } from '../lib/acervoDeItens'
import { precosDoAcervoMudaram } from '../lib/loja'
import { useAcervoDeItensStore } from '../stores/acervoDeItensStore'
import { acervoDaMochila } from '../lib/mochila/acervoDaMochila'
import type { PecaDoAcervo } from '../puzzles/tipos'
import { isRecord } from '../lib/fio/validar'

/** PUZZLES: o item do acervo do app, como vai para a mochila (a peça guardada da Troca de peso). `null` = não está lá. */
function pecaDoAcervoDoApp(itemId: string): PecaDoAcervo | null {
  const { itens } = useAcervoDeItensStore.getState()
  const item = itens.find((candidato) => candidato.id === itemId)
  return item === undefined ? null : itemParaDar(item, itens)
}
import { FOGO_REPASSE_MS } from './protocoloDoFogo'
import type { HostBridge, HostBridgeDeps, RoomInfo, StartOptions, TunnelState } from './ponte/tiposDaPonte'
import {
  accountJoinText,
  CHAT_LOAD_FAILED_TEXT,
  CHAT_SAVE_FAILED_TEXT,
  dropText,
  errorText,
  frozenTravelLine,
  namedJoinText,
  namedTakenText,
  noTokenText,
} from './ponte/textosDaPonte'
import {
  BROADCAST_THROTTLE_MS,
  DEFAULT_VISION_RADIUS,
  DROP_ANNOUNCE_DELAY_MS,
  GUARD_SIGHTING_TOAST_MS,
  HOST_AWAY_STALE_AFTER_MS,
  HOST_STALE_AFTER_MS,
  HOST_STALL_MS,
  LIVENESS_SWEEP_MS,
  PLAYER_JOINED_TOAST_MS,
  TRAVEL_DENY_RECENTS_MAX,
  VISTOS_DEBOUNCE_MS,
} from './ponte/limitesDaPonte'
import {
  entrouNaSala,
  parseClientId,
  parseRoomInfo,
  parseTunnelEvent,
  parseTunnelLink,
} from './ponte/leitoresDaPonte'
import { criarMinijogosNaPonte } from './ponte/minijogosNaPonte'
import { criarDesafiosNaPonte } from './ponte/desafiosNaPonte'
import { criarSonsAoVivoNaPonte } from './ponte/sonsAoVivoNaPonte'
import { criarCutsceneEmVideoNaPonte } from './ponte/cutsceneEmVideoNaPonte'
import { criarGravacoesNaPonte } from './ponte/gravacoesNaPonte'
import { criarItensETrocasNaPonte } from './ponte/itensETrocasNaPonte'
import { criarPortasEEsconderijosNaPonte } from './ponte/portasEEsconderijosNaPonte'
import { criarChamadasEAcoesNaPonte } from './ponte/chamadasEAcoesNaPonte'
import { criarPassagensNaPonte } from './ponte/passagensNaPonte'
import { criarVoltasEAvisosNaPonte } from './ponte/voltasEAvisosNaPonte'
import { criarMensagensNaPonte } from './ponte/mensagensNaPonte'
import { criarMetodosDasRevelacoesNaPonte } from './ponte/metodosDasRevelacoesNaPonte'
import { criarMetodosDasPassagensEAvisosNaPonte } from './ponte/metodosDasPassagensEAvisosNaPonte'
import { criarMetodosDaMesaNaPonte } from './ponte/metodosDaMesaNaPonte'
import { criarMetodosDosMinijogosNaPonte } from './ponte/metodosDosMinijogosNaPonte'
import { criarMetodosDasFichasNaPonte } from './ponte/metodosDasFichasNaPonte'

export type { HostBridge, HostBridgeDeps, InvokeFn, ListenFn, RoomInfo, StartOptions, TunnelState } from './ponte/tiposDaPonte'
export { accountDeviceFailedText, accountJoinText, CHAT_LOAD_FAILED_TEXT, CHAT_SAVE_FAILED_TEXT, doacaoLine, doorKeyLine, doorRequestLine, frozenTravelLine, hideRequestLine, itemRequestLine, linhaDoPedidoAoNpc, linhasDoDesfechoDaDanca, namedJoinText, namedTakenText, noTokenText, pinKeyLine, purchaseRequestLine, secretCheckAnswerText, tradeOfferLine, tradeUpdateLine } from './ponte/textosDaPonte'
export { BROADCAST_THROTTLE_MS, DROP_ANNOUNCE_DELAY_MS, EXPLORATION_SAVE_DELAY_MS, GUARD_SIGHTING_TOAST_MS, HOST_AWAY_STALE_AFTER_MS, HOST_STALE_AFTER_MS, HOST_STALL_MS, LIVENESS_SWEEP_MS, MARK_NOTICE_MS, PLAYER_JOINED_TOAST_MS, TRAVEL_DENY_RECENTS_MAX, VISTOS_DEBOUNCE_MS } from './ponte/limitesDaPonte'

/**
 * Costura entre a sessão pura (`hostSession`) e o transporte Rust (comandos
 * `net_*` e eventos `net:*`). `invoke`/`listen` entram por injeção para os
 * testes rodarem sem Tauri.
 *
 * Contrato com o Rust: `clientId` é string em `net:message` {clientId, msg},
 * `net:peer` {clientId, event, name?}, `net_send({clientId, msg})` e
 * `net_kick({clientId})`.
 */

const TUNNEL_IDLE: TunnelState = { kind: 'idle' }

export function createHostBridge(deps: HostBridgeDeps): HostBridge {
  const now = deps.now ?? Date.now
  /** Todo aviso desta ponte sai por aqui: a pilha do editor ou a da Visão de jogador. */
  const toastSink: ToastSink = deps.toasts ?? PILHA_DO_EDITOR
  /**
   * LC-3c (fila nº 7c (d)): os avisos de quem entra, volta ou cai ("Ana entrou e está sem personagem. Abra o Grupo…")
   * duram `PLAYER_JOINED_TOAST_MS`; fechar a sala os dispensa (`stop`), senão o mestre lia "Abra o Grupo" sem mesa.
   */
  const joinToastIds = new Set<string>()
  const pushJoinToast = (text: string, extras?: Parameters<ToastSink['push']>[3]): string => {
    const id = toastSink.push('info', text, PLAYER_JOINED_TOAST_MS, extras)
    joinToastIds.add(id)
    return id
  }
  /**
   * L7g (fila nº 14d (a)): o "entrou e está sem personagem" de cada jogador (playerId → aviso). Ele pede "Abra o Grupo…
   * para atribuir um": quem já tem ficha (o mestre deu, ou ele pegou uma livre) não está mais sem, e o aviso sai.
   */
  const waitingJoinToasts = new Map<string, string>()
  const pruneWaitingJoinToasts = (players: readonly PlayerInfo[]) => {
    for (const [playerId, toastId] of waitingJoinToasts) {
      if (players.some((player) => player.playerId === playerId && player.status === 'waiting')) continue
      waitingJoinToasts.delete(playerId)
      toastSink.dismiss(toastId)
    }
  }
  const reportError = (context: string, error: unknown): void => {
    toastSink.push('error', `${context}: ${errorText(error)}`)
  }
  let session: HostSession | null = null
  let currentRoom: RoomInfo | null = null
  let unlisteners: UnlistenFn[] = []
  let pendingBroadcast: ReturnType<typeof setTimeout> | null = null
  // BROADCAST EM PARTES (caça 12/11, O1): conexões cuja tela o passo de um colega adiou, e a tarefa que manda a próxima.
  const telasAdiadas = new Set<string>()
  let proximaTelaAdiada: ReturnType<typeof setTimeout> | null = null
  /** Despertador do prazo do ajudante contratado mais próximo (`armLoanTimer`). */
  let loanTimer: ReturnType<typeof setTimeout> | null = null
  let pendingStart: Promise<RoomInfo> | null = null
  let lastPlayersKey = '[]'
  let lastPinAudiencesKey = '{}'
  let lastTableScreens = 0
  let lastPinCluesKey = '{}'
  let lastSecretRevealsKey = '{}'
  let lastSecretChecksKey = '[]'
  /** FOGO: o repasse das entradas a cada `FOGO_REPASSE_MS`, com a sala aberta. */
  let repasseDoFogo: ReturnType<typeof setInterval> | null = null
  let tunnelState: TunnelState = TUNNEL_IDLE
  let lastTunnelKey = JSON.stringify(TUNNEL_IDLE)
  let pendingTunnel: Promise<void> | null = null
  let tunnelAttemptSeq = 0
  /** Tentativa de `startTunnel` em curso; `null` depois de encerrar, fechar a sala ou terminar. */
  let activeTunnelAttempt: number | null = null
  /** Pontos do laser à espera da janela de envio. */
  let laserBuffer: RegionPoint[] = []
  let laserTimer: ReturnType<typeof setTimeout> | null = null
  /** Houve envio desde o último `off`: sem isso cada tecla solta viraria um `off` à toa. */
  let laserSent = false
  /** Aviso do mestre de cada pedido de passagem ainda na tela: `requestId` -> id do toast. */
  const travelToasts = new Map<string, string>()
  /**
   * Os últimos motivos do "Não, porque…", o mais novo primeiro, sem repetir.
   * Vivem só na ponte (fechar o app esquece): é atalho de digitação do mestre.
   */
  let travelDenyRecents: string[] = []
  /** Linha de cada pedido de porta trancada ainda na tela: `requestId` -> id do toast. */
  const doorRequestToasts = new Map<string, string>()
  /** Linha de cada pedido de esconder-se ainda na tela: `requestId` -> id do toast. */
  const hideToasts = new Map<string, string>()
  /** Linha de cada pedido de item ainda na tela: `requestId` -> id do toast. */
  const itemToasts = new Map<string, string>()
  // N1 da troca com NPC: requestId do pedido ao NPC → id do aviso na caixa "Pedidos".
  const pedidoAoNpcToasts = new Map<string, string>()
  /** LOJA: linha de cada "Quero" ainda na tela: `requestId` -> id do toast. */
  const purchaseToasts = new Map<string, string>()
  /** MOEDAS E TROCA: a linha de cada oferta aberta (esperando o jogador ou a contraproposta): `offerId` -> id do toast. */
  const tradeToasts = new Map<string, string>()
  /** CORREIO: aviso do mestre de cada bilhete que ainda espera: `letterId` -> id do toast. */
  const letterToasts = new Map<string, string>()
  /**
   * CABINE DE TRANSPORTE: pedidos de quem embarcou numa cabine. Quando o
   * pedido morre (Não, revalidação recusada, jogador saiu), a parada deixa de
   * estar "ocupada": quem está nela precisa de um recorte novo.
   */
  const travelsComCabine = new Set<string>()
  /** Libera a cabine do pedido `requestId`, se era de embarque: novo recorte para quem está na parada. */
  const releaseCabine = (requestId: string) => {
    if (travelsComCabine.delete(requestId)) scheduleBroadcast()
  }
  /** "Fulano entrou em X": um cartão por cena de destino (`net/avisoDeChegada.ts`). */
  const announceArrival = createArrivalAnnouncer(deps.onGoToScene, CHEGADA_TOAST_MS, toastSink)
  /** Prazo de cada "Espiar" aceito: no fim, o snapshot que fecha o cone. Fechar a sala cancela. */
  const peekTimers = new Set<ReturnType<typeof setTimeout>>()
  /** Aviso de cada pedido de ação sobre ficha ainda na Caixa: `requestId` -> id do toast. */
  const actionToasts = new Map<string, string>()
  /**
   * VOLTO JÁ: aviso "o Deixar ir espera a volta" de cada pedido segurado,
   * `requestId` -> id do toast. Sai quando a pergunta volta ou o pedido morre.
   */
  const heldToasts = new Map<string, string>()
  /** Aviso de cada disputa na porta (ferrolho) ainda na Caixa: `requestId` -> id do toast. */
  const disputeToasts = new Map<string, string>()
  /** O que cada conexão está vendo, anotado do que sai em `dispatch` (é daqui que o "Visto por" lê). */
  const screens = createPlayerScreens()
  const screenWatchers = new Set<() => void>()
  const notifyScreens = () => {
    for (const watcher of screenWatchers) watcher()
  }
  /** CARAVANA: oferta "Desembarcar" na tela, por cena de mapa-mundi: o pino onde ela parou e o id do toast. */
  const caravanToasts = new Map<string, { pinId: string; toastId: string }>()
  /** OLHOS DO GUARDA: pares (cena, guarda, ficha) no olhar no último snapshot — aviso só na entrada. */
  let guardSeen: ReadonlySet<string> = new Set()
  /** Linha de cada chamado aberto na caixa "Chamados": `callId` -> id do toast. */
  const callToasts = new Map<string, string>()
  /** Linha da Caixa de cada ação no ponto ainda sem resposta: `requestId` -> id do toast. */
  const pointActionToasts = new Map<string, string>()
  /** Linha da Caixa de cada pedido de ficha de quem chegou: `requestId` -> id do toast. */
  const seatClaimToasts = new Map<string, string>()
  /** Diário de viagens desta sala, a mais nova em cima. Nunca sai pelo `net_send`. */
  let travelLog: TravelLogEntry[] = []
  let travelSeq = 0
  /** Quedas ainda não avisadas, na ordem em que aconteceram: `playerId` -> nome. */
  const pendingDrops = new Map<string, string>()
  let dropTimer: ReturnType<typeof setTimeout> | null = null
  /** Aviso "caiu" na tela de cada jogador já avisado: `playerId` -> id do toast. */
  const dropToasts = new Map<string, string>()
  /** Hora (relógio do mestre) da última mensagem de cada conexão: `clientId` -> ms. Nunca sai pela rede. */
  const lastHeard = new Map<string, number>()
  /** Conexões cuja aba está em segundo plano (último ping com `away: true`). Nunca sai pela rede. */
  const awayClients = new Set<string>()
  /** PACOTE COMPRIMIDO: conexões que declararam `accept: ['gzip']` no `join`. Nunca sai pela rede. */
  const gzipClients = new Set<string>()
  /** LARGADA COMBINADA: as aberturas de batalha esperando as telas ficarem prontas, por número do preparo. */
  const largadasEmCurso = new Map<number, Combinado>()
  let proximoPreparo = 1
  let tirarRegistroDaCutscene: (() => void) | null = null
  /** MODO TREINO: a ponte da Visão de jogador escreve a exibição à parte e não marca a cutscene como exibida. */
  const lugarDaCutscene: LugarDaCutscene = deps.lugarDaCutscene ?? 'sala'
  /**
   * AQUECER PELA INTENÇÃO: a abertura que esta sala tocou por último (quem chega depois a aquece
   * para a próxima batalha), a que já foi avisada e a quem. Trocou a abertura, todos são avisados de novo.
   */
  let ultimaAberturaAnunciada: string | null = null
  let aberturaAvisada: string | null = null
  const avisadosDaAbertura = new Set<string>()
  /** CONTAS: conexões com a entrada com conta sendo conferida — uma por conexão. Sai ao cair. */
  const accountJoinsInFlight = new Set<string>()
  let livenessTimer: ReturnType<typeof setInterval> | null = null
  /** Hora da última `sweepSilent`; `null` = a varredura ainda não rodou desde que ligou (EU É QUE TRAVEI). */
  let lastSweepAt: number | null = null
  /** Pergunta "Ana voltou?" de quem entrou agora: `playerId` dele -> id do toast. */
  const returnToasts = new Map<string, string>()
  /**
   * Fichas guardadas ("Guardar ficha") de quem foi embora, cópia inteira e a
   * cena de onde saíram (`null` = mapa solto): `playerId` -> fichas. Só do
   * mestre; nunca sai pelo `net_send`.
   */
  const storedTokens = new Map<string, StoredToken[]>()

  /** Os ids das fichas guardadas, por dono: na mesa gravada continuam dele. */
  const heldTokenIds = (): HeldTokens => new Map([...storedTokens].map(([playerId, stored]) => [playerId, stored.map(({ token }) => token.id)]))
  /** Último aviso de porta de cada jogador: `playerId` -> id do toast. */
  const doorToasts = new Map<string, string>()

  /** O mundo que a sessão serve agora: a aventura, ou só o mapa aberto. */
  const world = (): HostWorld => deps.getWorld?.() ?? singleSceneWorld(deps.getMap())
  /** O mesmo relógio da sessão (que ganha `deps.now` também): a idade do pedido é a diferença entre os dois. */
  const clock = deps.now ?? Date.now

  const setTravelLog = (next: TravelLogEntry[]) => {
    if (next === travelLog || (next.length === 0 && travelLog.length === 0)) return
    travelLog = next
    deps.onTravelLogChange?.(travelLog)
  }

  /**
   * Move a ficha pela store e, se moveu, anota a viagem. A linha é lida do
   * mundo ANTES de mover: depois, a casa de partida já não está lá.
   */
  const moveAndLog = (transfer: AppliedTransfer): boolean => {
    travelSeq += 1
    const entry = travelLogEntry(transfer, world(), now(), `viagem-${travelSeq}`)
    const moved = applyTransferAlong(transfer)
    if (moved && entry !== null) setTravelLog(addTravel(travelLog, entry))
    return moved
  }

  /**
   * Devolve a ficha `tokenId` do jogador à casa `back` (`hostSession.returnPlayer`)
   * e tira a linha `entryId` do diário (`null` = nenhuma). A volta é a
   * correção de um engano, não viagem nova: não entra no diário.
   */
  const returnAlong = (playerId: string, tokenId: string, back: { sceneId: string; x: number; y: number; size?: number }, entryId: string | null): boolean => {
    if (session === null) return false
    const result = session.returnPlayer(playerId, tokenId, back, world())
    const transfer = result.applyTransfer
    const moved = transfer !== undefined && applyTransferAlong(transfer)
    // O pedido de passagem que ele tinha morreu na sessão: o aviso do mestre sai junto.
    pruneTravelToasts()
    if (!moved) {
      notifyPlayersIfChanged()
      return false
    }
    if (entryId !== null) setTravelLog(withoutTravel(travelLog, entryId))
    // Mesma ordem do "Mandar para…": ficha movida, `scene.changed`, e o snapshot da cena de volta.
    void dispatch(result)
    broadcastNow()
    notifyPlayersIfChanged()
    return true
  }

  const sendLaser = (message: LaserMessage) => {
    if (session === null) return
    // Só quem está na cena aberta: o mestre aponta no mapa que ele está vendo.
    void dispatch(session.laser(message, world()))
  }

  /** Throttle com borda de entrada: o primeiro ponto sai na hora, os seguintes esperam a janela e vão juntos. */
  const armLaserTimer = () => {
    laserTimer = setTimeout(() => {
      laserTimer = null
      if (laserBuffer.length === 0) return
      const points = laserBuffer
      laserBuffer = []
      sendLaser({ type: 'laser', points })
      armLaserTimer()
    }, LASER_SEND_INTERVAL_MS)
  }

  const resetLaser = () => {
    if (laserTimer !== null) clearTimeout(laserTimer)
    laserTimer = null
    laserBuffer = []
    laserSent = false
  }

  const setTunnel = (next: TunnelState) => {
    tunnelState = next
    const key = JSON.stringify(next)
    if (key === lastTunnelKey) return
    lastTunnelKey = key
    deps.onTunnelChange?.(next)
  }

  const onTunnel = (event: { payload: unknown }) => {
    if (session === null) return
    const parsed = parseTunnelEvent(event.payload)
    if (parsed === null) return
    const starting = activeTunnelAttempt !== null
    const wasReady = tunnelState.kind === 'ready'
    switch (parsed.state) {
      case 'downloading':
        // Progresso atrasado depois de "Encerrar" não pode ressuscitar o estado.
        if (starting) setTunnel({ kind: 'downloading', progress: parsed.progress })
        return
      case 'connecting':
        if (starting) setTunnel({ kind: 'connecting' })
        return
      case 'ready':
        if (starting || wasReady) setTunnel({ kind: 'ready', url: parsed.url, qrSvg: parsed.qrSvg })
        return
      case 'error':
        if (!starting && !wasReady) return
        setTunnel({ kind: 'error', message: parsed.message })
        // Durante o start o toast sai da rejeição do invoke; aqui só o túnel que caiu depois de pronto.
        if (!starting) reportError('O link público caiu', parsed.message)
        return
      case 'closed':
        setTunnel(TUNNEL_IDLE)
        if (parsed.reason === 'exited' && wasReady) toastSink.push('error', 'O link público caiu: o cloudflared encerrou')
        return
    }
  }

  const runTunnel = async (attempt: number): Promise<void> => {
    try {
      const link = parseTunnelLink(await deps.invoke('net_start_tunnel'))
      if (attempt !== activeTunnelAttempt) return
      if (link === null) throw new Error('resposta inválida de net_start_tunnel')
      setTunnel({ kind: 'ready', ...link })
    } catch (error) {
      // Rejeição de tentativa já encerrada (ou sala fechada) é esperada, não é falha.
      if (attempt !== activeTunnelAttempt) return
      setTunnel({ kind: 'error', message: errorText(error) })
      reportError('Não foi possível tornar a mesa online pública', error)
    } finally {
      if (attempt === activeTunnelAttempt) activeTunnelAttempt = null
    }
  }

  const resetTunnel = () => {
    activeTunnelAttempt = null
    pendingTunnel = null
    setTunnel(TUNNEL_IDLE)
  }

  /**
   * Companheiros na tela de cada jogador. Chamado a cada evento que pode mudar
   * quem está onde (entrar, cair, viajar, ser levado, ganhar ficha, mapa novo):
   * a sessão só devolve quem teve a lista mudada, então chamar a mais não
   * inunda o socket.
   */
  const sendPartyIfChanged = () => {
    if (session === null) return
    void dispatch(session.partyUpdates(world()))
    // Os mesmos eventos mudam as fichas livres de quem está sem personagem
    // (alguém ganhou ficha, o mestre marcou "Ficha de jogador"): mesma regra do "só se mudou".
    void dispatch(session.seatOptionsUpdates(world()))
  }

  /** A lista da sessão com o que só a ponte sabe: as fichas guardadas de cada um. */
  const playerList = (): PlayerInfo[] => {
    if (session === null) return []
    return session.listPlayers(world()).map((player) => {
      const stored = storedTokens.get(player.playerId)
      return stored === undefined ? player : { ...player, storedTokenNames: stored.map(({ token }) => token.name) }
    })
  }

  const notifyPlayersIfChanged = () => {
    const screens = session?.tableScreens() ?? 0
    if (screens !== lastTableScreens) {
      lastTableScreens = screens
      deps.onTableScreensChange?.(screens)
    }
    sendPartyIfChanged()
    // SONS AO VIVO: antes do "nada mudou na lista" — a TV que entra não muda a lista de jogadores.
    reconciliarSons()
    // AQUECER PELA INTENÇÃO: quem acabou de entrar (jogador ou TV) recebe a abertura a aquecer.
    reconciliarAquecimento()
    // CUTSCENE EM VÍDEO: quem acabou de entrar (jogador ou TV) recebe o vídeo da exibição aberta.
    reconciliarCutsceneDeVideo()
    const list = playerList()
    pruneWaitingJoinToasts(list)
    const key = JSON.stringify(list)
    if (key === lastPlayersKey) return
    lastPlayersKey = key
    deps.onPlayersChange?.(list)
    registrarNomesVistos(list.map((player) => player.name))
    saveTableNow()
    // Ganhar ou perder assento muda quem vai no explorado gravado.
    scheduleExplorationSave()
  }

  const { scheduleExplorationSave, flushExplorationSave, scheduleMyNotesSave, flushMyNotesSave, saveTableNow } = criarGravacoesNaPonte({
    deps,
    lerSessao: () => session,
    lerSalaAtual: () => currentRoom,
    heldTokenIds,
  })

  const notifyPinAudiencesIfChanged = () => {
    const audiences = session?.pinAudiences() ?? {}
    const key = JSON.stringify(audiences)
    if (key === lastPinAudiencesKey) return
    lastPinAudiencesKey = key
    deps.onPinAudiencesChange?.(audiences)
  }

  let lastLeiturasKey = '{}'
  let lastDitasKey = '{}'
  const notifyPinCluesIfChanged = () => {
    // "!" CENÁRIO (P4): lendo/leu anda junto com o painel Pistas (as mesmas portas: o que sai e o que o jogador manda).
    const leituras = session?.leiturasDosCenarios() ?? {}
    const leiturasKey = JSON.stringify(leituras)
    if (leiturasKey !== lastLeiturasKey) {
      lastLeiturasKey = leiturasKey
      deps.onLeiturasDosCenariosChange?.(leituras)
    }
    const ditas = session?.falasDitas() ?? {}
    const ditasKey = JSON.stringify(ditas)
    if (ditasKey !== lastDitasKey) {
      lastDitasKey = ditasKey
      deps.onFalasDitasChange?.(ditas)
    }
    const clues = session?.pinClues() ?? {}
    const key = JSON.stringify(clues)
    if (key === lastPinCluesKey) return
    lastPinCluesKey = key
    deps.onPinCluesChange?.(clues)
  }

  const notifySecretRevealsIfChanged = () => {
    const reveals = session?.secretReveals() ?? {}
    const key = JSON.stringify(reveals)
    if (key === lastSecretRevealsKey) return
    lastSecretRevealsKey = key
    deps.onSecretRevealsChange?.(reveals)
  }

  /** CHAT: a tela do mestre relê os canais (a sessão só avisa quando um mudou). */
  const notifyMasterChat = () => {
    if (session !== null) deps.onMasterChatChange?.(session.masterChat(world()))
  }

  // CHAT SALVO: a recusa do disco já virou aviso nesta sala (um só, não um por fala).
  let chatSaveWarned = false
  /** Grava sem nunca derrubar o chat: erro, síncrono ou não, vira o aviso curto ao mestre. */
  const persistChat = (write: () => Promise<void> | undefined) => {
    const warn = () => {
      if (chatSaveWarned) return
      chatSaveWarned = true
      toastSink.push('error', CHAT_SAVE_FAILED_TEXT)
    }
    try {
      write()?.catch(warn)
    } catch {
      warn()
    }
  }
  /** A linha que acabou de entrar num canal vai para o fim do arquivo dele. */
  const persistChatLine = (result: HostResult) => {
    const appended = result.chatAppended
    if (appended !== undefined) persistChat(() => deps.appendChat?.(appended.sceneKey, appended.entry))
  }

  const {
    notifyDancaIfChanged,
    notifyPuzzlesIfChanged,
    notifyPescaIfChanged,
    notifyFogoIfChanged,
    comandoDoFogo,
    notifyBolhaIfChanged,
    comandoDaBolha,
    repassarFogo,
    notifyTiroIfChanged,
    comandoDoTiro,
    notifyJogosDeMesaIfChanged,
    comandoDaMesaDeJogo,
    comandoDaPesca,
    aplicarDesfechoDaDanca,
    notifyAlavancaIfChanged,
    comandoDaAlavanca,
    comandoDaDanca,
    pararRepasseDaAlavanca,
  } = criarMinijogosNaPonte({
    deps,
    toastSink,
    lerSessao: () => session,
    world,
    dispatch: (result) => dispatch(result),
    broadcastNow: () => broadcastNow(),
  })
  const { aplicarObjetoAberto, aplicarPuzzle, aplicarDocumento } = criarDesafiosNaPonte({ deps, toastSink, broadcastNow: () => broadcastNow() })

  const notifySecretChecksIfChanged = () => {
    const checks = session?.secretChecks() ?? []
    const key = JSON.stringify(checks)
    if (key === lastSecretChecksKey) return
    lastSecretChecksKey = key
    deps.onSecretChecksChange?.(checks)
  }

  /**
   * Um `net_send` por mensagem, na ordem. Para quem aceita gzip, a mensagem
   * grande vai comprimida (`pacoteComprimido.ts`) e as de trás esperam por
   * ela. Nunca rejeita: falha vira toast.
   *
   * No app (18/11/2026), TODA mensagem espera a anterior do mesmo jogador chegar ao servidor: sem isso o
   * `batalha.estado` passava na frente do mapa da entrada, a tela em espera o descartava e, depois do F5,
   * o jogador ficava sem a batalha até a vez andar.
   */
  const sendToClient = criarSaidaEmOrdem((clientId, carga, original) => {
    // A sessão de AGORA: a falha chega depois, talvez com a sala já fechada ou reaberta.
    const owner = session
    // SONS AO VIVO (F5): o áudio que ESTA mensagem entrega a ESTA conexão sai liberado no mesmo envio
    // (o servidor só serve `/sons/<id>` ao liberado). Sem áudio, sem o campo: o Rust de antes ignora.
    // Lido da mensagem original, não do envelope `{gz}`: o convite da dança (F5d) vai comprimido e libera a música.
    const liberar = midiasDaMensagem(original)
    return deps.invoke('net_send', liberar.length > 0 ? { clientId, msg: carga, liberar } : { clientId, msg: carga }).then(
      () => undefined,
      (error: unknown) => {
        // Tela que não chegou: o próximo broadcast manda a inteira, e não um
        // `patch` em cima de uma tela que o jogador não tem. O envelope gzip só
        // leva mensagem grande (a tela, na prática): perdido, vale o mesmo.
        const type: unknown = Reflect.get(carga, 'type')
        if (type === 'snapshot' || type === 'patch' || Reflect.has(carga, 'gz')) session?.forgetView(clientId)
        // A conexão segue aberta mas a mensagem se perdeu: sem isto o host
        // contaria o recorte como entregue e a tela do jogador ficaria velha
        // até a cena DELE mudar.
        if (owner !== null && owner === session) owner.sendFailed(clientId)
        // BATALHA: o recorte da ordem (ou os aliados, ou o `null` do fim) que se perdeu sai de novo no
        // próximo broadcast. Sem isto o host o contava como entregue, e o jogador ficava sem a batalha
        // (ou sem a caixa REAÇÃO do golpe) até ela mudar de novo.
        const tipoDaPerdida: unknown = Reflect.get(original, 'type')
        const eraDaBatalha = typeof tipoDaPerdida === 'string' && (tipoDaPerdida.startsWith('batalha.') || tipoDaPerdida.startsWith('batalhaDBT.'))
        if (eraDaBatalha && owner !== null && owner === session) owner.faixaDaBatalhaPerdida(clientId, 'incerta')
        reportError('Falha ao enviar para jogador', error)
      },
    )
  }, { sempreEmFila: deps.enviosEmFila ?? isTauri() })

  /** Envia tudo; a promise nunca rejeita — falha vira toast, nunca silêncio. */
  const dispatch = (result: HostResult): Promise<void> => {
    // O espelho anota o que SAI, na ordem em que sai: é o que o jogador recebe.
    let screensChanged = false
    for (const { clientId, msg } of result.outbound) {
      if (screens.record(clientId, msg)) screensChanged = true
      // BATALHA: a tela apaga a faixa da batalha ao ler o `scene.changed`. No atalho (pino na MESMA cena)
      // o recorte seguinte sai igual ao de antes e não era reenviado: o jogador ficava fora da batalha.
      if (msg.type === 'scene.changed') session?.faixaDaBatalhaPerdida(clientId, 'vazia')
    }
    if (screensChanged) notifyScreens()
    // Fase D do alcance: as miras dos jogadores (a mesma lista enquanto nada muda) vão ao chão do mestre.
    if (session !== null) useMiraNaMesa.getState().trocar(session.mirasDosJogadores())
    // Todo recorte e toda leitura passam por aqui: o painel Pistas acompanha
    // o que SAI (recebeu) e o que o jogador abriu (leu), sem esperar nada.
    notifyPinCluesIfChanged()
    const envios = result.outbound.map(({ clientId, msg }) => sendToClient(clientId, msg, gzipClients.has(clientId)))
    // E5b dos itens: a resposta da mochila (fora do `HostMessage`) vai na mesma fila da conexão, depois do resto.
    const daMochila = result.respostaDaMochila
    if (daMochila !== undefined) envios.push(sendToClient(daMochila.clientId, daMochila.msg, gzipClients.has(daMochila.clientId)))
    // N1 da troca com NPC: a resposta do pedido ao NPC (`protocoloDaTroca.ts`), no mesmo caminho.
    const daTroca = result.respostaDaTroca
    if (daTroca !== undefined) envios.push(sendToClient(daTroca.clientId, daTroca.msg, gzipClients.has(daTroca.clientId)))
    // Ficou da F3 dos itens: o "Dar a…"/"Pagar a…" que chegou cedo volta a quem pediu (`protocoloDoDevagar.ts`), que reenvia.
    const devagar = result.darDevagar
    if (devagar !== undefined) envios.push(sendToClient(devagar.clientId, devagar.msg, gzipClients.has(devagar.clientId)))
    // N2: "Hector 2 te entregou …" (`protocoloDaTroca.ts`), também fora do `HostMessage`.
    for (const entrega of result.avisosDaEntrega ?? []) envios.push(sendToClient(entrega.clientId, entrega.msg, gzipClients.has(entrega.clientId)))
    return Promise.all(envios).then(() => undefined)
  }

  /** A conexão acabou (caiu ou foi expulsa): a tela dela sai do espelho. */
  const forgetScreen = (clientId: string) => {
    if (screens.forget(clientId)) notifyScreens()
  }

  /** As telas da mesa na sala: a sessão diz quem é TV (`isTable`), a ponte sabe quem está conectado. */
  const telasDaMesa = (): TelasDaMesa => {
    const room = session
    if (room === null) return { clientIds: [], cena: null }
    // Como no recorte da TV (`tableView`): a escolha que já não está no mundo deixa a tela esperando, sem som de cena.
    const escolha = room.tableScene()
    const mundo = world()
    const naMesa = escolha !== null && [mundo.open, ...mundo.background].some((cena) => tableSceneKey(cena) === escolha)
    return { clientIds: [...lastHeard.keys()].filter((clientId) => room.isTable(clientId)), cena: naMesa ? escolha : null }
  }

  const { esquecerConexaoDosSons, reconciliarSons, receberFalhaDeSom, redeDosSonsDestaPonte, limparSons, abrirSalaDosSons } = criarSonsAoVivoNaPonte({
    deps,
    lerSessao: () => session,
    world,
    now,
    telasDaMesa,
    dispatch,
    reportError,
    soltarRegistroDaCutscene: () => {
      tirarRegistroDaCutscene?.()
      tirarRegistroDaCutscene = null
    },
  })

  /** LARGADA COMBINADA: a conexão acabou, e ninguém espera por quem saiu. */
  const tirarDasLargadas = (clientId: string) => {
    for (const combinado of [...largadasEmCurso.values()]) combinado.saiu(clientId)
    avisadosDaAbertura.delete(clientId)
    tirarDaExibicaoDeVideo(clientId)
  }

  /**
   * AQUECER PELA INTENÇÃO (`transicoes/intencao.ts`): manda `cutscene.aquecer` com a abertura que
   * o mestre marcou (ou, sem marca, a última que esta sala tocou) a quem ainda não a recebeu:
   * todos, quando a abertura muda; depois, só quem entra. Chamada a cada evento que pode mudar
   * quem está na sala; sem abertura a aquecer, ou sem ninguém novo, não manda nada.
   */
  const reconciliarAquecimento = () => {
    const room = session
    const abertura = aberturaPretendida() ?? ultimaAberturaAnunciada
    if (room === null || abertura === null) return
    const msg = lerCutsceneAquecer({ type: 'cutscene.aquecer', abertura })
    if (msg === null) return
    if (abertura !== aberturaAvisada) {
      aberturaAvisada = abertura
      avisadosDaAbertura.clear()
    }
    const novos = destinatarios({ tipo: 'todos' }, room.listPlayers(world()), telasDaMesa()).filter((clientId) => !avisadosDaAbertura.has(clientId))
    if (novos.length === 0) return
    for (const clientId of novos) avisadosDaAbertura.add(clientId)
    void dispatch({ outbound: novos.map((clientId) => ({ clientId, msg })) })
  }

  /**
   * LARGADA COMBINADA (`transicoes/largada.ts`): espera as telas avisarem
   * `cutscene.pronta` e manda `cutscene.tocar` a todas de uma vez, na última
   * resposta ou no prazo. Aba de lado não desenha (o navegador segura os
   * quadros dela): não se espera por ela, mas a ordem vai, e ela entra no
   * ponto certo quando o jogador voltar.
   */
  const abrirLargadaDaAbertura = (preparo: number, clientIds: readonly string[]) => {
    let largou = false
    const combinado = combinarLargada({
      telas: clientIds.filter((clientId) => !awayClients.has(clientId)),
      aoLargar: () => {
        largou = true
        largadasEmCurso.delete(preparo)
        const room = session
        if (room === null) return
        const ordem: CutsceneTocarMessage = { type: 'cutscene.tocar', preparo }
        const naSala = clientIds.filter((clientId) => entrouNaSala(room, clientId))
        if (naSala.length > 0) void dispatch({ outbound: naSala.map((clientId) => ({ clientId, msg: ordem })) })
      },
    })
    // Sem tela a esperar, a largada já saiu ali em cima: nada a guardar.
    if (!largou) largadasEmCurso.set(preparo, combinado)
  }

  /** A sala fechou: quem esperava uma largada (a tela do mestre) segue sozinho. */
  const cancelarLargadas = () => {
    for (const combinado of [...largadasEmCurso.values()]) combinado.cancelar()
    largadasEmCurso.clear()
    // CUTSCENE EM VÍDEO: o `room.closed` já tira o vídeo da tela do jogador; aqui só a conta some.
    encerrarExibicaoDeVideo()
  }

  const { receberDoVideo, tirarDaExibicaoDeVideo, encerrarExibicaoDeVideo, reconciliarCutsceneDeVideo, redeDaCutsceneDestaPonte } = criarCutsceneEmVideoNaPonte({
    lerSessao: () => session,
    world,
    telasDaMesa,
    dispatch,
    toastSink,
    lugarDaCutscene,
  })

  /** Espera o envio (ex.: `kicked`, `error`) sair antes de derrubar a conexão. */
  const sendThenKick = async (result: HostResult, clientId: string): Promise<void> => {
    await dispatch(result)
    try {
      await deps.invoke('net_kick', { clientId })
    } catch (error) {
      reportError('Não foi possível expulsar o jogador', error)
    }
  }

  /**
   * OLHOS DO GUARDA: a ficha de um jogador ENTROU no olhar de um guarda desde
   * o último snapshot — "Guarda viu Ana". Só o mestre lê; o jogador recebe a
   * marca (?, !) pelo recorte (`lib/fogFilter.ts`). Grupo próprio: vários
   * guardas de uma vez viram uma caixa, sem soterrar os pedidos.
   */
  const announceGuardSightings = (current: HostWorld) => {
    if (session === null) return
    const notices = guardSightingNotices(current, session.listPlayers(current), guardSeen)
    guardSeen = notices.seen
    for (const line of notices.lines) toastSink.push('info', line, GUARD_SIGHTING_TOAST_MS, { grupo: 'Vigias' })
  }

  /**
   * CARAVANA NO MAPA-MUNDI: antes de cada snapshot, as fichas do grupo seguem a
   * que o mestre arrastou (pela store, como o movimento do jogador), e a
   * caravana parada numa cidade vira a oferta "Desembarcar". Mover pela store
   * agenda outro broadcast, que já não acha nada a mover.
   */
  const followCaravans = (cause: MapChangeCause = 'edit') => {
    if (session === null) return
    const follow = session.followCaravans(world(), cause)
    if (follow.moves.length > 0) applyCaravanMoves(follow.moves)
    syncCaravanToasts(follow.stops)
  }

  const applyCaravanMoves = (moves: readonly AppliedMove[]) => {
    if (deps.applyCaravanMoves !== undefined) {
      deps.applyCaravanMoves(moves)
      return
    }
    for (const { tokenId, x, y, sceneId } of moves) {
      if (sceneId === undefined) deps.applyMove(tokenId, x, y)
      else deps.applyMove(tokenId, x, y, sceneId)
    }
  }

  /** Uma oferta por mapa-mundi: some quando a caravana sai da cidade, troca quando para em outra. */
  const syncCaravanToasts = (stops: readonly CaravanStop[]) => {
    const toasts = toastSink
    for (const [sceneId, shown] of [...caravanToasts]) {
      if (stops.some((stop) => stop.sceneId === sceneId && stop.pinId === shown.pinId)) continue
      toasts.dismiss(shown.toastId)
      caravanToasts.delete(sceneId)
    }
    for (const stop of stops) {
      if (caravanToasts.has(stop.sceneId)) continue
      const toastId = toasts.push('instrucao', `A caravana chegou a ${stop.toSceneName}`, null, {
        actions: [{ label: 'Desembarcar', run: () => disembark(stop.sceneId) }],
      })
      caravanToasts.set(stop.sceneId, { pinId: stop.pinId, toastId })
    }
  }

  /** "Desembarcar": cada ficha vai para a cidade pela store, e só quem chegou recebe o `scene.changed`. */
  const disembark = (sceneId: string): boolean => {
    if (session === null) return false
    const arrivals = session.disembarkCaravan(sceneId, world())
    const shown = caravanToasts.get(sceneId)
    if (shown !== undefined) toastSink.dismiss(shown.toastId)
    caravanToasts.delete(sceneId)
    const arrived = new Set<string>()
    for (const arrival of arrivals) {
      // Pela mesma porta da travessia: quem ela leva (`transfer.junto`) desce junto.
      if (!applyTransferAlong(arrival.transfer)) continue
      arrived.add(arrival.transfer.playerId)
      announceArrival(arrival.transfer)
    }
    // Primeiro `scene.changed`, depois o snapshot da cidade (mesma ordem do "Deixar ir").
    void dispatch({ outbound: arrivals.filter((a) => arrived.has(a.transfer.playerId)).flatMap((a) => a.outbound) })
    broadcastNow()
    notifyPlayersIfChanged()
    return arrived.size > 0
  }

  const cancelPendingBroadcast = () => {
    if (pendingBroadcast === null) return
    clearTimeout(pendingBroadcast)
    pendingBroadcast = null
  }

  /** O envio para todos refaz toda tela: nenhuma adiada fica para depois. */
  function esquecerTelasAdiadas() {
    telasAdiadas.clear()
    if (proximaTelaAdiada !== null) clearTimeout(proximaTelaAdiada)
    proximaTelaAdiada = null
  }

  /**
   * BROADCAST EM PARTES (caça 12/11, O1 passo 1): uma tela adiada por tarefa, com o mundo de AGORA. Entre uma e
   * outra o navegador desenha e atende o clique do mestre; com 4 na mesa o passo era uma tarefa só de 318 ms.
   */
  function mandarTelaAdiada() {
    proximaTelaAdiada = null
    const [clientId] = telasAdiadas
    // Sala fechada: as telas adiadas eram dela.
    if (session === null) telasAdiadas.clear()
    if (clientId === undefined || session === null) return
    telasAdiadas.delete(clientId)
    // `broadcastNow` arma a próxima tarefa se ainda sobrar tela adiada.
    broadcastNow({ so: clientId, ultima: telasAdiadas.size === 0 })
  }

  /**
   * O envio imediato leva o mundo de AGORA, que já contém toda mudança que
   * agendou o broadcast pendente: o agendado seria a mesma cena de novo. Sem
   * cancelar, cada passo de jogador (applyMove → assinatura do mapa →
   * `notifyMapChanged`) saía duas vezes — com 7 na mesa, 14 recortes da névoa
   * e 14 envios por passo na thread do mestre.
   */
  const broadcastNow = (partes?: PartesDoBroadcast) => {
    if (session === null) return
    followCaravans()
    // A tela de uma conexão só (adiada) não cobre o agendado, que é para todos: ele segue de pé.
    if (partes?.so === undefined) cancelPendingBroadcast()
    if (partes === undefined) esquecerTelasAdiadas()
    else if (partes.primeiro !== undefined) telasAdiadas.delete(partes.primeiro)
    const current = world()
    const result = session.broadcast(current, partes)
    void dispatch(result)
    for (const clientId of result.recortesAdiados ?? []) telasAdiadas.add(clientId)
    if (telasAdiadas.size > 0 && proximaTelaAdiada === null) proximaTelaAdiada = setTimeout(mandarTelaAdiada, 0)
    // SONS AO VIVO: o mestre pode ter levado uma ficha de cena pelo editor (ou trocado a cena da TV):
    // quem saiu ou chegou à cena de um loop só aparece aqui. Sem loop, não custa nada.
    reconciliarSons()
    // No broadcast, `scene.changed` só sai para quem foi levado a bordo ou
    // pelo "Levar para…": o pedido de passagem dele morreu na sessão, e o
    // aviso do mestre e o selo da lista vão junto.
    if (result.outbound.some((o) => o.msg.type === 'scene.changed')) {
      pruneTravelToasts()
      notifyPlayersIfChanged()
    }
    // CONGELAR FICHA: o mestre congelou quem iria — o pedido saiu da espera na
    // sessão (a recusa já foi em `outbound`). A linha sai da Caixa, nenhum
    // "Deixar ir" fica oferecendo o que seria recusado, e o mestre lê por quê.
    if (result.frozenTravels !== undefined) {
      pruneTravelToasts()
      for (const frozen of result.frozenTravels) toastSink.push('info', frozenTravelLine(frozen))
      notifyPlayersIfChanged()
    }
    announceHazardEntries(result.hazardEntries ?? [])
    announceTriggerEntries(result.triggerEntries ?? [])
    announceGuardSightings(current)
    // O mestre pode ter apagado ou trocado uma ficha de cena pelo editor: é
    // mudança de mapa, que só passa por aqui.
    sendPartyIfChanged()
    // Cada snapshot marca o que cada jogador viu: o explorado da mesa muda.
    scheduleExplorationSave()
    // ENCONTRO MARCADO: uma espera acabou no meio deste broadcast (o colega
    // chegou): quem recebeu antes ainda vê a marca, então vai mais um.
    if (result.waitsChanged === true) onWaitsChanged()
    // PUZZLES: o mestre mudou ou apagou um puzzle com alguém dentro (a tela dele fechou).
    notifyPuzzlesIfChanged()
    // JOGOS DE MESA: a mesa saiu do mapa, ou alguém foi dispensado, passado a outro ou juntado ("É ela").
    notifyJogosDeMesaIfChanged()
  }

  /**
   * GATILHO DE ÁREA: "Armadilha: Ana entrou em Corredor". Grupo próprio, como
   * o do guarda: várias entradas de uma vez viram uma caixa, sem soterrar os
   * pedidos. Fica o tempo do aviso do guarda — é gancho de narração.
   */
  const announceTriggerEntries = (entries: readonly AreaTriggerEntryNotice[]) => {
    for (const entry of entries) {
      toastSink.push('info', areaTriggerEntryLine(entry.playerName, entry.kind, entry.areaName, entry.sceneName), GUARD_SIGHTING_TOAST_MS, { grupo: 'Gatilhos' })
    }
  }

  /**
   * ZONA DE PERIGO: "Ana entrou no fogo". O mestre está olhando o canvas e
   * não a ficha dela — sem o aviso, o fogo avança e ninguém narra. Some
   * sozinho: é informação, não pergunta.
   */
  const announceHazardEntries = (entries: readonly HazardEntryNotice[]) => {
    for (const entry of entries) {
      toastSink.push('info', hazardEntryLine(entry.playerName, entry.kind, entry.sceneName), PLAYER_JOINED_TOAST_MS)
    }
  }

  /** ENCONTRO MARCADO: o relógio do próximo prazo. `null` = ninguém espera. */
  let waitTimer: ReturnType<typeof setTimeout> | null = null

  const clearWaitTimer = () => {
    if (waitTimer !== null) clearTimeout(waitTimer)
    waitTimer = null
  }

  /**
   * Acorda na hora do prazo mais próximo. É daqui que sai o "o prazo acabou":
   * a mesa pode estar parada, sem movimento nem broadcast para descobrir.
   */
  const armWaitTimer = () => {
    clearWaitTimer()
    const deadline = session === null ? null : session.nextWaitDeadline()
    if (deadline === null) return
    waitTimer = setTimeout(expireWaitsNow, Math.max(0, deadline - clock()))
  }

  function expireWaitsNow() {
    waitTimer = null
    if (session === null) return
    const result = session.expireWaits()
    void dispatch(result)
    if (result.waitsChanged === true) {
      // A marca sai da ficha agora, e não no próximo movimento de alguém.
      broadcastNow()
      notifyPlayersIfChanged()
    }
    armWaitTimer()
  }

  /** Uma espera começou ou acabou: os colegas veem a marca mudar, o painel Grupo relê, o relógio se refaz. */
  function onWaitsChanged() {
    scheduleBroadcast()
    notifyPlayersIfChanged()
    armWaitTimer()
  }

  const scheduleBroadcast = () => {
    if (session === null || pendingBroadcast !== null) return
    // Ninguém olhando: o broadcast que viria agora sai quando a tela voltar (`broadcastPaused`).
    if (deps.broadcastPaused?.() === true) return
    pendingBroadcast = setTimeout(() => {
      pendingBroadcast = null
      broadcastNow()
      // O mundo mudou: a lista do mestre recalcula o que depende dele — o
      // "Visão nesta cena" (quantos quadrados cada um enxerga ali) e o ocupante
      // da cabine que saiu da parada. Sem mudança, a lista não sai (chave JSON).
      notifyPlayersIfChanged()
    }, deps.broadcastThrottleMs ?? BROADCAST_THROTTLE_MS)
  }

  /** A TV entrou: sem cena escolhida ela fica esperando, e o aviso diz onde escolher. */
  const announceTable = () => {
    const text =
      session?.tableScene() === null
        ? 'A tela da mesa conectou. Escolha a cena dela na página Mesa, em Tela da mesa.'
        : 'A tela da mesa conectou.'
    pushJoinToast(text)
  }

  const clearLoanTimer = () => {
    if (loanTimer === null) return
    clearTimeout(loanTimer)
    loanTimer = null
  }

  /**
   * AJUDANTE CONTRATADO: despertador no fim de acordo mais próximo. O
   * broadcast devolve ao mestre o que venceu (`expireDue` da sessão) e manda
   * o recado; sem isto a ficha só voltaria quando alguém mexesse na mesa.
   */
  const armLoanTimer = () => {
    clearLoanTimer()
    const next = session?.nextLoanDeadline() ?? null
    if (next === null) return
    const clock = deps.now ?? Date.now
    loanTimer = setTimeout(() => {
      loanTimer = null
      broadcastNow()
      notifyPlayersIfChanged()
      armLoanTimer()
    }, Math.max(0, next - clock()))
  }

  /**
   * Alguém chegou: o mestre precisa saber SEM ir conferir o painel Jogo, que
   * costuma estar na aba inativa enquanto ele desenha. Só para conexão que
   * acabou de entrar — join recusado não cria jogador e não acha registro aqui.
   *
   * Não há aviso de código errado: o servidor Rust confere o código e recusa o
   * errado antes de repassar qualquer coisa ao TS (server.rs, `await_join`),
   * então um aviso disparado daqui nunca apareceria no app real. Avisar o
   * mestre exige o Rust emitir um evento próprio nessa recusa.
   */
  const announceJoin = (clientId: string, offlineBefore: ReadonlySet<string>) => {
    const player = session?.listPlayers().find((p) => p.clientId === clientId)
    if (player === undefined) return
    if (offlineBefore.has(player.playerId)) {
      announceReturn(player.playerId, player.name)
      return
    }
    if (player.status !== 'waiting') {
      pushJoinToast(`${player.name} voltou para a mesa online.`)
      return
    }
    waitingJoinToasts.set(player.playerId, pushJoinToast(`${player.name} entrou e está sem personagem. Abra o Grupo, no livro da mesa, para atribuir um.`))
  }

  /** CONTAS: "Ana entrou com a conta e recebeu Lírio" — as fichas dos personagens que o mestre deu à conta. */
  const announceAccountJoin = (entrou: ContaEntrou) => {
    const w = world()
    const names = entrou.tokenIds.map((tokenId) => [w.open, ...w.background].flatMap((scene) => scene.map.tokens).find((t) => t.id === tokenId)?.name ?? tokenId)
    pushJoinToast(accountJoinText(entrou.nome, names))
  }

  /** O nome de cada token, em qualquer cena; token que sumiu fica com o id. */
  const tokenNamesOf = (tokenIds: readonly string[]): string[] => {
    const w = world()
    const tokens = [w.open, ...w.background].flatMap((scene) => scene.map.tokens)
    return tokenIds.map((tokenId) => tokens.find((t) => t.id === tokenId)?.name ?? tokenId)
  }

  /** MUNDO DO LIVRO: "beto entrou com Bruno Ferrolho" — como a conta, pelo nome digitado. */
  const announceNamedJoin = (entrou: FichasPeloNome) => {
    pushJoinToast(namedJoinText(entrou.nome, tokenNamesOf(entrou.tokenIds)))
  }

  /**
   * D2 — "Pôr token": um token para cada personagem que faltava, na cena
   * ABERTA (perto do meio do mapa, fora das paredes), já ligado ao personagem
   * e dado a quem entrou. O mestre arrasta para onde quiser; o "Desfazer" do
   * mapa tira. Só quando o mestre clica: nada aparece sozinho numa sala
   * escondida ou atrás da névoa.
   */
  const putTokens = (playerId: string, faltam: readonly PersonagemSemToken[]) => {
    if (session === null || deps.restoreToken === undefined) return
    const map = world().open.map
    // Ficha nova nasce no "Tamanho da ficha ao entrar" da cena; sem padrão, com 1 casa (como o "+ Token").
    const lado = tamanhoPadraoDaCena(map) ?? 1
    const radius = tokenRadiusFor(map.grid, lado)
    const meio = { x: (map.width * map.grid) / 2, y: (map.height * map.grid) / 2 }
    faltam.forEach((personagem, i) => {
      // Um ao lado do outro, uma casa de distância, para não nascerem empilhados.
      const preferido = { x: meio.x + i * map.grid, y: meio.y }
      const lugar = findTokenSpawn(preferido, map.walls, { radius }) ?? preferido
      const token: Token = { id: crypto.randomUUID(), characterId: personagem.personagemId, name: personagem.nome, x: lugar.x, y: lugar.y, size: lado, image: null }
      deps.restoreToken?.(token)
      if (session !== null) void dispatch(session.assignToken(playerId, token.id))
    })
    broadcastNow()
    notifyPlayersIfChanged()
  }

  /** D2 e o nome repetido: o que a entrada pela conta ou pelo nome não conseguiu entregar. */
  const announceUndelivered = (playerId: string, nome: string, semToken: readonly PersonagemSemToken[], jaComOutro: readonly string[]) => {
    if (jaComOutro.length > 0) pushJoinToast(namedTakenText(nome, tokenNamesOf(jaComOutro)))
    if (semToken.length === 0) return
    const actions = deps.restoreToken === undefined ? [] : [{ label: 'Pôr token', run: () => putTokens(playerId, semToken) }]
    pushJoinToast(noTokenText(semToken), { actions })
  }

  /**
   * MUNDO DO LIVRO: os nomes que entraram na mesa vão para a lista do app
   * (`<appData>/livros/jogadores-vistos.json`), para o seletor da página
   * Jogadores. Junta as mudanças por `VISTOS_DEBOUNCE_MS`, fora do caminho da
   * mensagem; só no app instalado (no teste e no navegador não há disco) e
   * nunca na ponte da Visão de jogador (`registrarJogadoresVistos: false`).
   */
  let vistos: readonly JogadorVisto[] | null = null
  let vistosTimer: ReturnType<typeof setTimeout> | null = null
  const registrarNomesVistos = (nomes: readonly string[]) => {
    if (deps.registrarJogadoresVistos === false || !isTauri() || nomes.length === 0) return
    if (vistosTimer !== null) clearTimeout(vistosTimer)
    vistosTimer = setTimeout(() => {
      vistosTimer = null
      void (async () => {
        try {
          if (vistos === null) vistos = (await lerJogadoresVistos()).vistos
          const novos = registrarVistos(vistos, nomes, now())
          if (novos === vistos) return
          vistos = novos
          await gravarJogadoresVistos(novos)
        } catch (erro) {
          // Lista de conveniência: a falha avisa e a sala segue.
          toastSink.push('error', erro instanceof Error ? erro.message : String(erro))
        }
      })()
    }, VISTOS_DEBOUNCE_MS)
  }

  /**
   * Retomar a mesa: "Ana voltou: Lírio devolvida", com "Desfazer" — quem
   * digitou o nome de outro não leva a ficha sem o mestre ver. Os avisos de
   * uma mesa inteira voltando se juntam numa caixa só.
   */
  const announceReclaim = (reclaimed: ReclaimedSeat) => {
    const w = world()
    const names = reclaimed.tokenIds.map((tokenId) => [w.open, ...w.background].flatMap((scene) => scene.map.tokens).find((t) => t.id === tokenId)?.name ?? tokenId)
    pushJoinToast(reclaimText(reclaimed.name, names), {
      grupo: 'Mesa retomada',
      actions: [{ label: 'Desfazer', run: () => undoReclaim(reclaimed.playerId) }],
    })
  }

  const undoReclaim = (playerId: string) => {
    if (session === null) return
    void dispatch(session.undoReclaim(playerId))
    broadcastNow()
    notifyPlayersIfChanged()
  }

  const cancelDropTimer = () => {
    if (dropTimer !== null) clearTimeout(dropTimer)
    dropTimer = null
  }

  /**
   * A conexão de alguém caiu: o mestre fica sabendo sem ir conferir o Grupo,
   * mas só depois de `DROP_ANNOUNCE_DELAY_MS` — o Wi-Fi que pisca volta antes
   * e não vira aviso, e quem cai junto sai num aviso só.
   */
  const scheduleDropAnnounce = (playerId: string, name: string) => {
    pendingDrops.set(playerId, name)
    if (dropTimer === null) dropTimer = setTimeout(flushDrops, DROP_ANNOUNCE_DELAY_MS)
  }

  const flushDrops = () => {
    dropTimer = null
    const dropped = [...pendingDrops]
    pendingDrops.clear()
    if (session === null || dropped.length === 0) return
    const toastId = pushJoinToast(dropText(dropped.map(([, name]) => name)))
    for (const [playerId] of dropped) dropToasts.set(playerId, toastId)
  }

  /**
   * Voltou pelo resume. Antes do aviso de queda: silêncio, o mestre nem soube.
   * Depois: "Gina voltou", e o "Gina caiu" dela sai da tela (o de um grupo
   * fica enquanto alguém dele ainda está fora).
   */
  const announceReturn = (playerId: string, name: string) => {
    if (pendingDrops.delete(playerId)) {
      if (pendingDrops.size === 0) cancelDropTimer()
      return
    }
    const dropToast = dropToasts.get(playerId)
    if (dropToast !== undefined) {
      dropToasts.delete(playerId)
      if (![...dropToasts.values()].includes(dropToast)) toastSink.dismiss(dropToast)
    }
    pushJoinToast(`${name} voltou`)
  }

  const resetDrops = () => {
    cancelDropTimer()
    pendingDrops.clear()
    dropToasts.clear()
  }

  /**
   * Tira da tela o aviso de todo pedido que já não espera o mestre: o
   * jogador saiu, foi expulso, a sala fechou. O aviso que sobrasse seria um
   * "Deixar ir" que não leva ninguém a lugar nenhum.
   */
  const pruneTravelToasts = () => {
    for (const toasts of [travelToasts, heldToasts]) {
      for (const [requestId, toastId] of toasts) {
        if (session !== null && session.isTravelPending(requestId)) continue
        toasts.delete(requestId)
        toastSink.dismiss(toastId)
        // O pedido morreu: a cabine do embarque (se era) volta a ficar livre.
        releaseCabine(requestId)
      }
    }
    // CORREIO: mesma regra para o bilhete cujo destinatário foi expulso, ou com a sala fechada.
    for (const [letterId, toastId] of letterToasts) {
      if (session !== null && session.isLetterPending(letterId)) continue
      letterToasts.delete(letterId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para a porta: "Destrancar e abrir" de quem saiu não abre nada.
    for (const [requestId, toastId] of doorRequestToasts) {
      if (session !== null && session.isDoorRequestPending(requestId)) continue
      doorRequestToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para o esconder-se: "Deixar" de quem saiu não esconde nada.
    for (const [requestId, toastId] of hideToasts) {
      if (session !== null && session.isHidePending(requestId)) continue
      hideToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para o item: "Deixar" de quem saiu não entrega nada.
    for (const [requestId, toastId] of itemToasts) {
      if (session !== null && session.isItemRequestPending(requestId)) continue
      itemToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para a loja: "Vender" de quem saiu não vende nada.
    for (const [requestId, toastId] of purchaseToasts) {
      if (session !== null && session.isPurchasePending(requestId)) continue
      purchaseToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // E para a troca: a oferta de quem caiu ou saiu morreu na sessão.
    for (const [offerId, toastId] of tradeToasts) {
      if (session !== null && session.isTradePending(offerId)) continue
      tradeToasts.delete(offerId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para a ação no ponto: jogador expulso ou sala fechada não
    // deixa um "Nada aqui" que não chega a ninguém.
    for (const [requestId, toastId] of pointActionToasts) {
      if (session !== null && session.isPointActionPending(requestId)) continue
      pointActionToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
    // Mesma regra para o pedido de ficha: quem pediu caiu, ganhou ficha pelo
    // painel, ou a ficha foi para outro — o "Aceitar" não daria nada a ninguém.
    for (const [requestId, toastId] of seatClaimToasts) {
      if (session !== null && session.isSeatClaimPending(requestId)) continue
      seatClaimToasts.delete(requestId)
      toastSink.dismiss(toastId)
    }
  }

  const { completeItems, askSeatClaim, askItem, askPedidoAoNpc, askPurchase, announceTrade, showOpenTrade } =
    criarItensETrocasNaPonte({
      deps,
      toastSink,
      lerSessao: () => session,
      itemToasts,
      pedidoAoNpcToasts,
      purchaseToasts,
      tradeToasts,
      seatClaimToasts,
      world,
      notifyPlayersIfChanged,
      dispatch,
      broadcastNow,
      pruneTravelToasts,
    })

  const {
    applyDoorAndBroadcast,
    applyNivelDaAguaAndBroadcast,
    announceTranca,
    announceDoacao,
    askBarDispute,
    askDoor,
    askHide,
  } = criarPortasEEsconderijosNaPonte({
    deps,
    toastSink,
    lerSessao: () => session,
    doorRequestToasts,
    hideToasts,
    disputeToasts,
    world,
    dispatch,
    broadcastNow,
  })

  /** Guarda o motivo no topo dos recentes: repetido sobe, e só os `TRAVEL_DENY_RECENTS_MAX` mais novos ficam. */
  const rememberDenyReason = (motivo: string) => {
    travelDenyRecents = [motivo, ...travelDenyRecents.filter((texto) => texto !== motivo)].slice(0, TRAVEL_DENY_RECENTS_MAX)
  }

  const { pruneCallToasts, pruneActionToasts, announceCall, askPointAction, askAction, askLetter } =
    criarChamadasEAcoesNaPonte({
      deps,
      toastSink,
      lerSessao: () => session,
      letterToasts,
      actionToasts,
      disputeToasts,
      callToasts,
      pointActionToasts,
      world,
      notifyPinAudiencesIfChanged,
      dispatch,
      broadcastNow,
    })

  const { applyTransferAlong, completeTransfer, announceDoor, askTravel, answerTravel } = criarPassagensNaPonte({
    deps,
    toastSink,
    lerSessao: () => session,
    lerTravelDenyRecents: () => travelDenyRecents,
    travelToasts,
    travelsComCabine,
    releaseCabine,
    announceArrival,
    heldToasts,
    doorToasts,
    world,
    clock,
    moveAndLog,
    notifyPlayersIfChanged,
    dispatch,
    broadcastNow,
    scheduleBroadcast,
    pruneTravelToasts,
    rememberDenyReason,
  })

  const {
    dropReplaced,
    askReturn,
    restoreStoredOf,
    pruneReturnToasts,
    announcePeek,
    dropTravelToast,
    announceCabineCall,
    tellLockAttempt,
    tellMarkPlaced,
  } = criarVoltasEAvisosNaPonte({
    deps,
    toastSink,
    lerSessao: () => session,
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
  })

  const {
    onMessage,
  } = criarMensagensNaPonte({
    deps,
    now,
    toastSink,
    lerSessao: () => session,
    lerSalaAtual: () => currentRoom,
    lastHeard,
    awayClients,
    gzipClients,
    largadasEmCurso,
    accountJoinsInFlight,
    world,
    notifyPlayersIfChanged,
    scheduleMyNotesSave,
    notifyMasterChat,
    persistChatLine,
    notifyDancaIfChanged,
    notifyPuzzlesIfChanged,
    notifyPescaIfChanged,
    notifyFogoIfChanged,
    notifyBolhaIfChanged,
    notifyTiroIfChanged,
    notifyJogosDeMesaIfChanged,
    aplicarDesfechoDaDanca,
    notifyAlavancaIfChanged,
    aplicarObjetoAberto,
    aplicarPuzzle,
    aplicarDocumento,
    notifySecretChecksIfChanged,
    dispatch,
    receberFalhaDeSom,
    receberDoVideo,
    sendThenKick,
    broadcastNow,
    onWaitsChanged,
    announceTable,
    announceJoin,
    announceAccountJoin,
    announceNamedJoin,
    announceUndelivered,
    announceReclaim,
    completeItems,
    askSeatClaim,
    askItem,
    askPedidoAoNpc,
    askPurchase,
    announceTrade,
    applyDoorAndBroadcast,
    applyNivelDaAguaAndBroadcast,
    announceTranca,
    announceDoacao,
    askBarDispute,
    askDoor,
    askHide,
    announceCall,
    pruneCallToasts,
    askPointAction,
    askAction,
    askLetter,
    completeTransfer,
    announceDoor,
    askTravel,
    dropReplaced,
    askReturn,
    restoreStoredOf,
    pruneReturnToasts,
    announcePeek,
    dropTravelToast,
    announceCabineCall,
    tellLockAttempt,
    tellMarkPlaced,
  })

  /**
   * A conexão `clientId` caiu — pelo `close` do Rust ou pela varredura de quem
   * ficou mudo. `at`: quando se ouviu dela por último (ausente = agora).
   */
  const dropClient = (clientId: string, at?: number) => {
    if (session === null) return
    // CONTAS: a conferência que ainda estava no ar não responde a ninguém (`entrarComConta`).
    accountJoinsInFlight.delete(clientId)
    lastHeard.delete(clientId)
    awayClients.delete(clientId)
    gzipClients.delete(clientId)
    esquecerConexaoDosSons(clientId)
    tirarDasLargadas(clientId)
    // Conexão que nunca entrou (código errado) — ou que a varredura já deu
    // como caída — não acha jogador: não há quem avisar de novo.
    const dropped = session.listPlayers().find((p) => p.clientId === clientId)
    // DANÇA: quem dançava saiu; os colegas leem o estado novo e, se era o último, sai o desfecho.
    const result = session.disconnect(clientId, at)
    void dispatch(result)
    // COMPARTILHAR COM O MESTRE: a medida de quem caiu some da tela do mestre.
    if (result.medidaDoJogador !== undefined) deps.onMedidaDoJogador?.(result.medidaDoJogador)
    if (result.dancaDesfecho !== undefined) aplicarDesfechoDaDanca(result.dancaDesfecho)
    notifyDancaIfChanged()
    notifyFogoIfChanged()
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    notifyPescaIfChanged()
    notifyTiroIfChanged()
    notifyJogosDeMesaIfChanged()
    notifyPuzzlesIfChanged()
    forgetScreen(clientId)
    if (dropped !== undefined) scheduleDropAnnounce(dropped.playerId, dropped.name)
    pruneTravelToasts()
    pruneCallToasts()
    pruneReturnToasts()
    pruneActionToasts()
    notifyPlayersIfChanged()
  }

  const onPeer = (event: { payload: unknown }) => {
    if (session === null || !isRecord(event.payload)) return
    const clientId = parseClientId(event.payload.clientId)
    if (clientId === null || event.payload.event !== 'disconnected') return
    dropClient(clientId)
  }

  /**
   * Quem está na sala e passou de `HOST_STALE_AFTER_MS` sem mandar nada caiu,
   * mesmo sem o `close` chegar (Wi-Fi que some sem FIN); a aba em segundo
   * plano tem `HOST_AWAY_STALE_AFTER_MS`. O socket zumbi é
   * derrubado no Rust: se ele ressuscitar, o cliente vê o `close` e volta pelo
   * resume, em vez de falar com uma sala que já não o conhece.
   */
  const sweepSilent = () => {
    if (session === null) return
    const at = now()
    const gap = lastSweepAt === null ? 0 : at - lastSweepAt
    lastSweepAt = at
    // EU É QUE TRAVEI: o que os jogadores mandaram enquanto o mestre estava parado ainda está na fila do evento,
    // sem passar por `onMessage`; o silêncio é daqui, não deles. Os prazos andam o tempo parado e ninguém cai
    // nesta volta (antes, 5 s de trava derrubavam a sala inteira e os pedidos pendentes sumiam).
    if (gap > HOST_STALL_MS) {
      const parado = gap - LIVENESS_SWEEP_MS
      for (const [clientId, heard] of lastHeard) lastHeard.set(clientId, heard + parado)
      return
    }
    for (const player of session.listPlayers()) {
      const clientId = player.clientId
      if (clientId === null) continue
      const heard = lastHeard.get(clientId)
      if (heard === undefined) {
        // Entrou por um caminho que não passou por `onMessage`: o prazo começa agora.
        lastHeard.set(clientId, at)
        continue
      }
      const deadline = awayClients.has(clientId) ? HOST_AWAY_STALE_AFTER_MS : HOST_STALE_AFTER_MS
      if (at - heard < deadline) continue
      dropClient(clientId, heard)
      deps.invoke('net_kick', { clientId }).catch(() => {
        // Já fechada no Rust (o `close` chegou junto): era o que se queria.
      })
    }
  }

  const stopLivenessSweep = () => {
    if (livenessTimer !== null) clearInterval(livenessTimer)
    livenessTimer = null
    if (repasseDoFogo !== null) clearInterval(repasseDoFogo)
    repasseDoFogo = null
    pararRepasseDaAlavanca()
    lastHeard.clear()
    awayClients.clear()
    lastSweepAt = null
  }

  const removeListeners = () => {
    for (const unlisten of unlisteners) unlisten()
    unlisteners = []
  }

  /**
   * CHAT SALVO: a conversa guardada da mesa. Disco que não deixa ler não
   * impede a sala de abrir: ela abre sem histórico, com um aviso ao mestre.
   */
  const loadSavedChat = async (): Promise<ChatHistory | undefined> => {
    if (deps.loadChat === undefined) return undefined
    try {
      return await deps.loadChat()
    } catch {
      toastSink.push('error', CHAT_LOAD_FAILED_TEXT)
      return undefined
    }
  }

  const openRoom = async (options: StartOptions): Promise<RoomInfo> => {
    try {
      // Lida antes de abrir: a sala nova regrava o arquivo assim que alguém muda de dono.
      const saved = options.resume === true ? (deps.loadTable?.() ?? null) : null
      const restoreSeats = saved?.seats ?? []
      // O explorado só vale com a mesa: sem assento, não há de quem ele seja.
      const restoreExploration = saved === null ? [] : (deps.loadExploration?.()?.seats ?? [])
      // MINHAS NOTAS: com ou sem "Retomar a mesa" — a nota é de quem a escreveu, e volta a quem entrar com o nome dele.
      const restoreMyNotes = deps.loadMyNotes?.()?.seats ?? []
      // A conversa guardada é lida junto com a abertura no Rust (nunca lança: falha vira aviso).
      const chatLoading = loadSavedChat()
      // Retomar pede o MESMO código: o link e a reconexão automática dos jogadores continuam valendo.
      // O Rust decide se dá (a porta pode ter mudado de dono); o que vale é o código que ele devolver.
      const preferredCode = preferredRoomCode(saved)
      const startReply = preferredCode === null ? await deps.invoke('net_start_room') : await deps.invoke('net_start_room', { preferredCode })
      const room = parseRoomInfo(startReply)
      if (room === null) throw new Error('resposta inválida de net_start_room')
      if (saved !== null && room.code !== saved.code) {
        // Sem prazo: o mestre precisa do texto na tela enquanto repassa o código novo à mesa.
        toastSink.push('instrucao', roomCodeChangedText(saved.code, room.code))
      }
      const restoreChat = deps.loadChat === undefined ? undefined : await chatLoading
      // CONTAS: o "Só com conta" e os nomes das contas valem desde o primeiro `join`.
      const contas = deps.contas
      if (contas !== undefined) await contas.prontas()
      session = createHostSession({
        ...(contas === undefined ? {} : { contas: () => contas.naSala() }),
        code: room.code,
        visionRadius: deps.visionRadius ?? DEFAULT_VISION_RADIUS,
        now: deps.now,
        pecaDoAcervo: pecaDoAcervoDoApp,
        documentosDaBiblioteca: () => useDocumentosStore.getState().documentos,
        getBatalha: deps.getBatalha,
        onBatalhaAndou: deps.onBatalhaAndou,
        getCaminhosDaBatalha: deps.getCaminhosDaBatalha,
        ponteDaBatalha: deps.ponteDaBatalha,
        ponteDaBatalhaDBT: deps.ponteDaBatalhaDBT,
        usarItemFora: deps.usarItemFora,
        // Itens refeitos (E5b): os pedidos da mochila do jogador leem o tipo e o pente do Acervo de agora.
        acervoDaMochila: () => acervoDaMochila(useAcervoDeItensStore.getState().itens),
        motivoDoDarNaLuta: deps.motivoDoDarNaLuta,
        onEsbarrouNaParede: deps.onEsbarrouNaParede,
        getPeriodo: deps.getPeriodo,
        jogosDeMesa: deps.jogosDeMesa,
        restoreSeats,
        restoreExploration,
        restoreMyNotes,
        restoreChat,
      })
      chatSaveWarned = false
      // O diário é desta sala: os jogadores da anterior já não estão aqui para desfazer.
      setTravelLog([])
      unlisteners = [
        await deps.listen('net:message', onMessage),
        await deps.listen('net:peer', onPeer),
        await deps.listen('net:tunnel', onTunnel),
        // AQUECER PELA INTENÇÃO: o mestre marcou outra abertura, e a sala inteira a aquece.
        assinarAberturaPretendida(reconciliarAquecimento),
        // DOCUMENTOS: o título e o papel no chão moram na biblioteca; mudou lá, o recorte de todos sai de novo.
        // A lista vazia trocada por outra vazia (o `recarregar` fora do app) não muda recorte nenhum.
        useDocumentosStore.subscribe((agora, antes) => {
          if (agora.documentos !== antes.documentos && (agora.documentos.length > 0 || antes.documentos.length > 0)) scheduleBroadcast()
        }),
        // PREÇO DA BANCA: a mercadoria sem preço próprio vai ao jogador com o preço do Acervo de agora (lib/loja.ts).
        // Mudou um preço lá, o recorte sai de novo: senão o jogador leria o velho e a venda cobraria o novo.
        useAcervoDeItensStore.subscribe((agora, antes) => {
          if (agora.itens !== antes.itens && precosDoAcervoMudaram(antes.itens, agora.itens)) scheduleBroadcast()
        }),
        // Fase D do alcance: a mira do mestre (a store local dele) vai só como casas a quem vê a ficha;
        // as dos jogadores chegam ao chão do mapa aberto dele.
        useMiraNoMapa.subscribe((agora, antes) => {
          if (agora.local !== antes.local && session !== null) void dispatch(session.miraDoMestre(miraDaTelaNoFio(agora.local), world()))
        }),
        // L7 (MUR): a Muralha "passagem e visão" da batalha da cena aberta tapa as miras dos jogadores no chão dele também.
        ligarMirasDoMestreAoChao(() => muralhasDasZonas(deps.ponteDaBatalha?.cena(tableSceneKey(world().open))?.turnos.zonas)),
      ]
      // DOCUMENTOS: a biblioteca só era lida ao abrir a página Documentos; a sala precisa dela desde o começo (o papel no chão, a leitura).
      const biblioteca = useDocumentosStore.getState()
      if (!biblioteca.podeGravar && biblioteca.documentos.length === 0) void biblioteca.recarregar()
      stopLivenessSweep()
      livenessTimer = setInterval(sweepSilent, LIVENESS_SWEEP_MS)
      repasseDoFogo = setInterval(repassarFogo, FOGO_REPASSE_MS)
      currentRoom = room
      // SONS AO VIVO: a aba Sons passa a mandar som por esta sala (a Visão de jogador fica de fora).
      abrirSalaDosSons()
      // CUTSCENE EM VÍDEO: a página Cutscenes toca por esta sala; a Visão de jogador se registra no lugar do teste.
      if (lugarDaCutscene === 'teste' || deps.redeDosSons !== false) tirarRegistroDaCutscene = registrarRedeDaCutscene(redeDaCutsceneDestaPonte, lugarDaCutscene)
      notifyPlayersIfChanged()
      // A conversa guardada já está na tela do mestre ao abrir, sem contar como nova
      // (sem ela, a tela já está vazia: fechar a sala a esvaziou).
      if (restoreChat !== undefined && (restoreChat.global.length > 0 || restoreChat.scenes.length > 0)) notifyMasterChat()
      return room
    } catch (error) {
      removeListeners()
      stopLivenessSweep()
      session = null
      reportError('Não foi possível abrir a mesa online', error)
      throw error
    }
  }

  return {
    ...redeDosSonsDestaPonte,

    start(options = {}) {
      if (currentRoom !== null) return Promise.resolve(currentRoom)
      // Duplo clique: o segundo start recebe a mesma promise, sem segunda sala.
      if (pendingStart !== null) return pendingStart
      const started = openRoom(options)
      pendingStart = started
      const clear = () => {
        if (pendingStart === started) pendingStart = null
      }
      started.then(clear, clear)
      return started
    },

    async stop() {
      if (pendingStart !== null) {
        try {
          await pendingStart
        } catch {
          // A falha do start já virou toast lá; aqui só importa que ele terminou.
        }
      }
      // Snapshot pendente sai antes: não pode chegar ao jogador depois do aviso.
      cancelPendingBroadcast()
      // Com a sessão ainda viva: depois dela não há de onde ler o explorado.
      flushExplorationSave()
      flushMyNotesSave()
      for (const timer of peekTimers) clearTimeout(timer)
      peekTimers.clear()
      // Sala fechada leva os empréstimos junto (a sessão morre): nada de despertador órfão.
      clearLoanTimer()
      resetLaser()
      // A sala fecha com as esperas dentro: nenhum prazo acorda depois.
      clearWaitTimer()
      // SONS AO VIVO: antes da espera abaixo — nela a sessão ainda vive, e um loop mandado ali
      // sairia depois do `room.closed` (eterno no jogador). O jogador para os dele ao ler `room.closed` (F5).
      limparSons()
      cancelarLargadas()
      // Avisa antes de derrubar: sem `room.closed` o jogador veria queda de rede,
      // não "O mestre encerrou a sala".
      if (session) await dispatch(session.closeRoom())
      removeListeners()
      stopLivenessSweep()
      // Guardar nunca apaga ficha: fechar a sala devolve ao mapa, sem dono, o que estava guardado.
      for (const playerId of [...storedTokens.keys()]) restoreStoredOf(playerId, null)
      session = null
      // Quem aguardava sem tela não recebe `room.closed` com mapa: some junto.
      if (screens.clear()) notifyScreens()
      // Sala nova começa sem ninguém no olhar: quem já estava lá avisa de novo.
      guardSeen = new Set()
      pruneTravelToasts()
      pruneCallToasts()
      pruneReturnToasts()
      setTravelLog([])
      // Sala fechada: quem "caiu" agora é o fim da sala, não uma queda.
      resetDrops()
      // Sem sala, "entrou e está sem personagem" e "voltou" ficariam errados até o prazo deles (nº 7c (d)).
      for (const id of joinToastIds) toastSink.dismiss(id)
      joinToastIds.clear()
      waitingJoinToasts.clear()
      // Sem sala, "Desembarcar" não teria a quem mandar.
      syncCaravanToasts([])
      pruneActionToasts()
      currentRoom = null
      // O Rust derruba o túnel junto com a sala.
      resetTunnel()
      notifyPlayersIfChanged()
      notifyPinAudiencesIfChanged()
      notifyPinCluesIfChanged()
      notifySecretRevealsIfChanged()
      notifySecretChecksIfChanged()
      notifyDancaIfChanged()
      notifyFogoIfChanged()
      notifyBolhaIfChanged()
      notifyAlavancaIfChanged()
      notifyPescaIfChanged()
      notifyTiroIfChanged()
      notifyJogosDeMesaIfChanged()
      notifyPuzzlesIfChanged()
      try {
        await deps.invoke('net_stop_room')
      } catch (error) {
        reportError('Não foi possível fechar a mesa online', error)
      }
    },

    notifyMapChanged(cause = 'edit') {
      // Desfazer/refazer: a caravana se reconhece no retrato AGORA, antes que
      // uma edição seguinte (no mesmo intervalo do broadcast) seja comparada
      // com a memória de antes do Ctrl+Z.
      if (cause === 'history') followCaravans('history')
      // Cada mudança, não só a que sobra no fim do intervalo: a porta aberta e
      // fechada de novo nele desfaz o ferrolho do jogador mesmo assim.
      session?.podarFerrolhos(world)
      scheduleBroadcast()
    },

    notifyBatalhaChanged() {
      // Um snapshot que já estava na fila sai agora, com o `batalha` novo dentro.
      cancelPendingBroadcast()
      broadcastNow()
    },

    anunciarBatalha({ sceneKey, transicao, texto }) {
      const room = session
      if (room === null) return
      // LARGADA COMBINADA: com animação a tocar, o aviso leva o número do preparo e a ordem de tocar sai depois.
      const preparo = transicao === undefined ? undefined : proximoPreparo++
      // E pede a batida `cutscene.carregando`: a tela viva que ainda carrega segura a largada até o teto maior.
      const msg = lerBatalhaIniciada({ type: 'batalha.iniciada', transicao, texto, preparo, batidaMs: BATIDA_DE_CARREGANDO_MS })
      if (msg === null) return
      // Jogador da cena aberta de mapa solto não tem `sceneId`: a chave dele é a do mapa aberto.
      const aberta = tableSceneKey(world().open)
      const naCena = room
        .listPlayers(world())
        .filter((p) => p.connected && p.clientId !== null && p.status === 'playing' && (p.sceneId ?? aberta) === sceneKey)
        .flatMap((p) => (p.clientId === null ? [] : [p.clientId]))
      const telas = telasDaMesa()
      const clientIds = telas.cena === sceneKey ? [...naCena, ...telas.clientIds] : naCena
      // AQUECER PELA INTENÇÃO: quem entrar depois aquece esta abertura para a próxima batalha.
      // Quem a recebe agora para tocar já a carrega: não precisa do recado.
      if (msg.transicao !== undefined) {
        if (msg.transicao !== aberturaAvisada) avisadosDaAbertura.clear()
        ultimaAberturaAnunciada = msg.transicao
        aberturaAvisada = msg.transicao
        for (const clientId of clientIds) avisadosDaAbertura.add(clientId)
      }
      if (clientIds.length === 0) return
      void dispatch({ outbound: clientIds.map((clientId) => ({ clientId, msg })) })
      if (msg.preparo !== undefined) abrirLargadaDaAbertura(msg.preparo, clientIds)
    },

    notifyPeriodoChanged() {
      // Mesmo caminho da vez: o período e o raio da noite saem no snapshot de agora (uma mensagem por jogador).
      cancelPendingBroadcast()
      broadcastNow()
    },

    ...criarMetodosDasRevelacoesNaPonte({
      lerSessao: () => session,
      lerPendingBroadcast: () => pendingBroadcast,
      heldTokenIds,
      world,
      notifyPlayersIfChanged,
      notifyPinAudiencesIfChanged,
      notifyPinCluesIfChanged,
      notifySecretRevealsIfChanged,
      dispatch,
      broadcastNow,
      scheduleBroadcast,
    }),

    ...criarMetodosDasPassagensEAvisosNaPonte({
      deps,
      lerSessao: () => session,
      lerTravelLog: () => travelLog,
      world,
      moveAndLog,
      returnAlong,
      notifyPlayersIfChanged,
      dispatch,
      disembark,
      broadcastNow,
      pruneTravelToasts,
      answerTravel,
    }),

    ...criarMetodosDaMesaNaPonte({
      deps,
      lerSessao: () => session,
      world,
      notifyMasterChat,
      persistChat,
      persistChatLine,
      notifySecretChecksIfChanged,
      dispatch,
      broadcastNow,
      showOpenTrade,
    }),

    ...criarMetodosDosMinijogosNaPonte({
      lerSessao: () => session,
      world,
      comandoDoFogo,
      comandoDaBolha,
      comandoDoTiro,
      comandoDaMesaDeJogo,
      comandoDaPesca,
      comandoDaAlavanca,
      comandoDaDanca,
      dispatch,
    }),

    ...criarMetodosDasFichasNaPonte({
      deps,
      toastSink,
      lerSessao: () => session,
      screens,
      screenWatchers,
      storedTokens,
      world,
      playerList,
      notifyPlayersIfChanged,
      notifyPinAudiencesIfChanged,
      notifyPinCluesIfChanged,
      notifySecretRevealsIfChanged,
      notifyDancaIfChanged,
      notifyPuzzlesIfChanged,
      notifyPescaIfChanged,
      notifyFogoIfChanged,
      notifyBolhaIfChanged,
      notifyTiroIfChanged,
      notifyJogosDeMesaIfChanged,
      aplicarDesfechoDaDanca,
      notifyAlavancaIfChanged,
      notifySecretChecksIfChanged,
      dispatch,
      forgetScreen,
      sendThenKick,
      broadcastNow,
      armLoanTimer,
      pruneTravelToasts,
      pruneCallToasts,
      pruneActionToasts,
      restoreStoredOf,
      pruneReturnToasts,
    }),

    room() {
      return currentRoom
    },

    startTunnel() {
      // Duplo clique: mesma promise, um túnel só.
      if (pendingTunnel !== null) return pendingTunnel
      if (currentRoom === null) {
        // Pede uma ação (abrir a sala) antes do gesto poder acontecer: aviso que
        // ensina, fica até o mestre dispensar (fronteira em `lib/erroQueEnsina.ts`).
        toastSink.push('instrucao', 'Abra a mesa online antes de torná-la pública')
        return Promise.resolve()
      }
      if (tunnelState.kind === 'ready') return Promise.resolve()
      tunnelAttemptSeq += 1
      const attempt = tunnelAttemptSeq
      activeTunnelAttempt = attempt
      // Retorno imediato ao clique; o Rust troca para "downloading" se precisar baixar.
      setTunnel({ kind: 'connecting' })
      const running = runTunnel(attempt)
      pendingTunnel = running
      void running.then(() => {
        if (pendingTunnel === running) pendingTunnel = null
      })
      return running
    },

    async stopTunnel() {
      resetTunnel()
      try {
        await deps.invoke('net_stop_tunnel')
      } catch (error) {
        reportError('Não foi possível encerrar o link público', error)
      }
    },

    tunnel() {
      return tunnelState
    },

    laserMove(x, y) {
      if (session === null || !Number.isFinite(x) || !Number.isFinite(y)) return
      // Inteiro basta para o rastro e encurta o payload que sai 20 vezes por segundo.
      const point = { x: Math.round(x), y: Math.round(y) }
      if (laserTimer === null) {
        laserSent = true
        sendLaser({ type: 'laser', points: [point] })
        armLaserTimer()
        return
      }
      // Acima do teto sai o ponto mais antigo: o jogador descartaria o lote inteiro.
      if (laserBuffer.length >= LASER_MAX_POINTS_PER_MESSAGE) laserBuffer.shift()
      laserBuffer.push(point)
      laserSent = true
    },

    laserOff() {
      if (session === null || !laserSent) return
      // O que ainda esperava a janela fica para trás: são menos de 50 ms de rastro que sumiria em 1 s.
      resetLaser()
      sendLaser({ type: 'laser', off: true })
    },
  }
}
