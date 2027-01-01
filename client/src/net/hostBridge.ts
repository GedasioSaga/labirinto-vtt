import { isTauri } from '@tauri-apps/api/core'
import { criarApelidosDoVulto } from './apelidosDoVulto'
import { PILHA_DO_EDITOR, type ToastSink } from './avisosDaPonte'
import type { StoredToken } from '../lib/storedTokens'
import { useLivroDaMesaStore } from '../stores/livroDaMesaStore'
import { CHEGADA_TOAST_MS, createArrivalAnnouncer } from './avisoDeChegada'
import {
  singleSceneWorld,
  type HeldTokens,
  type HostResult,
  type HostSession,
  type HostWorld,
  type PlayerInfo,
} from './hostSession'
import type { LugarDaCutscene } from './redeDaCutscene'
import { createPlayerScreens } from './playerScreens'
import type { HostBridge, HostBridgeDeps, RoomInfo } from './ponte/tiposDaPonte'
import { errorText } from './ponte/textosDaPonte'
import { PLAYER_JOINED_TOAST_MS, TRAVEL_DENY_RECENTS_MAX } from './ponte/limitesDaPonte'
import { criarMinijogosNaPonte } from './ponte/minijogosNaPonte'
import { criarDesafiosNaPonte } from './ponte/desafiosNaPonte'
import { criarSonsAoVivoNaPonte } from './ponte/sonsAoVivoNaPonte'
import { criarCronometroNaPonte } from './ponte/cronometroNaPonte'
import { criarSomPelaPortaNaPonte } from './ponte/somPelaPortaNaPonte'
import { criarDesenhosNaPonte } from './ponte/desenhosNaPonte'
import { criarCampanhaNaPonte } from './ponte/campanhaNaPonte'
import { criarCutsceneEmVideoNaPonte } from './ponte/cutsceneEmVideoNaPonte'
import { criarImagemDoChatNaPonte } from './ponte/imagemDoChatNaPonte'
import { criarGravacoesNaPonte } from './ponte/gravacoesNaPonte'
import { criarItensETrocasNaPonte } from './ponte/itensETrocasNaPonte'
import { criarPortasEEsconderijosNaPonte } from './ponte/portasEEsconderijosNaPonte'
import { criarMundoQueMudaNaPonte } from './ponte/mundoQueMudaNaPonte'
import { criarAutomacaoNaPonte } from './ponte/automacaoNaPonte'
import { criarEcoNaPonte } from './ponte/ecoNaPonte'
import { criarTremNaPonte } from './ponte/tremNaPonte'
import { criarChamadasEAcoesNaPonte } from './ponte/chamadasEAcoesNaPonte'
import { criarPassagensNaPonte } from './ponte/passagensNaPonte'
import { criarVolanteNaPonte } from './ponte/volanteNaPonte'
import { criarVoltasEAvisosNaPonte } from './ponte/voltasEAvisosNaPonte'
import { criarMensagensNaPonte } from './ponte/mensagensNaPonte'
import { criarEntradasEQuedasNaPonte } from './ponte/entradasEQuedasNaPonte'
import { criarTunelELaserNaPonte } from './ponte/tunelELaserNaPonte'
import { criarPaineisDoMestreNaPonte } from './ponte/paineisDoMestreNaPonte'
import { criarCaravanasEVigiasNaPonte } from './ponte/caravanasEVigiasNaPonte'
import { criarDifusaoNaPonte } from './ponte/difusaoNaPonte'
import { criarCasasNaPonte } from './ponte/casasNaPonte'
import { criarVigiaDasConexoesNaPonte } from './ponte/vigiaDasConexoesNaPonte'
import { criarChatSalvoNaPonte } from './ponte/chatSalvoNaPonte'
import { criarAberturaDaSalaNaPonte } from './ponte/aberturaDaSalaNaPonte'
import { criarLargadaNaPonte } from './ponte/largadaNaPonte'
import { criarFaxinaDosPedidosNaPonte } from './ponte/faxinaDosPedidosNaPonte'
import { criarSaidaNaPonte } from './ponte/saidaNaPonte'
import { criarDiarioDeViagensNaPonte } from './ponte/diarioDeViagensNaPonte'
import { criarMetodosDasRevelacoesNaPonte } from './ponte/metodosDasRevelacoesNaPonte'
import { criarMetodosDasPassagensEAvisosNaPonte } from './ponte/metodosDasPassagensEAvisosNaPonte'
import { criarMetodosDaMesaNaPonte } from './ponte/metodosDaMesaNaPonte'
import { criarMetodosDosMinijogosNaPonte } from './ponte/metodosDosMinijogosNaPonte'
import { criarLojaNaPonte } from './ponte/lojaNaPonte'
import { criarPinosNaPonte } from './ponte/pinosNaPonte'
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
  let pendingStart: Promise<RoomInfo> | null = null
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
  /** Linha de cada chamado aberto na caixa "Chamados": `callId` -> id do toast. */
  const callToasts = new Map<string, string>()
  /** Linha da Caixa de cada ação no ponto ainda sem resposta: `requestId` -> id do toast. */
  const pointActionToasts = new Map<string, string>()
  /** Linha da Caixa de cada pedido de ficha de quem chegou: `requestId` -> id do toast. */
  const seatClaimToasts = new Map<string, string>()
  /** Hora (relógio do mestre) da última mensagem de cada conexão: `clientId` -> ms. Nunca sai pela rede. */
  const lastHeard = new Map<string, number>()
  /** Conexões cuja aba está em segundo plano (último ping com `away: true`). Nunca sai pela rede. */
  const awayClients = new Set<string>()
  /** Conexões cuja página está ligando o motor de um minigame (último ping com `motor: true`). Nunca sai pela rede. */
  const motorLigando = new Set<string>()
  /** PACOTE COMPRIMIDO: conexões que declararam `accept: ['gzip']` no `join`. Nunca sai pela rede. */
  const gzipClients = new Set<string>()
  let tirarRegistroDaCutscene: (() => void) | null = null
  /** MODO TREINO: a ponte da Visão de jogador escreve a exibição à parte e não marca a cutscene como exibida. */
  const lugarDaCutscene: LugarDaCutscene = deps.lugarDaCutscene ?? 'sala'
  /** CONTAS: conexões com a entrada com conta sendo conferida — uma por conexão. Sai ao cair. */
  const accountJoinsInFlight = new Set<string>()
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

  const { setTravelLog, moveAndLog, returnAlong, lerTravelLog } = criarDiarioDeViagensNaPonte({
    deps,
    now,
    lerSessao: () => session,
    world,
    // A passagem, a faxina, os painéis, o envio e o broadcast nascem depois no `createHostBridge`: entram por uma seta.
    applyTransferAlong: (transfer) => applyTransferAlong(transfer),
    pruneTravelToasts: () => pruneTravelToasts(),
    notifyPlayersIfChanged: () => notifyPlayersIfChanged(),
    dispatch: (result) => dispatch(result),
    broadcastNow: (partes) => broadcastNow(partes),
  })

  const { onTunnel, resetLaser, resetTunnel, metodosDoTunelEDoLaser } = criarTunelELaserNaPonte({
    deps,
    toastSink,
    reportError,
    lerSessao: () => session,
    lerSalaAtual: () => currentRoom,
    world,
    // `dispatch` nasce depois no `createHostBridge`: entra por uma seta.
    dispatch: (result) => dispatch(result),
  })

  const { scheduleExplorationSave, flushExplorationSave, scheduleMyNotesSave, flushMyNotesSave, saveTableNow } = criarGravacoesNaPonte({
    deps,
    lerSessao: () => session,
    lerSalaAtual: () => currentRoom,
    heldTokenIds,
  })

  const {
    notifyPlayersIfChanged,
    notifyPinCluesIfChanged,
    sendPartyIfChanged,
    notifyPinAudiencesIfChanged,
    notifySecretChecksIfChanged,
    notifySecretRevealsIfChanged,
    playerList,
  } = criarPaineisDoMestreNaPonte({
    // dispatch, os reconciliar* e o registrarNomesVistos nascem depois no `createHostBridge`: entram por uma seta.
    deps,
    pruneWaitingJoinToasts,
    lerSessao: () => session,
    storedTokens,
    world,
    saveTableNow,
    scheduleExplorationSave,
    dispatch: (result) => dispatch(result),
    reconciliarSons: () => reconciliarSons(),
    reconciliarAquecimento: () => reconciliarAquecimento(),
    reconciliarCutsceneDeVideo: () => reconciliarCutsceneDeVideo(),
    registrarNomesVistos: (nomes) => registrarNomesVistos(nomes),
    atualizarVolante: () => { atualizarVolante(); acertarLojas() },
  })

  const { notifyMasterChat, persistChat, persistChatLine, loadSavedChat, zerarAvisoDoChat } = criarChatSalvoNaPonte({
    deps,
    toastSink,
    lerSessao: () => session,
    world,
  })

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
    entregarPremioDaDanca,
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
    completeItems: (result, change) => completeItems(result, change), saveTableNow,
  })
  const { gravarDesafio, aplicarObjetoAberto, aplicarPuzzle, aplicarDocumento } = criarDesafiosNaPonte({ deps, toastSink, broadcastNow: () => broadcastNow() })

  // O VULTO COM ID PRÓPRIO: a mesma lista na saída (`saidaNaPonte.ts`) e na entrada (`mensagensNaPonte.ts`).
  const apelidos = criarApelidosDoVulto()
  const { dispatch, forgetScreen } = criarSaidaNaPonte({
    apelidos,
    deps,
    isTauri,
    lerSessao: () => session,
    screens,
    notifyScreens,
    gzipClients,
    notifyPinCluesIfChanged,
    notifyPlayersIfChanged: () => notifyPlayersIfChanged(),
    completarTelas: () => completarTelas(),
    reportError,
  })

  const { largadasEmCurso, telasDaMesa, tirarDasLargadas, reconciliarAquecimento, cancelarLargadas, metodosDaLargada } = criarLargadaNaPonte({
    lerSessao: () => session,
    world,
    lastHeard,
    awayClients,
    dispatch,
    // O vídeo da cutscene nasce depois no `createHostBridge`: entra por uma seta.
    tirarDaExibicaoDeVideo: (clientId) => tirarDaExibicaoDeVideo(clientId),
    encerrarExibicaoDeVideo: () => encerrarExibicaoDeVideo(),
  })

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

  // CRONÔMETRO: a lista do mestre a quem a vê (só liga o relógio com cronômetro na lista).
  const { esquecerCronometros, avisarCronometros } = criarCronometroNaPonte({ lerSessao: () => session, world, now, dispatch, reportError, lerCronometros: deps.getCronometros })
  // SOM PELA PORTA: o som das salas a cada jogadora, depois de cada mudança no mapa (só liga o relógio com sala com som).
  const { esquecerSomPelaPorta } = criarSomPelaPortaNaPonte({ lerSessao: () => session, world, dispatch, reportError })
  // IMAGEM DE FUNDO e MAPA DO MUNDO: só o que cada jogadora já conhece.
  const { esquecerDesenhos } = criarDesenhosNaPonte({ lerSessao: () => session, world, dispatch, reportError, deTeste: deps.redeDosSons === false })
  // CAMPANHA: a página mostrada, as cartas e a data. A ponte da Visão de jogador não se registra, como nos sons.
  const { receberDaCampanha, esquecerCampanha } = criarCampanhaNaPonte({
    lerSessao: () => session,
    world,
    now,
    dispatch,
    reportError,
    registrar: deps.redeDosSons !== false,
    pedirCartas: deps.pedirCartas,
  })
  // IMAGEM DO CHAT: os pedaços do jogador até virarem imagem, e a do mestre.
  const { receberImagemDoChat, mandarImagemDoMestre, soltarImagem, comecarImagens, esquecerImagens } = criarImagemDoChatNaPonte({
    imagens: deps.imagensDoChat,
    lerSessao: () => session,
    world,
    now,
    dispatch,
    persistChatLine,
    notifyMasterChat,
    reportError,
  })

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

  const { announceGuardSightings, followCaravans, syncCaravanToasts, disembark, esquecerVigiasVistos } = criarCaravanasEVigiasNaPonte({
    deps,
    toastSink,
    lerSessao: () => session,
    world,
    // `applyTransferAlong` e `broadcastNow` nascem depois no `createHostBridge`: entram por uma seta.
    applyTransferAlong: (transfer) => applyTransferAlong(transfer),
    announceArrival,
    notifyPlayersIfChanged,
    dispatch,
    broadcastNow: (partes) => broadcastNow(partes),
  })

  // AS CASAS DA CIDADE (P31): a batida na porta vira aviso, e a casa vista por dentro fica marcada (ponte/casasNaPonte.ts).
  const { avisarBatida, marcarCasasVistas } = criarCasasNaPonte({ casas: deps.casas, toastSink, lerSessao: () => session })

  const {
    cancelPendingBroadcast,
    broadcastNow,
    onWaitsChanged,
    clearWaitTimer,
    scheduleBroadcast,
    clearLoanTimer,
    armLoanTimer,
    lerPendingBroadcast,
    difundirDepoisDoTique, difundirQuemFoiLevado, completarTelas,
  } = criarDifusaoNaPonte({
    deps,
    toastSink,
    lerSessao: () => session,
    world,
    clock,
    dispatch,
    followCaravans,
    announceGuardSightings,
    reconciliarSons,
    // `pruneTravelToasts` nasce depois no `createHostBridge`: entra por uma seta.
    pruneTravelToasts: () => pruneTravelToasts(),
    notifyPlayersIfChanged,
    sendPartyIfChanged,
    scheduleExplorationSave,
    notifyPuzzlesIfChanged,
    notifyJogosDeMesaIfChanged,
    acertarVolante: () => acertarPedidos(),
    marcarCasasVistas,
  })

  /** A TV entrou: sem cena escolhida ela fica esperando, e o aviso diz onde escolher. */
  const announceTable = () => {
    if (session?.tableScene() !== null) {
      pushJoinToast('A tela da mesa conectou.')
      return
    }
    pushJoinToast('A tela da mesa conectou. Escolha a cena dela na página Mesa, em Tela da mesa.', {
      chave: 'tela-da-mesa-sem-cena',
      actions: [{ label: 'Ir para Mesa', run: () => useLivroDaMesaStore.getState().levarAPagina('mesa') }],
    })
  }

  const {
    registrarNomesVistos,
    announceReturn,
    announceJoin,
    announceAccountJoin,
    announceNamedJoin,
    announceUndelivered,
    announceReclaim,
    scheduleDropAnnounce,
    resetDrops,
  } = criarEntradasEQuedasNaPonte({
    deps,
    isTauri,
    now,
    toastSink,
    pushJoinToast,
    waitingJoinToasts,
    lerSessao: () => session,
    world,
    notifyPlayersIfChanged,
    dispatch,
    broadcastNow,
    scheduleMyNotesSave,
  })

  const { pruneTravelToasts } = criarFaxinaDosPedidosNaPonte({
    toastSink,
    lerSessao: () => session,
    travelToasts,
    heldToasts,
    letterToasts,
    doorRequestToasts,
    hideToasts,
    itemToasts,
    purchaseToasts,
    tradeToasts,
    pointActionToasts,
    seatClaimToasts,
    releaseCabine,
  })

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

  // O ECO DO MECANISMO: quem viu e quem ouviu a coisa pesada que a alavanca moveu, nos três caminhos que a movem.
  const ecoDaPonte = criarEcoNaPonte({ deps, toastSink, lerSessao: () => session, world, dispatch })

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
    prepararEco: ecoDaPonte.preparar,
  })

  // O MUNDO QUE MUDA (ideia 8): o gatilho acionado vira pedido ao mestre (ou muda na hora), pela store do app.
  const { pedirMudancaDoMundo } = criarMundoQueMudaNaPonte({ deps, toastSink, lerSessao: () => session, broadcastNow, notifyPlayersIfChanged, world, dispatch, ecoDaPonte })
  // A AUTOMAÇÃO DOS ACIONÁVEIS (fatia e): o toque do jogador roda a lista (ou pede o Deixar), pela store do app.
  const { pedirAutomacao, entregar, fichasDosJogadores } = criarAutomacaoNaPonte({ deps, toastSink, lerSessao: () => session, broadcastNow, notifyPlayersIfChanged, world, dispatch, tocarSom: redeDosSonsDestaPonte.tocarSomAoVivo, avisarCronometros, ecoDaPonte })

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
  const { acertarLojas, metodosDaLoja } = criarLojaNaPonte({ deps, toastSink, lerSessao: () => session, world, clock, dispatch, completeItems })
  const { acertarPinos, rodarPinos, metodosDosPinos } = criarPinosNaPonte({ deps, toastSink, lerSessao: () => session, world, clock, dispatch, broadcastNow, entregar, fichasDosJogadores, tocarSom: redeDosSonsDestaPonte.tocarSomAoVivo })
  /** O lugar pedido no volante e a oferta feita na loja, que esperam o mestre na Caixa, e o que o passo fez nos pinos. */
  const acertarPedidos = (): void => {
    acertarVolante()
    acertarLojas()
    acertarPinos()
  }
  const { concluirVolante, acertarVolante, atualizarVolante, esquecerVolante } = criarVolanteNaPonte({
    deps, toastSink, lerSessao: () => session, world, clock, dispatch, broadcastNow, applyTransferAlong, pruneTravelToasts, notifyPlayersIfChanged,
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
    apelidos,
    deps,
    now,
    toastSink,
    lerSessao: () => session,
    lerSalaAtual: () => currentRoom,
    lastHeard,
    awayClients,
    motorLigando,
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
    entregarPremioDaDanca,
    aplicarDesfechoDaDanca,
    notifyAlavancaIfChanged,
    gravarDesafio,
    aplicarObjetoAberto,
    aplicarPuzzle,
    aplicarDocumento,
    notifySecretChecksIfChanged,
    dispatch,
    receberFalhaDeSom,
    receberDoVideo,
    receberDaCampanha,
    receberImagemDoChat,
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
    pedirMudancaDoMundo,
    pedirAutomacao, rodarPinos,
    ecoDaPonte,
    announceTranca,
    announceDoacao,
    askBarDispute,
    askDoor,
    avisarBatida,
    askHide,
    announceCall,
    pruneCallToasts,
    askPointAction,
    askAction,
    askLetter,
    completeTransfer,
    concluirVolante,
    acertarVolante: acertarPedidos,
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

  const { onPeer, stopLivenessSweep, ligarVarredura } = criarVigiaDasConexoesNaPonte({
    deps,
    now,
    lerSessao: () => session,
    accountJoinsInFlight,
    lastHeard,
    awayClients,
    motorLigando,
    toastSink,
    gzipClients,
    esquecerConexaoDosSons,
    tirarDasLargadas,
    dispatch,
    entregarPremioDaDanca,
    aplicarDesfechoDaDanca,
    notifyDancaIfChanged,
    notifyFogoIfChanged,
    notifyBolhaIfChanged,
    notifyAlavancaIfChanged,
    notifyPescaIfChanged,
    notifyTiroIfChanged,
    notifyJogosDeMesaIfChanged,
    notifyPuzzlesIfChanged,
    forgetScreen,
    scheduleDropAnnounce,
    pruneTravelToasts,
    pruneCallToasts,
    pruneReturnToasts,
    pruneActionToasts,
    notifyPlayersIfChanged,
    repassarFogo,
    pararRepasseDaAlavanca,
  })

  const { removeListeners, openRoom } = criarAberturaDaSalaNaPonte({
    deps,
    toastSink,
    reportError,
    lerSessao: () => session,
    definirSessao: (sessao) => {
      session = sessao
    },
    definirSalaAtual: (sala) => {
      currentRoom = sala
    },
    lugarDaCutscene,
    redeDaCutsceneDestaPonte,
    definirTirarRegistroDaCutscene: (tirar) => {
      tirarRegistroDaCutscene = tirar
    },
    world,
    loadSavedChat,
    zerarAvisoDoChat,
    setTravelLog,
    onMessage,
    onPeer,
    onTunnel,
    reconciliarAquecimento,
    scheduleBroadcast,
    dispatch,
    stopLivenessSweep,
    ligarVarredura,
    abrirSalaDosSons,
    comecarImagens,
    notifyPlayersIfChanged,
    notifyMasterChat,
  })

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
      esquecerCronometros()
      esquecerSomPelaPorta()
      esquecerDesenhos()
      esquecerCampanha()
      esquecerImagens()
      esquecerVolante()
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
      apelidos.esquecerTodos()
      // Sala nova começa sem ninguém no olhar: quem já estava lá avisa de novo.
      esquecerVigiasVistos()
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

    soltarEco(pedido) {
      const eco = ecoDaPonte.preparar(pedido)
      cancelPendingBroadcast()
      broadcastNow()
      eco.soltar()
    },

    ...metodosDaLargada,

    ...criarTremNaPonte({ lerSessao: () => session, world, dispatch, difundirQuemFoiLevado }),

    notifyVidaChanged() {
      // O tique da vida (`stores/vidaStore.ts`): a vida sai logo depois do tique, e o próximo só arma depois dele.
      difundirDepoisDoTique()
    },

    notifyPeriodoChanged() {
      // Mesmo caminho da vez: o período e o raio da noite saem no snapshot de agora (uma mensagem por jogador).
      cancelPendingBroadcast()
      broadcastNow()
    },

    ...criarMetodosDasRevelacoesNaPonte({
      lerSessao: () => session,
      lerPendingBroadcast,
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
      lerTravelLog,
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
      soltarImagem,
    }),
    mandarImagemDoMestre,

    ...metodosDaLoja, ...metodosDosPinos,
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
      entregarPremioDaDanca,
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

    ...metodosDoTunelEDoLaser,
  }
}
