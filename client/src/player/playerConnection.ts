
import {
  parseSomFalhou,
} from '../net/protocol'
import { parseSomTocou } from '../net/protocoloDoSomDoLugar'
import {
  lerCutsceneCarregando,
  lerCutscenePronta,
} from '../net/protocol'
import { nomeDaRota, rodarRotaProtegida } from '../lib/fio/rotaProtegida'
// Validadores básicos num lugar só (Fase 2 da arrumação): os mesmos do `net/protocol.ts`; os nomes de antes ficam por apelido.
import { lerObjetoDoFio } from '../lib/fio/validar'
import type { PlayerState } from './conexao/estado'
import { type StorageLike, type PlayerConnectionOptions } from './conexao/opcoes'
import { criarVariaveis } from './conexao/variaveis'
import { criarDespachoDaTela } from './conexao/despachoDaTela'
import { criarAusenciaEConta } from './conexao/ausenciaEConta'
import { criarSinaisMapaETrocas } from './conexao/sinaisMapaETrocas'
import { criarConversa } from './conexao/conversa'
import { criarVideoESonsVivos } from './conexao/videoESonsVivos'
import { criarEnvios } from './conexao/envios'
import { criarMovimento } from './conexao/movimento'
import { criarTelaDoMestre } from './conexao/telaDoMestre'
import { criarSocketEVoltaDeQueda } from './conexao/socketEVoltaDeQueda'
import type { PlayerConnection } from './conexao/contrato'
import { criarPedidosDoMapa } from './conexao/pedidosDoMapa'
import { criarPedidosDeEspiarELaser } from './conexao/pedidosDeEspiarELaser'
import { criarPedidosDeItens } from './conexao/pedidosDeItens'
import { criarPedidosDeNotasEPistas } from './conexao/pedidosDeNotasEPistas'
import { criarPedidosDeConversa } from './conexao/pedidosDeConversa'
import { criarPedidosDaFichaNoMapa } from './conexao/pedidosDaFichaNoMapa'
import { criarPedidosDoPersonagem } from './conexao/pedidosDoPersonagem'
import { criarPedidosDosMinigames } from './conexao/pedidosDosMinigames'
import { criarPedidosDaBatalha } from './conexao/pedidosDaBatalha'
import { criarDespachoDosMinigames } from './conexao/despachoDosMinigames'
import { criarDespachoDosItens } from './conexao/despachoDosItens'
import { criarDespachoDaBatalha } from './conexao/despachoDaBatalha'
import { criarDespachoDaEntrada } from './conexao/despachoDaEntrada'
import { criarDespachoDosPinos } from './conexao/despachoDosPinos'
import { criarAvistamentoNaConexao } from './conexao/avistamentoNaConexao'
import { criarDespachoDoCronometro } from './conexao/despachoDoCronometro'
import { criarDespachoDoSomPelaPorta } from './conexao/despachoDoSomPelaPorta'
import { criarCanhaoNaConexao } from './conexao/canhaoNaConexao'
import { criarColheitaNaConexao } from './conexao/colheitaNaConexao'
import { criarPassagemNaConexao } from './conexao/passagemNaConexao'
import { criarPecasDeUsoNaConexao } from './conexao/pecasDeUsoNaConexao'
import { criarLojaNaConexao } from './conexao/lojaNaConexao'
import { criarVolanteNaConexao } from './conexao/volanteNaConexao'
import { criarDespachoDaVista } from './conexao/despachoDaVista'
import { criarDespachoDaMesaAoVivo } from './conexao/despachoDaMesaAoVivo'
import { criarDespachoDoFundo } from './conexao/despachoDoFundo'
import { criarDespachoDoMundo } from './conexao/despachoDoMundo'
import { criarEcoNaConexao } from './conexao/ecoNaConexao'
import { criarRaioNaConexao } from './conexao/raioNaConexao'
import { criarTremNaConexao } from './conexao/tremNaConexao'
import { criarDespachoDaCampanha } from './conexao/despachoDaCampanha'
import { criarPedidosDaCampanha } from './conexao/pedidosDaCampanha'
import { criarEnvioDeImagem } from './conexao/envioDeImagem'
import { criarFurtividadeNaConexao } from './conexao/pedidosDaFurtividade'
import { PREFIXO_DA_IMAGEM_DO_CHAT } from '../net/protocoloDaImagemDoChat'
import { criarDespachoDasNotas } from './conexao/despachoDasNotas'
import { criarDespachoDosSons } from './conexao/despachoDosSons'
import { criarDespachoDoFimDaSessao } from './conexao/despachoDoFimDaSessao'
import { criarAvisosDosPedidos } from './conexao/avisosDosPedidos'
import { criarNotasAcoesELaser } from './conexao/notasAcoesELaser'
import { criarPedidosNoAr } from './conexao/pedidosNoAr'
import { criarSegredoPassagemEViagem } from './conexao/segredoPassagemEViagem'
import { criarAvisosDoMapa } from './conexao/avisosDoMapa'
export { TABLE_SCREEN_NAME } from './conexao/opcoes'
export type { SocketLike, StorageLike, PlayerConnectionOptions } from './conexao/opcoes'
export { CONTA_STORAGE_KEY, contaLembrada, esquecerContaLembrada } from './conexao/memoriaDoAparelho'
export { hasUnreadNotes, hasChatMention, chatOf, ESPERA_DO_MAPA_DA_TRANSICAO_MAX_MS } from './conexao/ajudantesDoEstado'
export type { PlayerConnection } from './conexao/contrato'
export {
  ENVIO_DE_PERSONAGEM_PRAZO_MS,
  AJUSTE_JUNTAR_MS,
  AJUSTE_INTERVALO_MS,
  LIVRO_PRAZO_MS,
  PEDIDO_DE_BATALHA_PRAZO_MS,
  SEM_RESPOSTA_DA_MESA,
  textoDaRecusaDaBatalha,
  OBJETO_RECUSA_AVISO_MS,
  PUZZLE_RECUSA_AVISO_MS,
  DOCUMENTO_RECUSA_AVISO_MS,
} from './conexao/partesDoEstado'
export type {
  PlayerStatus,
  PlayerFloorMemory,
  PlayerFloors,
  EnvioDePersonagem,
  SalvarPersonagem,
  AjustePendente,
  LivroDoJogador,
  CutsceneVideoNoJogador,
  DocumentoAberto,
  PuzzleDoJogador,
  ObjetoDoJogador,
} from './conexao/partesDoEstado'
export type { PlayerState } from './conexao/estado'
export {
  RESUME_STORAGE_KEY,
  PING_INTERVAL_MS,
  SILENCE_DEAD_AFTER_MS,
  WAKE_PROBE_MS,
  PING_ATRASADO_MS,
  DOOR_NOTICE_TTL_MS,
  MOVE_NOTICE_TTL_MS,
  ESBARROU_TTL_MS,
  CAMINHOS_ZERADOS_TTL_MS,
  textoDoEsbarrao,
  MOVE_NOTICE_TEXT,
  VEHICLE_NOTICE_TEXT,
  DOOR_REQUEST_NOTICE_TTL_MS,
  HIDE_NOTICE_TTL_MS,
  ITEM_NOTICE_TTL_MS,
  COMPRA_NOTICE_TTL_MS,
  TRADE_CLOSED_TTL_MS,
  LEVER_NOTICE_TTL_MS,
  SECRET_CHECK_NOTICE_TTL_MS,
  TRAVEL_NOTICE_TTL_MS,
  TRAVEL_DENIED_WITH_REASON_TTL_MS,
  CALL_NOTICE_TTL_MS,
  PASSAGE_OPENED_NOTICE_TTL_MS,
  ARRIVAL_NOTICE_TTL_MS,
  FREE_PASSAGE_BEAT_MS,
  TRAVEL_PACE_MARGIN_MS,
  MOVED_NOTICE_TTL_MS,
  GATHERED_NOTICE_TTL_MS,
  travelPhaseOfSceneChange,
  RECONNECT_MAX_DELAY_MS,
  MANUAL_RECONNECT_AFTER_MS,
  RECONNECT_ATTEMPT_TIMEOUT_MS,
  TOKEN_ACTION_NOTICE_TTL_MS,
  WAIT_ENDED_NOTICE_TTL_MS,
  SHARED_ROUTE_TTL_MS,
  PEEK_NOTICE_TTL_MS,
  PEEK_WAIT_TIMEOUT_MS,
  reconnectDelayMs,
  WALK_LEG_PAUSE_MS,
} from './conexao/prazos'
export type { VehicleNotice, MoveNoticeReason, AvisoDaLava, SecretCheckNoticeKind } from './conexao/prazos'
export { LOCK_ANSWER_TIMEOUT_MS, MARK_PLACE_TIMEOUT_MS } from './conexao/avisos'
export type {
  ReconnectInfo,
  DoorNotice,
  DoorRequestPhase,
  DoorReplyNotice,
  HideNotice,
  TravelNotice,
  LockAnswerPhase,
  MarkPlace,
  MarkPlaceIntent,
  PeekState,
  PeekFailure,
  CluePeers,
  OwnWait,
  SharedRoute,
  OpenNote,
} from './conexao/avisos'
export { MAP_SHARED_NOTICE_TTL_MS } from './conexao/chatECorreio'
export type { LetterPeers, LetterSend, ChatLog, ChatUnread, ChatSend, ClueShow, MapShare } from './conexao/chatECorreio'
export type {
  RecusaDoDar,
  ItemNotice,
  TradePhase,
  TradeOfferState,
  CompraPhase,
  CompraNotice,
  CallNotice,
  LeverPhase,
  SeatClaimNotice,
} from './conexao/itensETrocas'

/**
 * Cliente WebSocket do jogador, sem React e sem DOM: o socket e o storage são
 * injetáveis para teste. O estado é imutável — cada mudança gera um objeto novo
 * e avisa os ouvintes (encaixa em `useSyncExternalStore`).
 */

export function createPlayerConnection(options: PlayerConnectionOptions): PlayerConnection {
  const { url, code, name, createSocket } = options
  const isTable = options.role === 'table'
  // A tela da mesa não tem sessão de jogador para retomar: sem storage, ela
  // nunca lê o resume de quem jogava nesta aba nem grava um por cima dele.
  const storage: StorageLike | null = isTable ? null : options.storage

  /**
   * O objeto que as fábricas de `conexao/` recebem. As variáveis da conexão são campos dele
   * (`conexao/variaveis.ts`): a closure e as fábricas leem e escrevem `ctx.<campo>`. As funções
   * entram por atalho (declaração, içada) ou por getter de uma linha (a que sai de uma fábrica
   * criada mais abaixo: o getter devolve a de agora, sem cair no TDZ).
   */
  const ctx = {
    ...criarVariaveis(options),
    isTable,
    get clearDoorNotice() { return clearDoorNotice },
    get showMoveNotice() { return showMoveNotice },
    get clearHideTimer() { return clearHideTimer },
    get showDoorRequest() { return showDoorRequest },
    get transicaoATocar() { return transicaoATocar },
    get clearTravelTimer() { return clearTravelTimer },
    get travelPaceDelay() { return travelPaceDelay },
    get sendTravel() { return sendTravel },
    get waitingPointNotice() { return waitingPointNotice },
    get showPointNotice() { return showPointNotice },
    get clearLockTimer() { return clearLockTimer },
    get clearMarkTimer() { return clearMarkTimer },
    setState,
    get enviarPuzzle() { return enviarPuzzle },
    get send() { return send },
    get sendMove() { return sendMove },
    get stopWalk() { return stopWalk },
    get startWalk() { return startWalk },
    get enviarMedida() { return enviarMedida },
    get armarMedidaTimer() { return armarMedidaTimer },
    get clearPeekTimer() { return clearPeekTimer },
    get failPeek() { return failPeek },
    get armOwnLaserTimer() { return armOwnLaserTimer },
    get resetOwnLaser() { return resetOwnLaser },
    get ehNpcNaTela() { return ehNpcNaTela },
    get pedirAoNpc() { return pedirAoNpc },
    get showItemNotice() { return showItemNotice },
    get showCompra() { return showCompra },
    get showTrade() { return showTrade },
    get forgetTrade() { return forgetTrade },
    get ownTokensNow() { return ownTokensNow },
    get clearCallTimer() { return clearCallTimer },
    get closeSecretCheckCard() { return closeSecretCheckCard },
    get clearSharedRouteTimer() { return clearSharedRouteTimer },
    get scheduleMyNotes() { return scheduleMyNotes },
    get clearTokenAction() { return clearTokenAction },
    get clearWaitEndedTimer() { return clearWaitEndedTimer },
    get forgetSceneLocals() { return forgetSceneLocals },
    get editOwnToken() { return editOwnToken },
    get comecarEnvioDePersonagem() { return comecarEnvioDePersonagem },
    get cabeNoTeto() { return cabeNoTeto },
    get envioDePersonagemNoAr() { return envioDePersonagemNoAr },
    get filaDeAjustes() { return filaDeAjustes },
    get publicarAjustes() { return publicarAjustes },
    get agendarAjustes() { return agendarAjustes },
    get clearLivroTimer() { return clearLivroTimer },
    get falharLivro() { return falharLivro },
    get enviarDanca() { return enviarDanca },
    get enviarObjeto() { return enviarObjeto },
    get enviarDocumento() { return enviarDocumento },
    get enviarJogoDeMesa() { return enviarJogoDeMesa },
    get enviarAlquimia() { return enviarAlquimia },
    get enviarCassino() { return enviarCassino },
    get enviarPesca() { return enviarPesca },
    get enviarFogo() { return enviarFogo },
    get enviarBolha() { return enviarBolha },
    get enviarAlavanca() { return enviarAlavanca },
    get enviarTiro() { return enviarTiro },
    get sendPing() { return sendPing },
    get pedirNaBatalha() { return pedirNaBatalha },
    get pedirNaBatalhaDBT() { return pedirNaBatalhaDBT },
    get chaveDoPedido() { return chaveDoPedido },
    get receberPuzzle() { return receberPuzzle },
    get receberDarDevagar() { return receberDarDevagar },
    get answerCompra() { return answerCompra },
    get receiveTrade() { return receiveTrade },
    get showLeverNotice() { return showLeverNotice },
    get lembrarAcionado() { return lembrarAcionado },
    get responderPedidoDeBatalha() { return responderPedidoDeBatalha },
    get esquecerBatalha() { return esquecerBatalha },
    get esquecerBatalhaDBT() { return esquecerBatalhaDBT },
    get receberEfeitosDBT() { return receberEfeitosDBT },
    get receberEfeitos() { return receberEfeitos },
    get soltarCutsceneVideo() { return soltarCutsceneVideo },
    get prepararCutsceneVideo() { return prepararCutsceneVideo },
    code,
    storage,
    get clearSignalTimers() { return clearSignalTimers },
    get clearMapSharedTimer() { return clearMapSharedTimer },
    get clearMoveNotice() { return clearMoveNotice },
    get clearHazardNotice() { return clearHazardNotice },
    get clearSecretCheckNotice() { return clearSecretCheckNotice },
    get dropQueuedSecretChecks() { return dropQueuedSecretChecks },
    get clearPassageOpenedTimer() { return clearPassageOpenedTimer },
    get NO_PASSAGE_WATCH() { return NO_PASSAGE_WATCH },
    get showTravelAnswer() { return showTravelAnswer },
    get clearItemTimer() { return clearItemTimer },
    get perderEnvioDePersonagem() { return perderEnvioDePersonagem },
    get perderAjustes() { return perderAjustes },
    get clearCompraTimer() { return clearCompraTimer },
    get forgetPointActions() { return forgetPointActions },
    get forgetWaitingRequests() { return forgetWaitingRequests },
    get clearLeverTimer() { return clearLeverTimer },
    get clearNoiseTimer() { return clearNoiseTimer },
    get forgetMyNotes() { return forgetMyNotes },
    get clearLaserTimer() { return clearLaserTimer },
    get clearPlayerLasers() { return clearPlayerLasers },
    get clearReconnectTimers() { return clearReconnectTimers },
    get handlePeekMessage() { return handlePeekMessage },
    get handleMapShareMessage() { return handleMapShareMessage },
    get handleRouteMessage() { return handleRouteMessage },
    get responderEnvioDePersonagem() { return responderEnvioDePersonagem },
    get responderAjuste() { return responderAjuste },
    get receberParteDoLivro() { return receberParteDoLivro },
    get handleCallState() { return handleCallState },
    get handleMyNotesMessage() { return handleMyNotesMessage },
    get handleTokenActionMessage() { return handleTokenActionMessage },
    get handleClueMessage() { return handleClueMessage },
    get handleLetterMessage() { return handleLetterMessage },
    get handleChatMessage() { return handleChatMessage },
    get addSignal() { return addSignal },
    get showDoorNotice() { return showDoorNotice },
    get showHideRejection() { return showHideRejection },
    get receiveSecretCheck() { return receiveSecretCheck },
    get settlePointAction() { return settlePointAction },
    get showNoise() { return showNoise },
    get updateLaser() { return updateLaser },
    get updatePlayerLasers() { return updatePlayerLasers },
    get guardarLoopVivo() { return guardarLoopVivo },
    get clearMyNotesTimer() { return clearMyNotesTimer },
    get stopPing() { return stopPing },
    get dropSocket() { return dropSocket },
    get handleAway() { return handleAway },
    get hasOtherRequestInFlight() { return hasOtherRequestInFlight },
    get handleAccountMessage() { return handleAccountMessage },
    get forgetHideWaiting() { return forgetHideWaiting },
    get isHidden() { return isHidden },
    name,
    options,
    get peloBilhete() { return peloBilhete },
    createSocket,
    url,
    handleMessage,
    get clearEnvioDePersonagemTimer() { return clearEnvioDePersonagemTimer },
    get walkMovedByOthers() { return walkMovedByOthers },
    get avisoDosCaminhosZerados() { return avisoDosCaminhosZerados },
    get passageWatchAfter() { return passageWatchAfter },
    get recusarTela() { return recusarTela },
    get applySnapshot() { return applySnapshot },
    get handleWaitMessage() { return handleWaitMessage },
    get showHazardNotice() { return showHazardNotice },
    get applyPatch() { return applyPatch },
    get handleAccepted() { return handleAccepted },
    get showEsbarrao() { return showEsbarrao },
    get handleRejected() { return handleRejected },
  }
  const peloBilhete: boolean = ctx.pendingBilhete !== null
  const isHidden = options.isHidden ?? (() => false)

  const { clearSignalTimers, addSignal, receberDarDevagar, ehNpcNaTela, pedirAoNpc, clearMapSharedTimer, handleMapShareMessage } = criarSinaisMapaETrocas(ctx)

  const {
    clearDoorNotice,
    showDoorNotice,
    clearMoveNotice,
    avisoDosCaminhosZerados,
    showEsbarrao,
    enviarMedida,
    armarMedidaTimer,
    showMoveNotice,
    clearHazardNotice,
    showHazardNotice,
    clearHideTimer,
    showHideRejection,
    forgetHideWaiting,
    showDoorRequest,
  } = criarAvisosDoMapa(ctx)

  const {
    clearSecretCheckNotice,
    dropQueuedSecretChecks,
    receiveSecretCheck,
    closeSecretCheckCard,
    clearPassageOpenedTimer,
    NO_PASSAGE_WATCH,
    passageWatchAfter,
    clearSharedRouteTimer,
    handleRouteMessage,
    clearPeekTimer,
    failPeek,
    handlePeekMessage,
    transicaoATocar,
    clearTravelTimer,
    travelPaceDelay,
    sendTravel,
    showTravelAnswer,
  } = criarSegredoPassagemEViagem(ctx)

  const {
    clearItemTimer,
    showItemNotice,
    clearEnvioDePersonagemTimer,
    comecarEnvioDePersonagem,
    perderEnvioDePersonagem,
    responderEnvioDePersonagem,
    cabeNoTeto,
    envioDePersonagemNoAr,
    filaDeAjustes,
    publicarAjustes,
    agendarAjustes,
    responderAjuste,
    perderAjustes,
    pedirNaBatalha,
    responderPedidoDeBatalha,
    esquecerBatalha,
    esquecerBatalhaDBT,
    pedirNaBatalhaDBT,
    receberEfeitosDBT,
    receberEfeitos,
    chaveDoPedido,
  } = criarPedidosNoAr(ctx)

  const {
    clearLivroTimer,
    falharLivro,
    receberParteDoLivro,
    clearCompraTimer,
    showCompra,
    answerCompra,
    showTrade,
    forgetTrade,
    receiveTrade,
    ownTokensNow,
    clearCallTimer,
    handleCallState,
    forgetPointActions,
    forgetWaitingRequests,
    waitingPointNotice,
    showPointNotice,
    settlePointAction,
    clearLeverTimer,
    showLeverNotice,
    lembrarAcionado,
    clearNoiseTimer,
    showNoise,
  } = criarAvisosDosPedidos(ctx)

  const {
    clearLockTimer,
    clearMarkTimer,
    scheduleMyNotes,
    forgetMyNotes,
    clearMyNotesTimer,
    handleMyNotesMessage,
    clearTokenAction,
    handleTokenActionMessage,
    clearWaitEndedTimer,
    handleWaitMessage,
    clearLaserTimer,
    updateLaser,
    clearPlayerLasers,
    updatePlayerLasers,
    armOwnLaserTimer,
    resetOwnLaser,
  } = criarNotasAcoesELaser(ctx)

  function setState(patch: Partial<PlayerState>): void {
    // Sair do jogo por qualquer caminho encerra a época da cena (ver `sceneEpoch`).
    const leftGame = ctx.state.status === 'playing' && patch.status !== undefined && patch.status !== 'playing'
    ctx.state = { ...ctx.state, ...patch }
    if (leftGame) ctx.state = { ...ctx.state, sceneEpoch: ctx.state.sceneEpoch + 1 }
    failChatLeftAlone()
    for (const listener of ctx.listeners) listener()
  }

  const { failChatLeftAlone, handleClueMessage, handleLetterMessage, handleChatMessage, hasOtherRequestInFlight } = criarConversa(ctx)

  const { clearReconnectTimers, attemptNow, abandonAttempt, stopPing, sendPing, hostSilent, probeAfterWake, sessionOver, dropSocket, open, detach, restart } = criarSocketEVoltaDeQueda(ctx)

  const { enviarDanca, enviarObjeto, enviarDocumento, enviarPuzzle, receberPuzzle, enviarJogoDeMesa, enviarAlquimia, enviarCassino, enviarPesca, enviarFogo, enviarBolha, enviarAlavanca, enviarTiro, send } = criarEnvios(ctx)

  const { soltarCutsceneVideo, prepararCutsceneVideo, guardarLoopVivo, loopNoPontoDeAgora } = criarVideoESonsVivos(ctx)

  const { sendMove, stopWalk, startWalk, walkMovedByOthers, handleRejected, handleAccepted, editOwnToken } = criarMovimento(ctx)

  const { forgetSceneLocals, applySnapshot, recusarTela, applyPatch } = criarTelaDoMestre(ctx)

  const { handleAway, handleAccountMessage } = criarAusenciaEConta(ctx)

  /** Cada mensagem do mestre roda protegida (Fase 2 da arrumação): rota que lança vira aviso, e a seguinte é tratada. */
  function handleMessage(raw: unknown): void {
    const data = lerObjetoDoFio(raw)
    if (data !== null) rodarRotaProtegida('jogador', nomeDaRota(data.type), () => despacharMensagem(data), () => undefined)
  }

  const { despacharMinigames } = criarDespachoDosMinigames(ctx)

  const { despacharItensETrocas } = criarDespachoDosItens(ctx)

  const { despacharBatalhaECutscene } = criarDespachoDaBatalha(ctx)

  const { despacharEntradaECena } = criarDespachoDaEntrada(ctx)

  const { despacharPinosEViagem } = criarDespachoDosPinos(ctx)
  const { despacharCronometro } = criarDespachoDoCronometro(ctx)
  const { despacharSomPelaPorta } = criarDespachoDoSomPelaPorta(ctx)
  const { despacharCanhao, pedidosDoCanhao } = criarCanhaoNaConexao(ctx)
  const { despacharColheita, pedidosDaColheita } = criarColheitaNaConexao(ctx)
  const { despacharPassagem, pedidosDaPassagem } = criarPassagemNaConexao(ctx)
  const { despacharPecaDeUso, pedidosDasPecasDeUso } = criarPecasDeUsoNaConexao(ctx)
  const { despacharVolante, pedidosDoVolante } = criarVolanteNaConexao(ctx)
  const { despacharLoja, pedidosDaLoja } = criarLojaNaConexao(ctx)
  const { despacharVista } = criarDespachoDaVista(ctx)
  const { despacharMesaAoVivo } = criarDespachoDaMesaAoVivo(ctx)
  const { despacharFundo } = criarDespachoDoFundo(ctx)
  const { despacharMundo } = criarDespachoDoMundo(ctx)
  const { despacharEco } = criarEcoNaConexao(ctx)
  const { despacharRaio } = criarRaioNaConexao(ctx)
  const { despacharAvistamento } = criarAvistamentoNaConexao(ctx)
  const { despacharTrem, pedidosDoTrem } = criarTremNaConexao(ctx)
  const { despacharCampanha } = criarDespachoDaCampanha(ctx)
  const { despacharImagemDoChat, ...pedidosDeImagem } = criarEnvioDeImagem(ctx)
  const { pedidosDaFurtividade, receberPedra } = criarFurtividadeNaConexao(ctx)

  const { despacharNotasEConversa } = criarDespachoDasNotas(ctx)

  const { despacharSonsEAvisos } = criarDespachoDosSons(ctx)

  const { despacharFimDaSessao } = criarDespachoDoFimDaSessao(ctx)

  function despacharMensagem(data: Record<string, unknown>): void {
    // CAMPANHA: o prefixo inteiro é de um tratador só, como na ponte do mestre.
    if (typeof data.type === 'string' && data.type.startsWith('campanha.')) {
      despacharCampanha(data)
      return
    }
    // IMAGEM DO CHAT: idem.
    if (typeof data.type === 'string' && data.type.startsWith(PREFIXO_DA_IMAGEM_DO_CHAT)) {
      despacharImagemDoChat(data)
      return
    }
    switch (data.type) {
      case 'welcome':
      case 'lobby.waiting':
      case 'scene.changed':
        despacharEntradaECena(data)
        return
      case 'pin.peek.view':
      case 'pin.peek.rejected':
      case 'pin.travel.pending':
      case 'pin.travel.denied':
      case 'pin.travel.rejected':
      case 'pin.travel.cancelled':
      case 'pin.answer.result':
      case 'mark.place.result':
      case 'pin.show':
      case 'pino.acontece':
      case 'cenario.ler':
      case 'verbetes.revelados':
      case 'scene.note':
      case 'notes.recolher':
      case 'abalo':
        despacharPinosEViagem(data)
        return
      case 'cronometro':
        despacharCronometro(data)
        return
      case 'somPelaPorta':
        despacharSomPelaPorta(data)
        return
      case 'canhao.tiro':
      case 'canhao.naMao':
      case 'canhao.nao':
      case 'canhao.foi':
      case 'canhao.largou':
      case 'canhao.resultado':
        despacharCanhao(data)
        break
      case 'colheita.vista':
      case 'colheita.recusado':
        despacharColheita(data)
        return
      case 'ficha.semMarca':
        despacharAvistamento(data)
        return
      case 'quadro.vista':
      case 'quadro.recusado':
      case 'quadro.novidade':
      case 'extintor.resposta':
      case 'detector.apitou':
        despacharPecaDeUso(data)
        return
      case 'passagem.recusado':
        despacharPassagem(data)
        return
      case 'loja.vitrine':
      case 'loja.mesa':
      case 'loja.selo':
      case 'loja.nao':
      case 'loja.fechou':
      case 'loja.leilao':
        despacharLoja(data)
        return
      case 'volante.estado':
      case 'volante.nao':
        despacharVolante(data)
        return
      case 'vista.predio':
      case 'fundo.viagem':
        despacharVista(data)
        return
      case 'tela.puxar':
      case 'sussurro.msg':
      case 'sussurro.historia':
      case 'sussurro.resultado':
      case 'sussurro.apagado':
        despacharMesaAoVivo(data)
        return
      case 'fundo.pedacos':
        despacharFundo(data)
        return
      case 'mundo.folha':
      case 'mundo.consulta':
        despacharMundo(data)
        return
      case 'eco.lugar':
        despacharEco(data)
        return
      case 'raio':
        despacharRaio(data)
        return
      case 'trem.vista':
      case 'trem.abaixo':
      case 'trem.apito':
      case 'trem.aviso':
      case 'trem.recusa':
      case 'trem.dentro':
        despacharTrem(data)
        return
      case 'furtiva.pedraFoi':
      case 'furtiva.pedraNao':
        receberPedra(data)
        return
      case 'notes.book':
      case 'notes.away':
      case 'clue.added':
      case 'clues.book':
      case 'clue.shown':
      case 'clue.peers':
      case 'clue.show.result':
      case 'letter.peers':
      case 'letter.send.result':
      case 'mynotes.book':
      case 'mynotes.rejected':
      case 'chat.history':
      case 'chat.msg':
      case 'chat.send.result':
      case 'chat.delete':
      case 'dice.rolled':
      case 'colecoes':
      case 'condicoes.criadas':
      case 'rpg.sistema':
      case 'livro.parte':
      case 'livro.recusa':
      case 'personagens':
      case 'personagem.resultado':
      case 'map.shared':
      case 'map.share.result':
      case 'map.given':
      case 'token.action.answer':
      case 'token.action.rejected':
      case 'token.action.notice':
      case 'route.shown':
      case 'route.show.result':
      case 'room.text':
      case 'scene.alarm':
      case 'scene.alarm.end':
      case 'scene.paused':
      case 'party.update':
      case 'seat.options':
      case 'seat.claim.state':
      case 'call.state':
      case 'call.reply':
        despacharNotasEConversa(data)
        return
      case 'danca.convite':
      case 'danca.estado':
      case 'danca.comecar':
      case 'danca.pausa':
      case 'danca.retoma':
      case 'danca.encerra':
      case 'danca.colegas':
      case 'danca.desfecho':
      case 'fogo.convite':
      case 'fogo.estado':
      case 'fogo.comecar':
      case 'fogo.entradas':
      case 'fogo.sair':
      case 'fogo.pausa':
      case 'fogo.retoma':
      case 'fogo.encerra':
      case 'fogo.desfecho':
      case 'fogo.recusado':
      case 'bolha.convite':
      case 'bolha.estado':
      case 'bolha.comecar':
      case 'bolha.pausa':
      case 'bolha.retoma':
      case 'bolha.encerra':
      case 'bolha.desfecho':
      case 'bolha.recusado':
      case 'alavanca.convite':
      case 'alavanca.estado':
      case 'alavanca.comecar':
      case 'alavanca.vivo':
      case 'alavanca.fim':
      case 'alavanca.encerra':
      case 'alavanca.recusado':
      case 'jogoDeMesa.mesa':
      case 'jogoDeMesa.recusado':
      case 'jogoDeMesa.convite':
      case 'jogoDeMesa.conviteFechado':
      case 'jogoDeMesa.estado':
      case 'jogoDeMesa.fim':
      case 'alquimia.mesa':
      case 'alquimia.preparo':
      case 'alquimia.frasco':
      case 'alquimia.caderno':
      case 'alquimia.recusado':
      case 'cassino.maquina':
      case 'cassino.giro':
      case 'cassino.conta':
      case 'cassino.recusado':
      case 'cassino.festa':
      case 'keno.mesa':
      case 'keno.sorteio':
      case 'bingo.mesa':
      case 'pachinko.mesa':
      case 'pachinko.trecho':
      case 'pachinko.pago':
      case 'pesca.convite':
      case 'pesca.estado':
      case 'pesca.pausa':
      case 'pesca.retoma':
      case 'pesca.encerra':
      case 'pesca.recusado':
      case 'objeto.jogo':
      case 'objeto.desfecho':
      case 'objeto.recusado':
      case 'documento.conteudo':
      case 'documento.recusado':
      case 'puzzle.vista':
      case 'puzzle.recusado':
      case 'puzzle.castigo':
      case 'puzzle.resolvido':
      case 'puzzle.fechado':
      case 'tiro.convite':
      case 'tiro.estado':
      case 'tiro.inicio':
      case 'tiro.pausa':
      case 'tiro.retoma':
      case 'tiro.encerra':
      case 'tiro.recusado':
        despacharMinigames(data)
        return
      case 'midia.chave':
      case 'som.tocar':
      case 'som.parar':
      case 'som.pararTudo':
      case 'som.volume':
      case 'som.precarregar':
      case 'secret.check':
      case 'secret.check.closed':
      case 'noise':
      case 'laser':
      case 'signal':
      case 'point.action.answer':
      case 'point.action.rejected':
      case 'destinations':
      case 'door.toggle.rejected':
      case 'door.request.rejected':
      case 'token.hide.rejected':
      case 'door.request.answer':
        despacharSonsEAvisos(data)
        return
      case 'pin.take.answer':
      case 'pin.take.rejected':
      case 'pin.buy.answer':
      case 'pin.buy.rejected':
      case 'balcao.conversa':
      case 'item.usar.result':
      case 'mochila.resultado':
      case 'troca.resultado':
      case 'troca.entregue':
      case 'dar.devagar':
      case 'item.give.rejected':
      case 'coins.give.rejected':
      case 'item.given':
      case 'trade.offer':
      case 'trade.closed':
      case 'pin.lever.answer':
      case 'pin.lever.rejected':
        despacharItensETrocas(data)
        return
      case 'snapshot':
      case 'delta':
      case 'wait.state':
      case 'wait.ended':
      case 'hazard.entered':
      case 'patch':
      case 'token.move.accepted':
      case 'token.move.rejected':
        despacharTelaEMovimento(data)
        return
      case 'batalha.iniciada':
      case 'cutscene.aquecer':
      case 'cutscene.video.preparar':
      case 'cutscene.video.tocar':
      case 'cutscene.video.parar':
      case 'cutscene.tocar':
      case 'batalha.estado':
      case 'batalha.aliados':
      case 'batalha.resultado':
      case 'batalha.efeitos':
      case 'batalha.miraNaMesa':
      case 'batalhaDBT.estado':
      case 'batalhaDBT.aliados':
      case 'batalhaDBT.resultado':
      case 'batalhaDBT.efeitos':
        despacharBatalhaECutscene(data)
        return
      case 'vehicle.rejected':
      case 'away':
      case 'kicked':
      case 'room.closed':
      case 'session.replaced':
      case 'account.device':
      case 'account.refused':
      case 'error':
        despacharFimDaSessao(data)
        return
      default:
        return
    }
  }

  const { despacharTelaEMovimento } = criarDespachoDaTela(ctx)

  open()

  return {
    getState: () => ctx.state,
    subscribe(listener) {
      ctx.listeners.add(listener)
      return () => ctx.listeners.delete(listener)
    },
    ouvirSons(listener) {
      ctx.ouvintesDosSons.add(listener)
      // Os loops que já tocam na mesa chegam agora, no ponto de agora: o mestre não os reenvia.
      for (const vivo of ctx.loopsVivos.values()) listener(loopNoPontoDeAgora(vivo))
      return () => {
        ctx.ouvintesDosSons.delete(listener)
      }
    },
    chaveDaMidia: () => ctx.chaveDaMidia,
    informarSomFalhou(instancia, motivo) {
      // A mesma conferência do host antes de sair: o que ele ignoraria não gasta a cota do servidor.
      const conferida = parseSomFalhou({ type: 'som.falhou', instancia, motivo })
      return conferida !== null && send(conferida)
    },
    informarSomTocou(instancia) {
      const conferida = parseSomTocou({ type: 'som.tocou', instancia })
      return conferida !== null && send(conferida)
    },
    informarCutscenePronta(preparo) {
      const conferida = lerCutscenePronta({ type: 'cutscene.pronta', preparo })
      return conferida !== null && send(conferida)
    },
    terminarCutsceneVideo(exibicao) {
      if (ctx.state.cutsceneVideo?.exibicao !== exibicao) return
      send({ type: 'cutscene.video.fim', exibicao })
      soltarCutsceneVideo()
    },
    falharCutsceneVideo(exibicao) {
      const atual = ctx.state.cutsceneVideo
      if (atual?.exibicao !== exibicao) return
      // A mensagem que o mestre já entende: a tela vira "não chegou" no painel. Não é o `fim`: nada tocou aqui.
      send({ type: 'cutscene.video.progresso', exibicao, pct: atual.pct, falhou: true })
      soltarCutsceneVideo()
    },
    informarCutsceneCarregando(preparo) {
      const conferida = lerCutsceneCarregando({ type: 'cutscene.carregando', preparo })
      return conferida !== null && send(conferida)
    },
    ...criarPedidosDoMapa(ctx),

    ...criarPedidosDeEspiarELaser(ctx),

    ...criarPedidosDeItens(ctx),

    ...criarPedidosDeNotasEPistas(ctx),

    ...criarPedidosDeConversa(ctx),

    ...criarPedidosDosMinigames(ctx),

    ...criarPedidosDaFichaNoMapa(ctx),

    ...criarPedidosDoPersonagem(ctx),
    ...criarPedidosDaBatalha(ctx),
    ...criarPedidosDaCampanha(ctx),
    ...pedidosDeImagem,
    ...pedidosDaFurtividade,
    ...pedidosDoCanhao,
    ...pedidosDaColheita,
    ...pedidosDaPassagem,
    ...pedidosDasPecasDeUso,
    ...pedidosDoVolante,
    ...pedidosDaLoja,
    ...pedidosDoTrem,
    reconnect: restart,
    wake() {
      if (ctx.state.reconnecting !== undefined) {
        // Tentativa no ar tem o prazo dela; duas de uma vez só brigariam pelo socket.
        if (ctx.socket === null) attemptNow()
        return
      }
      if (sessionOver() || ctx.socket === null) return
      // A tela ficou apagada e os timers nem rodaram (ou rodaram de minuto em
      // minuto): o socket pode estar morto sem saber, ou vivo. Mudo há mais que
      // o prazo = confirma com um ping curto, e sem resposta a volta tenta já —
      // a pessoa está olhando. Senão, um ping agora confirma mais cedo.
      if (hostSilent()) {
        probeAfterWake()
        return
      }
      sendPing()
    },
    retryNow() {
      if (ctx.state.reconnecting === undefined) return
      abandonAttempt()
      attemptNow()
    },
    setAway(away) {
      if (away) {
        if (ctx.state.status !== 'playing' || !send({ type: 'away', away: true })) return false
        // O gesto do laser morre aqui: quem saiu não aponta nada.
        resetOwnLaser()
        setState({ away: true })
        return true
      }
      if (ctx.state.away !== true) return false
      if (send({ type: 'away', away: false })) {
        setState({ away: undefined })
        return true
      }
      // O socket caiu durante a ausência: religa, e a volta sai quando o mestre responder.
      ctx.wantsBack = true
      restart()
      return true
    },
    close: detach,
  }
}
