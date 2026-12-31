/**
 * A mensagem que chega do jogador (`net:message`): o `onMessage` lê o
 * `clientId`, valida o pedido e entrega à sessão; a entrada com conta confere
 * a credencial fora da sessão; e o `concludeMessage` faz o que vem depois da
 * resposta: despachar, avisar o mestre, gravar e refazer as vistas. Saiu do
 * `createHostBridge` (Fase 3).
 */
import type { BatidaNaCasa } from '../sessao/resultadoDaSessao'
import { linhasDoAviso } from '../../lib/ajusteDaFicha'
import { isRecord } from '../../lib/fio/validar'
import { useTentativasNasFechadurasStore } from '../../stores/tentativasNasFechadurasStore'
import type { Combinado } from '../../transicoes/largada'
import type { ApelidosDoVulto } from '../apelidosDoVulto'
import type { ToastSink } from '../avisosDaPonte'
import type { DancaDesfechoSinal } from '../dancaNoHost'
import type { AppliedDocumento } from '../documentoNoHost'
import type { PortaDasContas, VeredictoDaConta } from '../entradaComConta'
import type { PassoDoVolante } from '../sessao/tiposDosPedidos'
import type { PassoDosPinos } from '../sessao/pinosNaSessao'
import type { AppliedDoor, AppliedItems, AppliedMark, AppliedNivelDaAgua, AppliedTransfer, BarDispute, ChamadaParaMestre, ContaEntrou, Doacao, DoorRequest, FichasPeloNome, HideRequest, HostPeek, HostResult, HostSession, HostWorld, ItemRequest, LetterRequest, LockAttempt, MasterCall, PartesDoBroadcast, PedidoAoNpc, PedidoDoMundo, PersonagemSemToken, ToqueDaAutomacao, PlayerInfo, PointActionRequest, PurchaseRequest, ReclaimedSeat, ReturnCandidate, SeatClaim, TokenActionRequest, TradeUpdate, TrancaAviso, TravelCancelled, TravelRequest } from '../hostSession'
import type { AppliedObjetoAberto } from '../objetoNoHost'
import { lerCutsceneCarregando, lerCutscenePronta, lerCutsceneVideoDoJogador, parsePlayerMessage, parseSomFalhou, type CutsceneVideoDoJogador, type SomFalhouMessage } from '../protocol'
import { parseSomTocou, type SomTocouMessage } from '../protocoloDoSomDoLugar'
import type { AppliedPuzzle } from '../puzzleNoHost'
import { PREFIXO_DA_IMAGEM_DO_CHAT } from '../protocoloDaImagemDoChat'
import type { CampanhaNaPonte } from './campanhaNaPonte'
import { avisarConexao } from './conexaoNaPonte'
import type { EcoNaPonte, PedidoDeEco } from './ecoNaPonte'
import type { ImagemDoChatNaPonte } from './imagemDoChatNaPonte'
import { accountCredentialOf, entrouNaSala, parseClientId, type AccountCredential } from './leitoresDaPonte'
import { KICK_ON_JOIN_ERROR, PLAYER_JOINED_TOAST_MS } from './limitesDaPonte'
import { accountDeviceFailedText, doorKeyLine, secretCheckAnswerText } from './textosDaPonte'
import type { HostBridgeDeps, RoomInfo } from './tiposDaPonte'

/**
 * O que a mensagem do jogador lê da ponte: quase tudo, porque o
 * `concludeMessage` encaminha cada resultado da sessão ao seu aviso. A sessão e
 * a sala de agora (`let` do `createHostBridge`) entram como `lerSessao` e
 * `lerSalaAtual`.
 */
export interface ContextoDasMensagens {
  deps: HostBridgeDeps
  now: () => number
  toastSink: ToastSink
  lerSessao: () => HostSession | null
  lerSalaAtual: () => RoomInfo | null
  lastHeard: Map<string, number>
  awayClients: Set<string>
  /** Quem está ligando o motor de um minigame (`ping` com `motor`): a página trava, viva. */
  motorLigando: Set<string>
  gzipClients: Set<string>
  largadasEmCurso: Map<number, Combinado>
  accountJoinsInFlight: Set<string>
  world: () => HostWorld
  notifyPlayersIfChanged: () => void
  scheduleMyNotesSave: () => void
  notifyMasterChat: () => void
  persistChatLine: (result: HostResult) => void
  notifyDancaIfChanged: () => void
  notifyPuzzlesIfChanged: () => void
  notifyPescaIfChanged: () => void
  notifyFogoIfChanged: () => void
  notifyBolhaIfChanged: () => void
  notifyTiroIfChanged: () => void
  notifyJogosDeMesaIfChanged: () => void
  entregarPremioDaDanca: (result: HostResult) => HostResult
  aplicarDesfechoDaDanca: (sinal: DancaDesfechoSinal) => void
  notifyAlavancaIfChanged: () => void
  /** Grava o baú, o puzzle e o documento antes da resposta; `false` = a ficha foi recusada e nada mudou (`desafiosNaPonte.ts`). */
  gravarDesafio: (result: HostResult) => boolean
  aplicarObjetoAberto: (aplicado: AppliedObjetoAberto) => void
  aplicarPuzzle: (aplicado: AppliedPuzzle) => void
  aplicarDocumento: (aplicado: AppliedDocumento) => void
  notifySecretChecksIfChanged: () => void
  dispatch: (result: HostResult) => Promise<void>
  receberFalhaDeSom: (clientId: string, falha: SomFalhouMessage | SomTocouMessage) => void
  receberDoVideo: (clientId: string, msg: CutsceneVideoDoJogador) => void
  /** A CAMPANHA (`campanhaNaPonte.ts`): `campanha.*` de quem entrou. */
  receberDaCampanha: CampanhaNaPonte['receberDaCampanha']
  /** A IMAGEM DO CHAT (`imagemDoChatNaPonte.ts`): `chat.imagem.*` de quem entrou. */
  receberImagemDoChat: ImagemDoChatNaPonte['receberImagemDoChat']
  sendThenKick: (result: HostResult, clientId: string) => Promise<void>
  broadcastNow: (partes?: PartesDoBroadcast) => void
  onWaitsChanged: () => void
  announceTable: () => void
  announceJoin: (clientId: string, offlineBefore: ReadonlySet<string>) => void
  announceAccountJoin: (entrou: ContaEntrou) => void
  announceNamedJoin: (entrou: FichasPeloNome) => void
  announceUndelivered: (playerId: string, nome: string, semToken: readonly PersonagemSemToken[], jaComOutro: readonly string[]) => void
  announceReclaim: (reclaimed: ReclaimedSeat) => void
  completeItems: (result: HostResult, change: AppliedItems) => boolean
  askSeatClaim: (claim: SeatClaim) => void
  askItem: (request: ItemRequest) => void
  askPedidoAoNpc: (pedido: PedidoAoNpc) => void
  askPurchase: (request: PurchaseRequest) => void
  announceTrade: (update: TradeUpdate) => void
  applyDoorAndBroadcast: (door: AppliedDoor, eco?: PedidoDeEco | null) => void
  applyNivelDaAguaAndBroadcast: (agua: AppliedNivelDaAgua) => void
  /** O MUNDO QUE MUDA (ideia 8): o gatilho acionado, para o mestre deixar (ou mudar na hora). */
  pedirMudancaDoMundo: (pedido: PedidoDoMundo) => void
  /** A AUTOMAÇÃO (fatia e): o toque que a lista deixou seguir, para rodar na hora ou pedir o Deixar. */
  pedirAutomacao: (toque: ToqueDaAutomacao) => void
  /** OS PINOS NOVOS: o passo que o toque dela abriu (`pinosNaPonte.ts`). */
  rodarPinos: (passos: readonly PassoDosPinos[]) => void
  /** O ECO DO MECANISMO: o da alavanca ligada direto na porta ou na água, e a frase de quem puxou. */
  ecoDaPonte: Pick<EcoNaPonte, 'pedidoDe' | 'frase'>
  announceTranca: (aviso: TrancaAviso) => void
  announceDoacao: (doacao: Doacao) => void
  askBarDispute: (dispute: BarDispute) => void
  askDoor: (request: DoorRequest) => void
  avisarBatida: (batida: BatidaNaCasa) => void
  askHide: (request: HideRequest) => void
  announceCall: (call: MasterCall) => void
  pruneCallToasts: () => void
  askPointAction: (request: PointActionRequest) => void
  askAction: (request: TokenActionRequest) => void
  askLetter: (letter: LetterRequest) => void
  completeTransfer: (result: HostResult, transfer: AppliedTransfer) => void
  concluirVolante: (result: HostResult, passos: readonly PassoDoVolante[]) => void
  acertarVolante: () => void
  announceDoor: (door: AppliedDoor) => void
  askTravel: (request: TravelRequest) => void
  dropReplaced: (clientId: string) => void
  askReturn: (candidate: ReturnCandidate) => void
  restoreStoredOf: (playerId: string, newOwner: string | null) => string[]
  pruneReturnToasts: () => void
  announcePeek: (peek: HostPeek) => void
  dropTravelToast: (cancelled: TravelCancelled) => void
  announceCabineCall: (chamada: ChamadaParaMestre) => void
  tellLockAttempt: (attempt: LockAttempt) => void
  tellMarkPlaced: (mark: AppliedMark) => void
  apelidos: ApelidosDoVulto
}

export function criarMensagensNaPonte(ctx: ContextoDasMensagens) {
  const {
    deps,
    now,
    toastSink,
    lerSessao,
    lerSalaAtual,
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
    pedirAutomacao,
    rodarPinos,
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
    acertarVolante,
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
    apelidos,
  } = ctx

  const onMessage = (event: { payload: unknown }) => {
    const session = lerSessao()
    if (session === null || !isRecord(event.payload)) return
    const clientId = parseClientId(event.payload.clientId)
    if (clientId === null) return
    // Qualquer mensagem é prova de vida, não só o ping.
    lastHeard.set(clientId, now())
    // SONS AO VIVO: o canal é só mestre → jogador. Do jogador (ou da TV) que ENTROU vale só o
    // `som.falhou` (e o `som.tocou`, que o desfaz), e nada de som passa pela sessão: ninguém faz o host tocar ou parar. Antes da
    // marca de "aba de lado": o `som.falhou` sai da F5 sozinho, não prova que alguém olha a aba.
    // Quem não entrou segue para a sessão, que recusa e derruba (`concludeMessage`), como todo lixo.
    // O VULTO tem id próprio no fio: daqui para dentro vale o do mapa.
    const crua: unknown = apelidos.naEntrada(clientId, event.payload.msg)
    if (isRecord(crua) && typeof crua.type === 'string' && crua.type.startsWith('som.') && entrouNaSala(session, clientId)) {
      const falha = parseSomFalhou(crua) ?? parseSomTocou(crua)
      if (falha !== null) receberFalhaDeSom(clientId, falha)
      return
    }
    // CUTSCENE EM VÍDEO: andamento, pronta e fim do vídeo de quem ENTROU ficam fora da sessão, como o `som.falhou`.
    if (isRecord(crua) && typeof crua.type === 'string' && crua.type.startsWith('cutscene.video.') && entrouNaSala(session, clientId)) {
      const doVideo = lerCutsceneVideoDoJogador(crua)
      if (doVideo !== null) receberDoVideo(clientId, doVideo)
      return
    }
    // LARGADA COMBINADA: o "pronta" de quem ENTROU também fica fora da sessão, como o `som.falhou`.
    // Só vale para um preparo em curso que espera por esta conexão; o resto (repetido, atrasado, inventado) some.
    if (isRecord(crua) && crua.type === 'cutscene.pronta' && entrouNaSala(session, clientId)) {
      const pronta = lerCutscenePronta(crua)
      if (pronta !== null) largadasEmCurso.get(pronta.preparo)?.pronta(clientId)
      return
    }
    // E a batida de quem ainda carrega ("estou viva"): a mesa espera por ela até o teto maior.
    if (isRecord(crua) && crua.type === 'cutscene.carregando' && entrouNaSala(session, clientId)) {
      const carregando = lerCutsceneCarregando(crua)
      if (carregando !== null) largadasEmCurso.get(carregando.preparo)?.carregando(clientId)
      return
    }
    // CAMPANHA (22/12/2026): as cartas e a página mostrada de quem ENTROU ficam fora da sessão; o freio de ritmo é de lá.
    if (isRecord(crua) && typeof crua.type === 'string' && crua.type.startsWith('campanha.') && entrouNaSala(session, clientId)) {
      receberDaCampanha(clientId, crua)
      return
    }
    // IMAGEM DO CHAT (23/12/2026): os pedaços de quem ENTROU ficam fora da sessão até virarem imagem conferida.
    if (isRecord(crua) && typeof crua.type === 'string' && crua.type.startsWith(PREFIXO_DA_IMAGEM_DO_CHAT) && entrouNaSala(session, clientId)) {
      receberImagemDoChat(clientId, crua)
      return
    }
    // Só o ping diz em que plano está a aba; qualquer outra mensagem vem de quem está olhando.
    const parsed = parsePlayerMessage(crua)
    if (parsed?.type === 'ping' && parsed.away === true) awayClients.add(clientId)
    else awayClients.delete(clientId)
    // O motor do minigame só acaba quando um ping diz: o "Pronto" e as entradas do jogo saem com ele ainda travando a página.
    if (parsed?.type === 'ping') {
      if (parsed.motor === true) motorLigando.add(clientId)
      else motorLigando.delete(clientId)
    }
    // Antes de a sessão responder: o `welcome` e o mapa que saem deste join já vão comprimidos.
    if (parsed?.type === 'join') {
      if (parsed.accept?.includes('gzip') === true) gzipClients.add(clientId)
      else gzipClients.delete(clientId)
    }
    const before = session.listPlayers()
    if (parsed?.type === 'ping') avisarConexao(deps, before, clientId, parsed)
    // Tela da mesa conta como "já entrou": o lixo que ela mandasse depois não a derruba como join recusado.
    const wasTable = session.isTable(clientId)
    const wasJoined = wasTable || before.some((p) => p.clientId === clientId)
    // CONTAS: o PIN (ou o aparelho) é conferido aqui, fora da sessão, que é síncrona; ela só recebe quem passou.
    // Sem `deps.contas` (a Visão de jogador), o `join` com PIN segue para a sessão, que o recusa.
    const credential = parsed?.type === 'join' && !wasJoined ? accountCredentialOf(parsed) : null
    if (parsed?.type === 'join' && credential !== null && deps.contas !== undefined) {
      void entrarComConta(deps.contas, clientId, parsed.code, parsed.name, credential)
      return
    }
    // O bilhete só vale conferido aqui: na sessão, ele viraria uma entrada só pelo nome.
    if (credential?.kind === 'ticket') {
      void sendThenKick({ outbound: [{ clientId, msg: { type: 'account.refused', reason: 'unavailable' } }] }, clientId)
      return
    }
    concludeMessage(clientId, session.handleMessage(clientId, crua, world()), before, wasJoined)
  }

  /**
   * CONTAS DOS JOGADORES — a entrada com nome + PIN ou com o aparelho
   * lembrado (`net/entradaComConta.ts`). Uma por conexão; a recusa responde e
   * derruba a conexão, como o código errado: cada nova tentativa paga um
   * socket novo. Na entrada com PIN, o aparelho ganha o segredo que o deixa
   * entrar sozinho da próxima vez — mandado UMA vez, depois do `welcome`.
   * O bilhete do Lobby confere com as regras da sala publicada agora
   * (`deps.regrasDoBilhete`) e não dá segredo de aparelho.
   */
  const conferirCredencial = (contas: PortaDasContas, name: string, credential: AccountCredential): Promise<VeredictoDaConta> => {
    switch (credential.kind) {
      case 'device':
        return contas.entrarComAparelho(credential.device)
      case 'pin':
        return contas.entrarComPin(name, credential.pin)
      case 'ticket':
        // Sem a sala no Lobby (sem internet, pasta sem campanha, Visão de jogador): `null`, e o bilhete é recusado.
        return contas.entrarComBilhete(credential.ticket, deps.regrasDoBilhete === undefined ? null : deps.regrasDoBilhete())
    }
  }

  const entrarComConta = async (contas: PortaDasContas, clientId: string, code: string, name: string, credential: AccountCredential) => {
    const currentRoom = lerSalaAtual()
    const room = lerSessao()
    if (room === null || accountJoinsInFlight.has(clientId)) return
    // Código errado não chega a gastar conferência: recusa (e derruba) como a sessão faria.
    if (code !== currentRoom?.code) {
      void sendThenKick({ outbound: [{ clientId, msg: { type: 'error', reason: 'bad_code' } }] }, clientId)
      return
    }
    accountJoinsInFlight.add(clientId)
    try {
      const verdict = await conferirCredencial(contas, name, credential)
      // A conexão caiu (ou a sala fechou) enquanto conferia: não há a quem responder.
      if (lerSessao() !== room || !accountJoinsInFlight.has(clientId)) return
      if (!verdict.ok) {
        const retry = verdict.esperarS === undefined ? {} : { retryInS: verdict.esperarS }
        void sendThenKick({ outbound: [{ clientId, msg: { type: 'account.refused', reason: verdict.motivo, ...retry } }] }, clientId)
        return
      }
      const before = room.listPlayers()
      const result = room.joinWithAccount(clientId, { code, conta: verdict.conta }, world())
      concludeMessage(clientId, result, before, false)
      if (credential.kind !== 'pin' || result.contaEntrou === undefined) return
      const token = await contas.lembrarAparelho(verdict.conta.id, credential.deviceLabel)
      if (lerSessao() !== room || !accountJoinsInFlight.has(clientId)) return
      if (token === null) toastSink.push('error', accountDeviceFailedText(verdict.conta.nome))
      else void dispatch({ outbound: [{ clientId, msg: { type: 'account.device', token } }] })
    } finally {
      accountJoinsInFlight.delete(clientId)
    }
  }

  /** O que vem depois da resposta da sessão: despachar, avisar o mestre, gravar, refazer o mapa de todos. */
  const concludeMessage = (clientId: string, respondido: HostResult, before: PlayerInfo[], wasJoined: boolean) => {
    const session = lerSessao()
    if (session === null) return
    const result = entregarPremioDaDanca(respondido)
    const rejectedJoin =
      !wasJoined && result.outbound.some((o) => (o.msg.type === 'error' && KICK_ON_JOIN_ERROR.has(o.msg.reason)) || o.msg.type === 'account.refused')
    if (rejectedJoin) {
      // Conexão que nem entrou manda lixo, código que a sessão recusa ou é TV recusada: responde
      // e libera a vaga no Rust. O código errado de verdade o Rust já barra antes
      // de chegar aqui; esta recusa é a defesa da sessão, não o caminho comum.
      void sendThenKick(result, clientId)
      return
    }
    // O baú, o puzzle e o papel gravam antes da resposta: "você levou" com a ficha recusada seria mentira.
    if (!gravarDesafio(result)) {
      void dispatch({ outbound: result.seNaoGravar?.() ?? [] })
      return
    }
    // Pino livre: a passagem já vem decidida. O `scene.changed` do resultado
    // só pode sair DEPOIS de a ficha mudar de cena, então quem despacha é a
    // mesma conclusão do "Deixar ir".
    if (result.applyTransfer !== undefined) completeTransfer(result, result.applyTransfer)
    // Item livre ou "Dar a…": grava antes de responder, pelo mesmo motivo.
    else if (result.applyItems !== undefined) {
      // Não gravou: o gesto não aconteceu, e nada do que vem abaixo (a doação, a colheita, a troca aceita, o caderno) é dito a ninguém.
      if (!completeItems(result, result.applyItems)) {
        notifyPlayersIfChanged()
        return
      }
      // O LOJISTA ATENDEU sem o mestre: ele lê o que saiu e o que entrou.
      if (result.avisoDaLoja !== undefined) toastSink.push('info', result.avisoDaLoja)
    }
    // O volante: a ficha vai para cima do veículo (ou volta para dentro) antes de qualquer tela.
    else if (result.volante !== undefined) concluirVolante(result, result.volante)
    else {
      const sent = dispatch(result)
      // A sineta da loja não grava nada, e o mestre tem de ouvi-la.
      if (result.avisoDaLoja !== undefined) toastSink.push('info', result.avisoDaLoja)
      // Aba nova da mesma pessoa: a velha lê "session.replaced" e só depois cai.
      const replaced = result.replacedClientId
      if (replaced !== undefined) void sent.then(() => dropReplaced(replaced))
    }
    if (result.returnCandidate !== undefined) askReturn(result.returnCandidate)
    if (!wasJoined) {
      // Voltou (resume) quem teve a ficha guardada: ela volta ao mapa, de novo dele.
      const joined = session.listPlayers().find((p) => p.clientId === clientId)
      const restored = joined !== undefined && restoreStoredOf(joined.playerId, joined.playerId).length > 0
      // Voltou quem teve a ficha emprestada: quem a jogava precisa do mapa sem ela.
      // CONTAS: quem entrou com a conta ganhou ficha — os colegas veem o dono novo no mapa de agora.
      const accountTokens = result.contaEntrou !== undefined && result.contaEntrou.tokenIds.length > 0
      // MUNDO DO LIVRO: idem para quem entrou pelo nome ligado a fichas.
      const namedTokens = result.fichasPeloNome !== undefined && result.fichasPeloNome.tokenIds.length > 0
      if (restored || accountTokens || namedTokens || result.loansReturned !== undefined) broadcastNow()
    }
    // A Ana voltou pelo resume: a pergunta "Ana voltou?" que outro aparelho provocou já não vale.
    pruneReturnToasts()
    if (result.signal !== undefined) deps.onSignal?.(result.signal)
    if (result.playerLaser !== undefined) deps.onPlayerLaser?.(result.playerLaser)
    if (result.medidaDoJogador !== undefined) deps.onMedidaDoJogador?.(result.medidaDoJogador)
    if (result.call !== undefined) announceCall(result.call)
    // Mão baixada: a linha do chamado sai da caixa.
    pruneCallToasts()
    if (result.pointAction !== undefined) askPointAction(result.pointAction)
    if (result.diceRoll !== undefined) deps.onDiceRoll?.(result.diceRoll)
    persistChatLine(result)
    if (result.chatChanged === true) notifyMasterChat()
    if (result.seatClaim !== undefined) askSeatClaim(result.seatClaim)
    if (result.applyMove !== undefined) {
      const { tokenId, x, y, sceneId, rumo, caminho } = result.applyMove
      // Cena aberta: a mesma chamada de sempre, sem o quarto argumento. O rumo só vem do veículo com corpo.
      if (caminho !== undefined) deps.applyMove(tokenId, x, y, sceneId, rumo, caminho)
      else if (rumo !== undefined) deps.applyMove(tokenId, x, y, sceneId, rumo)
      else if (sceneId === undefined) deps.applyMove(tokenId, x, y)
      else deps.applyMove(tokenId, x, y, sceneId)
      // Caça 12/11 (O1): a tela de quem andou sai já; a dos colegas da cena dele, uma por tarefa logo em seguida.
      broadcastNow({ primeiro: clientId })
    }
    if (result.alquimiaDoGrupo !== undefined) deps.definirAlquimiaDoGrupo?.(result.alquimiaDoGrupo)
    if (result.festaDoCassino !== undefined) deps.onFestaDoCassino?.(result.festaDoCassino)
    // Com `applyItems` as telas já saíram, no `completeItems` acima.
    if (result.acesasMudaram === true && result.applyItems === undefined) broadcastNow()
    if (result.telaMudou === true) broadcastNow({ primeiro: clientId })
    if (result.colheitaFeita !== undefined) toastSink.push('info', result.colheitaFeita.texto, undefined, { chave: result.colheitaFeita.chave })
    if (result.applyPassagem !== undefined) {
      const { propId, abrir, destranca, sceneId, texto } = result.applyPassagem
      deps.applyPassagem?.(propId, abrir, destranca, sceneId)
      broadcastNow()
      toastSink.push('info', texto)
    }
    if (result.applyNaPeca !== undefined) {
      const { mudar, sceneId, aviso } = result.applyNaPeca
      deps.applyNaPeca?.(mudar, sceneId)
      broadcastNow()
      if (aviso !== undefined) toastSink.push('info', aviso)
    }
    // Antes da porta e da água: a tela que elas difundem já vai sem o aviso que some depois de usado.
    if (result.usoDaAlavanca !== undefined) deps.applyUsoDoAviso?.(result.usoDaAlavanca.pinId, result.usoDaAlavanca.sceneId)
    const eco = result.usoDaAlavanca === undefined ? null : ecoDaPonte.pedidoDe({ tipo: 'pino', id: result.usoDaAlavanca.pinId }, result.usoDaAlavanca.sceneId)
    if (result.applyDoor !== undefined) {
      // Todos veem a porta nova: o mestre pela store, os jogadores pelo snapshot imediato.
      applyDoorAndBroadcast(result.applyDoor, eco)
      // Com a chave, o aviso é o `doorKeyLine` logo abaixo (e sem quem destranque a porta nem abriu).
      // Com o ferrolho, é o da tranca: "passou o ferrolho" já diz que fechou.
      if (result.applyDoor.unlock !== true && result.trancaAviso === undefined) announceDoor(result.applyDoor)
    }
    if (result.applyNivelDaAgua !== undefined) applyNivelDaAguaAndBroadcast(result.applyNivelDaAgua)
    ecoDaPonte.frase({ clientId }, eco)
    if (result.mudarOMundo !== undefined) pedirMudancaDoMundo(result.mudarOMundo)
    // A lista roda depois da ligação antiga (plano §3: "o antigo roda primeiro e a lista depois").
    if (result.automacao !== undefined) pedirAutomacao(result.automacao)
    if (result.pinos !== undefined) rodarPinos(result.pinos)
    if (result.trancaAviso !== undefined) {
      announceTranca(result.trancaAviso)
      // Ferrolho sem porta a mexer, ou barra de pino: só a sessão mudou, e a
      // marca de quem está do lado da tranca sai no recorte novo.
      if (result.applyDoor === undefined) broadcastNow()
    }
    // TELA RECUSADA (análise 18/11/2026, 2.2): a tela do jogador ficou parada; o mestre fica sabendo qual campo.
    if (result.telaRecusada !== undefined) {
      const quem = result.telaRecusada.playerName === '' ? 'um jogador' : result.telaRecusada.playerName
      toastSink.push('error', `A tela de ${quem} recusou o mapa (campo "${result.telaRecusada.campo}") e ficou parada na anterior. Peça para ele recarregar a página; se voltar, avise o Claude.`)
    }
    // Sem quem destranque, a porta não abriu: o aviso não pode dizer que abriu.
    if (result.doorKeyUsed !== undefined && deps.unlockAndOpenDoor !== undefined) toastSink.push('info', doorKeyLine(result.doorKeyUsed))
    if (result.peek !== undefined) announcePeek(result.peek)
    // DAR ITEM: só depois de gravar (o `completeItems` acima); sem quem grave, nada mudou de mão e ninguém é avisado.
    if (result.doacao !== undefined && deps.applyItems !== undefined) announceDoacao(result.doacao)
    if (result.barDispute !== undefined) askBarDispute(result.barDispute)
    if (result.travelRequest !== undefined) {
      if (deps.applyTransfer === undefined) {
        // Integrador sem transferência: ninguém do lado do mestre saberia atender.
        void dispatch(session.denyTravel(result.travelRequest.requestId))
      } else askTravel(result.travelRequest)
    }
    if (result.travelCancelled !== undefined) dropTravelToast(result.travelCancelled)
    if (result.doorRequest !== undefined) {
      // Integrador sem quem destranque: a pergunta não teria resposta que abrisse a porta.
      if (deps.unlockAndOpenDoor === undefined) void dispatch(session.denyDoorRequest(result.doorRequest.requestId))
      else askDoor(result.doorRequest)
    }
    if (result.batidaNaCasa !== undefined) avisarBatida(result.batidaNaCasa)
    if (result.hideRequest !== undefined) {
      // Integrador sem quem esconda a ficha: "Deixar" não teria o que fazer.
      if (deps.hideToken === undefined) void dispatch(session.denyHide(result.hideRequest.requestId))
      else askHide(result.hideRequest)
    }
    if (result.itemRequest !== undefined) {
      // Integrador sem quem grave a mochila: "Deixar" não teria como entregar.
      if (deps.applyItems === undefined) void dispatch(session.denyItemRequest(result.itemRequest.requestId))
      else askItem(result.itemRequest)
    }
    if (result.pedidoAoNpc !== undefined) {
      // Integrador sem quem grave a mochila: "Aceitar" não teria como entregar.
      if (deps.applyItems === undefined) void dispatch(session.recusarPedidoAoNpc(result.pedidoAoNpc.requestId, ''))
      else askPedidoAoNpc(result.pedidoAoNpc)
    }
    // "Mostrar meu mapa a…" aceito: o colega recebe o trecho no snapshot de agora.
    if (result.mapShared !== undefined) broadcastNow()
    if (result.actionRequest !== undefined) askAction(result.actionRequest)
    if (result.myNotesChanged === true) scheduleMyNotesSave()
    if (result.purchaseRequest !== undefined) {
      // Integrador sem quem grave a mochila: "Vender" não teria como entregar.
      if (deps.applyItems === undefined) void dispatch(session.denyPurchase(result.purchaseRequest.requestId))
      else askPurchase(result.purchaseRequest)
    }
    if (result.tradeUpdate !== undefined) announceTrade(result.tradeUpdate)
    if (result.chamadaDeCabine !== undefined) announceCabineCall(result.chamadaDeCabine)
    if (result.letter !== undefined) askLetter(result.letter)
    // ESPIAR PELA PASSAGEM: o mestre lê quem olhou e para onde, e decide se alguém de lá percebe.
    if (result.pinPeek !== undefined) {
      const { playerName, pinLabel, toSceneName } = result.pinPeek
      toastSink.push('info', `${playerName} espiou por ${pinLabel} → ${toSceneName}`)
    }
    if (result.applyTokenEdit !== undefined && deps.applyTokenEdit !== undefined) {
      // Mesma regra da porta: o mestre vê pela store, os outros jogadores pelo snapshot imediato.
      deps.applyTokenEdit(result.applyTokenEdit)
      broadcastNow()
    }
    if (result.applyPersonagem !== undefined && deps.applyPersonagem !== undefined) {
      // O mestre vê pela aventura (a janela da ficha aberta acompanha); quem
      // pediu já recebeu a ficha nova na resposta, e o broadcast não a repete.
      deps.applyPersonagem(result.applyPersonagem)
      broadcastNow()
      const { criadoPor, ajustadoPor, personagem } = result.applyPersonagem
      if (criadoPor !== undefined) toastSink.push('info', `${criadoPor} criou a ficha de personagem ${personagem.nome}.`)
      // AJUSTE RÁPIDO do jogador: UM aviso por jogador e ficha, trocado no
      // lugar a cada pedido (a chave), com o que ele mudou na última janela
      // já juntado — dez cliques no "−" são "HP 600 → 590", não dez avisos.
      const linhas = ajustadoPor === undefined ? [] : linhasDoAviso(personagem.historico, ajustadoPor)
      if (ajustadoPor !== undefined && linhas.length > 0) {
        toastSink.push('info', `${ajustadoPor} ajustou ${personagem.nome}: ${linhas.join(' · ')}`, undefined, { chave: `ajuste-da-ficha:${personagem.id}:${ajustadoPor}` })
      }
    }
    if (result.applyLock !== undefined && deps.applyLock !== undefined) {
      // Mesma regra da porta: o cartão do jogador perde a fechadura no snapshot de agora.
      deps.applyLock(result.applyLock)
      broadcastNow()
    }
    if (result.lockAttempt !== undefined) tellLockAttempt(result.lockAttempt)
    if (result.applyMark !== undefined && deps.applyMark !== undefined) {
      // Mesma regra da porta: o mestre vê pela store, quem conhece o ponto pelo snapshot de agora.
      deps.applyMark(result.applyMark)
      broadcastNow()
      tellMarkPlaced(result.applyMark)
    }
    if (result.secretCheckAnswer !== undefined) {
      // Só na tela do mestre: o painel e o aviso. Não há `net_send` com o resultado.
      const answer = result.secretCheckAnswer
      toastSink.push('info', secretCheckAnswerText(answer.playerName, answer.label, answer.result), PLAYER_JOINED_TOAST_MS)
      notifySecretChecksIfChanged()
    }
    if (result.dancaDesfecho !== undefined) aplicarDesfechoDaDanca(result.dancaDesfecho)
    if (result.applyObjetoAberto !== undefined) aplicarObjetoAberto(result.applyObjetoAberto)
    if (result.applyPuzzle !== undefined) aplicarPuzzle(result.applyPuzzle)
    if (result.tentativaNaFechadura !== undefined) useTentativasNasFechadurasStore.getState().registrar(result.tentativaNaFechadura)
    if (result.applyDocumento !== undefined) aplicarDocumento(result.applyDocumento)
    if (result.waitsChanged === true) onWaitsChanged()
    if (result.applyPiso !== undefined && deps.applyPiso !== undefined) {
      // O jogador que subiu recebe o piso novo, e quem ficou deixa de vê-lo, no snapshot imediato.
      deps.applyPiso(result.applyPiso)
      broadcastNow()
    }
    if (result.applyVehicle !== undefined && deps.applyVehicle !== undefined) {
      // Quem subiu (ou desceu) lê "No veículo" — e o motorista novo, o dele — no snapshot imediato.
      deps.applyVehicle(result.applyVehicle)
      broadcastNow()
    }
    // O pedido do volante novo, respondido ou caído: a linha da Caixa e o prazo dele.
    acertarVolante()
    notifyPlayersIfChanged()
    notifyDancaIfChanged()
    notifyFogoIfChanged()
    notifyBolhaIfChanged()
    notifyAlavancaIfChanged()
    notifyPescaIfChanged()
    notifyTiroIfChanged()
    notifyJogosDeMesaIfChanged()
    notifyPuzzlesIfChanged()
    if (wasJoined) return
    if (session.isTable(clientId)) announceTable()
    else if (result.reclaimed !== undefined) announceReclaim(result.reclaimed)
    else if (result.contaEntrou !== undefined && result.contaEntrou.tokenIds.length > 0) announceAccountJoin(result.contaEntrou)
    else if (result.fichasPeloNome !== undefined && result.fichasPeloNome.tokenIds.length > 0) announceNamedJoin(result.fichasPeloNome)
    // Troca de aba da mesma pessoa não é chegada; e quem provocou "Ana voltou?" já tem o aviso dele na Caixa.
    else if (result.replacedClientId === undefined && result.returnCandidate === undefined) {
      announceJoin(clientId, new Set(before.filter((p) => !p.connected).map((p) => p.playerId)))
    }
    // MUNDO DO LIVRO: o que não deu para entregar (D2 sem token; ficha com outro do mesmo nome).
    const { contaEntrou, fichasPeloNome } = result
    if (contaEntrou?.semToken !== undefined) announceUndelivered(contaEntrou.playerId, contaEntrou.nome, contaEntrou.semToken, [])
    if (fichasPeloNome !== undefined) announceUndelivered(fichasPeloNome.playerId, fichasPeloNome.nome, fichasPeloNome.semToken, fichasPeloNome.jaComOutro)
  }

  return {
    onMessage,
  }
}
