/** O socket do jogador: abrir, entrar (`join`), o ping, o silêncio do host, a queda e a volta sozinha, largar e recomeçar. Saiu da closure de `createPlayerConnection`. */
import { MANUAL_RECONNECT_AFTER_MS, reconnectDelayMs, RECONNECT_ATTEMPT_TIMEOUT_MS, SILENCE_DEAD_AFTER_MS, PRIMEIRA_TELA_PRAZO_MS, PING_ATRASADO_MS, MOTOR_SILENCIO_MS, TIQUES_ATE_O_MOTOR_SOSSEGAR, WAKE_PROBE_MS, CONNECTION_LOST, PING_INTERVAL_MS, NO_ROUTE } from './prazos'
import type { JoinMessage, PlayerMessage, SomFalhouMessage, CutsceneProntaMessage, CutsceneCarregandoMessage, CutsceneVideoDoJogador } from '../../net/protocol'
import { readAparelho, readResume } from './memoriaDoAparelho'
import { tableJoin, type PlayerConnectionOptions, type StorageLike } from './opcoes'
import { ACEITA_GZIP, criarEntradaEmOrdem } from '../../net/pacoteComprimido'
import { lerObjetoDoFio } from '../../lib/fio/validar'
import { lerNumeroDoPing } from '../../net/protocoloDoPing'
import { IDS_DOS_JOGOS } from '../../net/protocoloDoJogoDeMesa'
import { criarMedidorDoPing } from './medidorDoPing'
import type { PlayerState } from './estado'
import type { MochilaPlayerMessage } from '../../net/protocoloDaMochila'
import type { TrocaPlayerMessage } from '../../net/protocoloDaTroca'
import type { criarSegredoPassagemEViagem } from './segredoPassagemEViagem'
import type { criarAvisosDoMapa } from './avisosDoMapa'
import type { criarPedidosNoAr } from './pedidosNoAr'
import type { criarNotasAcoesELaser } from './notasAcoesELaser'
import type { criarAvisosDosPedidos } from './avisosDosPedidos'
import type { VariaveisDaConexao } from './variaveis'

/**
 * O que o mestre só manda quando está ACESO. A conexão nova é, para ele, uma tela limpa: o que acabou enquanto a página
 * estava fora ele nunca diz, e o que ainda vale ele manda de novo logo atrás do mapa.
 */
const NADA_ACESO: Partial<PlayerState> = {
  alarm: undefined,
  paused: undefined,
  pausaDoCronometro: undefined,
  cronometros: undefined,
  somPelaPorta: undefined,
  vistaDoPredio: undefined,
  viagem: undefined,
  fundo: undefined,
  folhaDoMundo: undefined,
  mundosParaConsultar: undefined,
  destinations: undefined,
  wait: undefined,
  laser: undefined,
  playerLasers: undefined,
  secretCheck: undefined,
  // O mestre larga o canhão de quem cai: na volta ela o pega de novo.
  canhao: undefined,
  volante: undefined,
  trens: undefined,
  trensDeBaixo: undefined,
  noMetro: undefined,
  avisoDoTrem: undefined,
  cadernoDeAlquimia: undefined,
  // A frase do Narrador que ela perdeu, ou que esperava a vez, está no chat: não sobe frase velha.
  narracoes: undefined,
  // A imagem que o mestre mostrou também: está no chat, e na volta não pula de novo.
  imagensMostradas: undefined,
}

/** O `pong` cabe nisto com folga: mensagem maior é outra coisa, e o mapa não é lido duas vezes. */
const PONG_MAX_CARACTERES = 64

/** O `pong` cru do fio; outra mensagem = `null`. */
function lerPong(data: unknown): Record<string, unknown> | null {
  if (typeof data !== 'string' || data.length > PONG_MAX_CARACTERES) return null
  const msg = lerObjetoDoFio(data)
  return msg?.type === 'pong' ? msg : null
}

/** O que criarSocketEVoltaDeQueda usa da conexão do jogador (a closure de `createPlayerConnection`). */
export interface ContextoDoSocket extends Pick<VariaveisDaConexao, 'attemptTimer' | 'retryTimer' | 'manualTimer' | 'pending' | 'state' | 'socket' | 'wakeProbeTimer' | 'pingTimer' | 'motorLigando' | 'tiquesAteSossegar' | 'lastHeardAt' | 'watchingSince' | 'ultimoTiqueDoPing' | 'medidaEnviada' | 'loopsVivos' | 'chaveDaMidia' | 'pendingBilhete' | 'pendingPin' | 'received' | 'myNotesDirty' | 'numeroDoPing' | 'notasNoAr' | 'notasDaEntradaPorLer'> {
  readonly clearTravelTimer: ReturnType<typeof criarSegredoPassagemEViagem>['clearTravelTimer']
  readonly setState: (patch: Partial<PlayerState>) => void
  readonly forgetHideWaiting: ReturnType<typeof criarAvisosDoMapa>['forgetHideWaiting']
  readonly send: (message: PlayerMessage | SomFalhouMessage | CutsceneProntaMessage | CutsceneCarregandoMessage | CutsceneVideoDoJogador | MochilaPlayerMessage | TrocaPlayerMessage) => boolean
  readonly isHidden: () => boolean
  readonly perderAjustes: ReturnType<typeof criarPedidosNoAr>['perderAjustes']
  readonly esquecerBatalha: ReturnType<typeof criarPedidosNoAr>['esquecerBatalha']
  readonly code: PlayerConnectionOptions['code']
  readonly name: PlayerConnectionOptions['name']
  readonly options: PlayerConnectionOptions
  readonly peloBilhete: boolean
  readonly storage: StorageLike | null
  readonly createSocket: PlayerConnectionOptions['createSocket']
  readonly url: PlayerConnectionOptions['url']
  readonly isTable: boolean
  readonly handleMessage: (raw: unknown) => void
  readonly stopWalk: () => void
  readonly clearSignalTimers: () => void
  readonly handleMyNotesMessage: ReturnType<typeof criarNotasAcoesELaser>['handleMyNotesMessage']
  readonly clearLaserTimer: ReturnType<typeof criarNotasAcoesELaser>['clearLaserTimer']
  readonly clearPlayerLasers: ReturnType<typeof criarNotasAcoesELaser>['clearPlayerLasers']
  readonly resetOwnLaser: ReturnType<typeof criarNotasAcoesELaser>['resetOwnLaser']
  readonly clearDoorNotice: ReturnType<typeof criarAvisosDoMapa>['clearDoorNotice']
  readonly clearMoveNotice: ReturnType<typeof criarAvisosDoMapa>['clearMoveNotice']
  readonly clearItemTimer: ReturnType<typeof criarPedidosNoAr>['clearItemTimer']
  readonly clearCompraTimer: ReturnType<typeof criarAvisosDosPedidos>['clearCompraTimer']
  readonly clearLeverTimer: ReturnType<typeof criarAvisosDosPedidos>['clearLeverTimer']
  readonly clearHazardNotice: ReturnType<typeof criarAvisosDoMapa>['clearHazardNotice']
  readonly clearCallTimer: ReturnType<typeof criarAvisosDosPedidos>['clearCallTimer']
  readonly clearHideTimer: ReturnType<typeof criarAvisosDoMapa>['clearHideTimer']
  readonly forgetPointActions: ReturnType<typeof criarAvisosDosPedidos>['forgetPointActions']
  readonly forgetWaitingRequests: ReturnType<typeof criarAvisosDosPedidos>['forgetWaitingRequests']
  readonly clearNoiseTimer: ReturnType<typeof criarAvisosDosPedidos>['clearNoiseTimer']
  readonly clearSecretCheckNotice: ReturnType<typeof criarSegredoPassagemEViagem>['clearSecretCheckNotice']
  readonly clearMapSharedTimer: () => void
  readonly clearTokenAction: ReturnType<typeof criarNotasAcoesELaser>['clearTokenAction']
  readonly clearWaitEndedTimer: ReturnType<typeof criarNotasAcoesELaser>['clearWaitEndedTimer']
  readonly clearPassageOpenedTimer: ReturnType<typeof criarSegredoPassagemEViagem>['clearPassageOpenedTimer']
  readonly clearSharedRouteTimer: ReturnType<typeof criarSegredoPassagemEViagem>['clearSharedRouteTimer']
  readonly clearPeekTimer: ReturnType<typeof criarSegredoPassagemEViagem>['clearPeekTimer']
  readonly clearEnvioDePersonagemTimer: ReturnType<typeof criarPedidosNoAr>['clearEnvioDePersonagemTimer']
  readonly clearLivroTimer: ReturnType<typeof criarAvisosDosPedidos>['clearLivroTimer']
  readonly dropQueuedSecretChecks: ReturnType<typeof criarSegredoPassagemEViagem>['dropQueuedSecretChecks']
  readonly NO_PASSAGE_WATCH: ReturnType<typeof criarSegredoPassagemEViagem>['NO_PASSAGE_WATCH']
}

export function criarSocketEVoltaDeQueda(ctx: ContextoDoSocket) {
  function clearAttemptTimer(): void {
    if (ctx.attemptTimer !== null) clearTimeout(ctx.attemptTimer)
    ctx.attemptTimer = null
  }

  function clearReconnectTimers(): void {
    if (ctx.retryTimer !== null) clearTimeout(ctx.retryTimer)
    if (ctx.manualTimer !== null) clearTimeout(ctx.manualTimer)
    ctx.retryTimer = null
    ctx.manualTimer = null
    clearAttemptTimer()
  }

  /**
   * Caiu depois de entrar: o mapa fica, a tela esmaece, e o cliente tenta
   * voltar sozinho. `rev` volta a -1 porque o host responde a volta com o
   * snapshot do rev ATUAL dele — igual ao último que chegou, se ninguém mexeu
   * em nada — e esse snapshot precisa valer.
   */
  function beginReconnect(): void {
    ctx.pending.clear()
    // O host esquece o pedido de passagem de quem cai: "Aguardando o mestre…" mentiria.
    const travelWaiting = ctx.state.travel?.phase === 'waiting'
    if (travelWaiting) ctx.clearTravelTimer()
    // Mesmo para o esconder-se: o disconnect apaga o pedido no host.
    ctx.setState({ rev: -1, reconnecting: { since: Date.now(), attempt: 0, manual: false }, ...(travelWaiting ? { travel: undefined } : {}), ...ctx.forgetHideWaiting() })
    ctx.manualTimer = setTimeout(() => {
      ctx.manualTimer = null
      const info = ctx.state.reconnecting
      if (info !== undefined) ctx.setState({ reconnecting: { ...info, manual: true } })
    }, MANUAL_RECONNECT_AFTER_MS)
    scheduleAttempt()
  }

  function scheduleAttempt(): void {
    const info = ctx.state.reconnecting
    if (info === undefined) return
    if (ctx.retryTimer !== null) clearTimeout(ctx.retryTimer)
    ctx.retryTimer = setTimeout(() => {
      ctx.retryTimer = null
      attemptNow()
    }, reconnectDelayMs(info.attempt + 1))
  }

  function attemptNow(): void {
    const info = ctx.state.reconnecting
    if (info === undefined) return
    if (ctx.retryTimer !== null) clearTimeout(ctx.retryTimer)
    ctx.retryTimer = null
    ctx.setState({ reconnecting: { ...info, attempt: info.attempt + 1 } })
    open()
    const current = ctx.socket
    clearAttemptTimer()
    // O prazo vale até o `welcome`: socket que abre e ninguém responde também prende.
    ctx.attemptTimer = setTimeout(() => {
      ctx.attemptTimer = null
      if (ctx.socket !== current) return
      abandonAttempt()
      scheduleAttempt()
    }, RECONNECT_ATTEMPT_TIMEOUT_MS)
  }

  /** Larga a tentativa no ar sem que o `close` dela conte como queda nova. */
  function abandonAttempt(): void {
    clearAttemptTimer()
    stopPing()
    const current = ctx.socket
    ctx.socket = null
    current?.close()
  }

  function clearWakeProbe(): void {
    if (ctx.wakeProbeTimer !== null) clearTimeout(ctx.wakeProbeTimer)
    ctx.wakeProbeTimer = null
  }

  function stopPing(): void {
    if (ctx.pingTimer !== null) clearInterval(ctx.pingTimer)
    ctx.pingTimer = null
    clearWakeProbe()
  }

  /**
   * O ping diz ao host se a aba está em segundo plano, para ele esperar mais.
   * Com o MOTOR de um minigame ligando (`motorPrendeAPagina`), também, e com
   * a marca dele: a thread vai travar por segundos e nenhum ping sai nesse meio.
   * Todo ping vai numerado, sempre subindo: o `pong` com o número prova que o mestre leu o que saiu antes (MINHAS NOTAS)
   * e mede a ida e volta, que vai no ping seguinte (`ms`) só para a tela dele.
   */
  function sendPing(): void {
    const motor = !ctx.isHidden() && motorPrendeAPagina()
    const aVista = !ctx.isHidden() && !motor
    const ms = aVista ? medidor.tempo() : undefined
    ctx.numeroDoPing += 1
    const saiu = ctx.send({ type: 'ping', ...(aVista ? {} : { away: true }), ...(motor ? { motor: true } : {}), n: ctx.numeroDoPing, ...(ms === undefined ? {} : { ms }) })
    if (saiu) medidor.aoEnviar(ctx.numeroDoPing, aVista)
  }

  /** MINHAS NOTAS: o `pong` diz até onde o mestre leu. Só enquanto há lista por ler ou por confirmar. */
  function repassarPongAsNotas(data: unknown): void {
    if (!ctx.myNotesDirty && !ctx.notasDaEntradaPorLer) return
    const pong = lerPong(data)
    if (pong !== null) ctx.handleMyNotesMessage(pong)
  }

  /** A CONEXÃO na lista do mestre (22/12/2026, item 38): a ida e volta medida nesta página. */
  const medidor = criarMedidorDoPing()

  /** Quanto silêncio a conexão de agora aguenta: aprende com a demora da primeira tela dela (ver `open`). */
  let prazoDoSilencio = SILENCE_DEAD_AFTER_MS

  /**
   * O host sumiu sem fechar? Só conta depois de entrar na sala: antes do
   * `welcome` quem decide quanto esperar é a tela (o prazo do aperto de mão).
   */
  function hostSilent(): boolean {
    const since = Math.max(ctx.lastHeardAt, ctx.watchingSince)
    const prazo = motorPrendeAPagina() ? Math.max(prazoDoSilencio, MOTOR_SILENCIO_MS) : prazoDoSilencio
    return ctx.socket !== null && ctx.state.playerId !== undefined && Date.now() - since >= prazo
  }

  /** O motor de um minigame ainda pode travar esta página: está ligando, ou ligou há pouco e ela não ficou livre. */
  function motorPrendeAPagina(): boolean {
    return ctx.motorLigando || ctx.tiquesAteSossegar > 0
  }

  /** Um tique do ping com o motor na página. Travada, tudo o que o host mandou está na fila: o silêncio conta de agora. */
  function contarOMotor(agora: number, travou: boolean): void {
    if (!motorPrendeAPagina()) return
    if (travou) ctx.watchingSince = agora
    if (ctx.motorLigando) return
    ctx.tiquesAteSossegar = travou ? TIQUES_ATE_O_MOTOR_SOSSEGAR : ctx.tiquesAteSossegar - 1
    // Livre: volta a valer o prazo curto, contado daqui.
    if (ctx.tiquesAteSossegar === 0) ctx.watchingSince = agora
  }

  function pingOrGiveUp(): void {
    const agora = Date.now()
    // A PÁGINA TRAVOU, não o host: o timer chegou muito depois da hora (o motor
    // Godot de um minigame ligando prende a thread por segundos — 5,9 s medidos
    // com a Bolha d'Água, 10/11/2026). O pong que o host mandou nesse meio está
    // na fila, atrás deste timer: derrubar agora perderia o socket vivo (e o
    // "Começar" clicado em seguida não sairia). Confirma como na volta da aba.
    const travou = ctx.ultimoTiqueDoPing !== 0 && agora - ctx.ultimoTiqueDoPing >= PING_ATRASADO_MS
    ctx.ultimoTiqueDoPing = agora
    contarOMotor(agora, travou)
    // Aba oculta: o timer pode estar rodando de minuto em minuto, e o silêncio
    // medido assim é do timer, não do host. Quem decide é o `wake`, à vista.
    if (!ctx.isHidden() && hostSilent()) {
      if (travou) {
        if (ctx.wakeProbeTimer === null) probeAfterWake()
        return
      }
      dropSocket()
      return
    }
    sendPing()
  }

  /** A tela acendeu com o host mudo: ping agora e, sem resposta em `WAKE_PROBE_MS`, volta já. */
  function probeAfterWake(): void {
    ctx.watchingSince = Date.now()
    sendPing()
    clearWakeProbe()
    // Com o motor na página, `WAKE_PROBE_MS` não prova nada: ela trava de novo no meio. Quem decide é o prazo dele.
    if (motorPrendeAPagina()) return
    const probed = ctx.socket
    ctx.wakeProbeTimer = setTimeout(() => {
      ctx.wakeProbeTimer = null
      if (ctx.socket !== probed || ctx.lastHeardAt >= ctx.watchingSince || motorPrendeAPagina()) return
      // Este timer também chegou muito depois da hora: a página travou outra vez, e o pong está atrás dele na fila.
      if (Date.now() - ctx.watchingSince >= PING_ATRASADO_MS) {
        probeAfterWake()
        return
      }
      dropSocket()
      attemptNow()
    }, WAKE_PROBE_MS)
  }

  /** Depois de kicked/closed/error a queda é esperada: o mestre derrubou de propósito. */
  function sessionOver(): boolean {
    return ctx.state.status === 'kicked' || ctx.state.status === 'closed' || ctx.state.status === 'error' || ctx.state.status === 'replaced'
  }

  /** O socket atual morreu (com ou sem `close`): volta sozinho, ou explica na tela. */
  function handleSocketLost(): void {
    // COMPARTILHAR COM O MESTRE: a queda apagou a marca no host; a volta manda a medida de novo.
    ctx.medidaEnviada = null
    // SONS AO VIVO: na volta o mestre manda os loops de novo, no ponto de agora; o parado durante a queda não volta.
    ctx.loopsVivos.clear()
    // A chave era deste socket: a volta recebe outra.
    ctx.chaveDaMidia = null
    // CHAT: a resposta do envio no ar morreu com o socket; "Enviando…" mentiria para sempre.
    if (ctx.state.chatSend !== undefined) ctx.setState({ chatSend: undefined })
    // AJUSTE RÁPIDO: idem — a ficha otimista volta já ao que a mesa tem, em vez de esperar o prazo.
    ctx.perderAjustes()
    // BATALHA F1: a faixa sai; a volta recebe o recorte de agora (o host recomeça a conexão nova do zero).
    ctx.esquecerBatalha()
    if (sessionOver()) return
    if (ctx.state.reconnecting !== undefined) {
      // A tentativa falhou (a rede ainda não voltou): a próxima espera mais.
      clearAttemptTimer()
      scheduleAttempt()
      return
    }
    // VOLTO JÁ: o jogador saiu de propósito (celular no bolso, aba de lado).
    // A queda não vira aviso nem volta sozinha; o "Voltar" religa.
    if (ctx.state.away === true) return
    // Já estava na sala: Wi-Fi que pisca ou tela bloqueada. Volta sozinho.
    if (ctx.state.playerId !== undefined) {
      beginReconnect()
      return
    }
    // Nunca entrou (endereço errado, sala que não existe): a tela explica.
    ctx.setState({ status: 'error', error: CONNECTION_LOST })
  }

  /**
   * Larga o socket que o navegador ainda acha aberto (Wi-Fi que sumiu sem FIN,
   * host que já nos deu como caídos) e segue como se o `close` tivesse chegado.
   * O `close` real, se vier, acha outro socket no lugar e é ignorado.
   */
  function dropSocket(): void {
    const current = ctx.socket
    ctx.socket = null
    stopPing()
    current?.close()
    handleSocketLost()
  }

  /**
   * O `join` do jogador. Com conta: o PIN só até o primeiro `welcome`; depois
   * (e nas voltas de queda) o aparelho lembrado, que é a conta de novo — de
   * outro aparelho também. Sem ele, o resume desta sessão. `null` = a entrada
   * com conta não tem com o que entrar. Sem conta: o resume ou o nome, como sempre.
   */
  function playerJoin(): JoinMessage | null {
    // ENTRAR PELO LOBBY: o bilhete vai sozinho — o host derruba o `join` que o traga com PIN, aparelho ou resume.
    if (ctx.pendingBilhete !== null) return { type: 'join', code: ctx.code, name: ctx.name, ticket: ctx.pendingBilhete }
    if (ctx.pendingPin !== null) {
      const label = ctx.pendingPin.rotulo.length > 0 ? { deviceLabel: ctx.pendingPin.rotulo } : {}
      return { type: 'join', code: ctx.code, name: ctx.name, pin: ctx.pendingPin.pin, ...label }
    }
    const device = ctx.options.conta === undefined || ctx.peloBilhete ? null : readAparelho(ctx.storage)
    if (device !== null) return { type: 'join', code: ctx.code, name: device.nome, device: device.token }
    const resume = readResume(ctx.storage, ctx.code)
    if (resume) return { type: 'join', code: ctx.code, name: ctx.name, resume }
    return ctx.options.conta === undefined ? { type: 'join', code: ctx.code, name: ctx.name } : null
  }

  /** O mestre já aceitou a conexão de agora: o `welcome` (na TV, a espera ou a tela) tirou a página do "conectando" e do "reconectando". */
  function aceita(): boolean {
    return ctx.state.reconnecting === undefined && ctx.state.status !== 'connecting' && !sessionOver()
  }

  /**
   * Este jogador aplica só o que mudou (`net/viewPatch.ts`). `grupo`: lê nele as fichas de colega (`partyTokens`);
   * `vida`: a gente de fundo (`vida.gente`, R0.2a); `blocos`: lê a memória do mapa em blocos. Mestre antigo ignora os campos.
   */
  function avisarQueLeRemendos(): void {
    ctx.send({ type: 'view.patches', grupo: true, vida: true, rastros: true, blocos: true, jogosDeMesa: [...IDS_DOS_JOGOS] })
  }

  /** O mestre aceitou a volta de uma queda: a tela esquece o que ele não vai dizer que acabou, e os pedidos que ele esqueceu. */
  function limparOQueAcabou(): void {
    ctx.clearLaserTimer()
    ctx.clearPlayerLasers()
    ctx.dropQueuedSecretChecks()
    ctx.forgetWaitingRequests()
    ctx.setState(NADA_ACESO)
  }

  function open(): void {
    ctx.pending.clear()
    // A chave é por socket: a do anterior não prova este (o servidor manda outra no primeiro frame).
    ctx.chaveDaMidia = null
    // MINHAS NOTAS: o `pong` deste socket não confirma a lista que saiu por outro; e quem já esteve na sala espera a do mestre antes de mandar a dela.
    ctx.notasNoAr = null
    ctx.notasDaEntradaPorLer = ctx.state.playerId !== undefined
    medidor.zerar()
    const current = ctx.createSocket(ctx.url)
    ctx.socket = current
    prazoDoSilencio = SILENCE_DEAD_AFTER_MS
    let foiAceita = false
    let primeiraTelaChegou = false
    let avisarNoAceite = false
    current.onopen = () => {
      if (ctx.socket !== current) return
      const join = ctx.isTable ? tableJoin(ctx.code, ctx.name, ctx.options.tableKey) : playerJoin()
      if (join === null) {
        // Entrar com a conta sem PIN, sem aparelho lembrado e sem sessão para retomar: só o PIN de novo resolve.
        ctx.setState({ status: 'error', error: 'account_device', reconnecting: undefined })
        current.close()
        return
      }
      // O prazo do silêncio conta a partir de agora, não da conexão anterior.
      ctx.lastHeardAt = Date.now()
      ctx.send(ctx.options.aceitaGzip === true ? { ...join, accept: [ACEITA_GZIP] } : join)
      // Vai depois do `join`, na mesma conexão: o host só aceita o aviso de quem já entrou. Com conta, o PIN, o
      // aparelho e o bilhete são conferidos antes, e quem está sendo conferido ainda não entrou: o aviso espera o aceite.
      avisarNoAceite = join.pin !== undefined || join.device !== undefined || join.ticket !== undefined
      if (!avisarNoAceite) avisarQueLeRemendos()
      stopPing()
      ctx.ultimoTiqueDoPing = Date.now()
      ctx.pingTimer = setInterval(pingOrGiveUp, PING_INTERVAL_MS)
    }
    // Pacote comprimido abre fora de ordem (assíncrono): a entrada o põe de volta na fila.
    // Aberto depois de a conexão trocar de socket, não vale mais nada.
    const receive = criarEntradaEmOrdem((data) => {
      if (ctx.socket !== current) return
      const voltando = ctx.state.reconnecting !== undefined
      ctx.handleMessage(data)
      repassarPongAsNotas(data)
      if (foiAceita || ctx.socket !== current || !aceita()) return
      foiAceita = true
      prazoDoSilencio = PRIMEIRA_TELA_PRAZO_MS
      if (voltando) limparOQueAcabou()
      if (avisarNoAceite) avisarQueLeRemendos()
      // CUTSCENE EM VÍDEO: a que ficou na tela pode ter acabado enquanto ela estava fora. Contar o andamento pergunta:
      // o mestre responde "parar" se a parou, e senão o `preparar` dela já vem a caminho, com o vídeo que ela tem.
      const cutscene = ctx.state.cutsceneVideo
      if (cutscene !== undefined) ctx.send({ type: 'cutscene.video.progresso', exibicao: cutscene.exibicao, pct: cutscene.pct, ...(cutscene.falhou === true ? { falhou: true } : {}) })
    })
    current.onmessage = (event) => {
      if (ctx.socket !== current) return
      const calado = Date.now() - ctx.lastHeardAt
      // Qualquer mensagem do host é prova de vida, não só o pong.
      ctx.lastHeardAt = Date.now()
      // A primeira depois do aceite é a primeira tela (ou a espera): o mestre a manda colada nele. O que ela demorou
      // mede o fio, e a tela da cena seguinte, do mesmo tamanho, cabe no dobro. Fio rápido fica no prazo de sempre.
      if (foiAceita && !primeiraTelaChegou) {
        primeiraTelaChegou = true
        prazoDoSilencio = Math.min(PRIMEIRA_TELA_PRAZO_MS, Math.max(SILENCE_DEAD_AFTER_MS, 2 * calado))
      }
      clearWakeProbe()
      // Antes do `receive`: ele segura o pong atrás de um pacote que ainda abre, e a medida contaria essa espera.
      const pong = lerPong(event.data)
      if (pong !== null) medidor.aoPong(lerNumeroDoPing(pong.n))
      receive(event.data)
    }
    current.onerror = () => {
      // O browser sempre dispara `close` depois; o tratamento fica lá.
    }
    current.onclose = () => {
      if (ctx.socket !== current) return
      // Ninguém mais escuta este socket: o ping para já.
      stopPing()
      // A queda só é tratada depois do que chegou antes dela: o `kicked` ou o
      // `session.replaced` atrás de um pacote ainda abrindo decide que não há volta.
      receive.quandoEsvaziar(() => {
        if (ctx.socket !== current) return
        ctx.socket = null
        handleSocketLost()
      })
    }
  }

  function detach(): void {
    ctx.loopsVivos.clear()
    ctx.chaveDaMidia = null
    clearReconnectTimers()
    ctx.stopWalk()
    stopPing()
    ctx.clearSignalTimers()
    ctx.clearLaserTimer()
    ctx.clearPlayerLasers()
    ctx.resetOwnLaser()
    ctx.clearDoorNotice()
    ctx.clearMoveNotice()
    ctx.clearTravelTimer()
    ctx.clearItemTimer()
    ctx.clearCompraTimer()
    ctx.clearLeverTimer()
    ctx.clearHazardNotice()
    ctx.clearCallTimer()
    ctx.clearHideTimer()
    ctx.forgetPointActions()
    ctx.clearNoiseTimer()
    ctx.clearSecretCheckNotice()
    ctx.clearMapSharedTimer()
    ctx.clearTokenAction()
    ctx.clearWaitEndedTimer()
    ctx.clearPassageOpenedTimer()
    ctx.clearSharedRouteTimer()
    ctx.clearPeekTimer()
    ctx.clearEnvioDePersonagemTimer()
    ctx.perderAjustes()
    ctx.clearLivroTimer()
    ctx.esquecerBatalha()
    const current = ctx.socket
    ctx.socket = null
    current?.close()
  }

  /** Socket novo (reconectar), reaproveitando o resumeToken guardado. */
  function restart(): void {
    detach()
    // `places` fica: o host não reenvia o desenho dos lugares de antes, e o
    // primeiro snapshot da volta solta o que ele não lembrar mais.
    ctx.dropQueuedSecretChecks()
    ctx.received = null
    // As marcas de "me avise" saem: a volta pode cair em outra cena. O Volto
    // já também: quem diz se ele segue fora é o host, na retomada.
    // O chat fica, como na volta automática: o `welcome` zera as listas e as
    // menções não lidas voltam com a história do canal delas.
    ctx.setState({ status: 'connecting', hide: undefined, compra: undefined, balcao: undefined, porAtravessar: undefined, olhares: undefined, ondas: undefined, gente: undefined, avisosDaVida: undefined, alto: undefined, letterPeers: undefined, letterSend: undefined, selfName: undefined, chatSend: undefined, error: undefined, rev: -1, map: undefined, objetosLembrados: undefined, vision: undefined, explored: undefined, ownTokens: undefined, partyTokens: undefined, concealed: undefined, glimpses: undefined, elsewhere: undefined, peek: undefined, pinPeek: undefined, sceneName: undefined, place: undefined, hazards: undefined, hazardNotice: undefined, gatilhos: undefined, andares: undefined, luz: undefined, batalha: undefined, caminhos: undefined, caminhosZerados: undefined, batalhaIniciada: undefined, signals: undefined, doorNotice: undefined, doorRequest: undefined, moveNotice: undefined, travel: undefined, note: undefined, arrival: undefined, item: undefined, lever: undefined, roomText: undefined, notebook: undefined, unreadNotes: undefined, clues: undefined, verbetes: undefined, ocultados: undefined, colecoes: undefined, shownClue: undefined, shownPin: undefined, cluePeers: undefined, clueShow: undefined, call: undefined, reconnecting: undefined, pointNotice: undefined, noise: undefined, ecos: undefined, secretCheckNotice: undefined, mapPeers: undefined, mapShare: undefined, mapShared: undefined, tokenAction: undefined, actedOn: undefined, doorReply: undefined, waitEnded: undefined, waitingTokens: undefined, away: undefined, ...NADA_ACESO, ...ctx.NO_PASSAGE_WATCH, ...NO_ROUTE })
    open()
  }

  return { clearAttemptTimer, clearReconnectTimers, beginReconnect, scheduleAttempt, attemptNow, abandonAttempt, clearWakeProbe, stopPing, sendPing, hostSilent, pingOrGiveUp, probeAfterWake, sessionOver, handleSocketLost, dropSocket, playerJoin, open, detach, restart }
}
