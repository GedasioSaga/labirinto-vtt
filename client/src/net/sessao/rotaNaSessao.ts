import type { criarBalcaoNaSessao } from './balcaoNaSessao'
import { type PlayerMessage, type CenarioLidoMessage, type PinReadMessage, type ViewRejectedMessage, type JoinMessage, type TokenMoveMessage, type SignalMessage, type DoorToggleMessage, type DoorPeekMessage, type TokenEditMessage, type TokenAuraMessage, type ItemAcenderMessage, type ItemUsarMessage, type PinTravelRequestMessage, type CabineCallMessage, type PinPeekRequestMessage, type ClueReadMessage, type ClueShowMessage, type DoorRequestMessage, type CasaBaterMessage, type PinTakeMessage, type PinBuyMessage, type DoorUseKeyMessage, type PinLeverMessage, type ItemGiveMessage, type CoinsGiveMessage, type TradeAnswerMessage, type TradeCounterMessage, type CallRaiseMessage, type PointActionMessage, type LetterSendMessage, type ChatSendMessage, type DestinationMessage, type DiceRollMessage, type SeatClaimMessage, type ViewSwitchMessage, type MapShareMessage, type PinAnswerMessage, type MarkPlaceMessage, type TokenActionRequestMessage, type WaitSetMessage, type AwayMessage, type RouteShowMessage, type TokenPisoMessage, type TokenHideRequestMessage, type VehicleBoardMessage, type VehicleLeaveMessage, type DoorBarMessage, type PinBarMessage, type MyNotesSetMessage, type SecretCheckAnswerMessage, type LaserMessage, type HostMessage } from '../protocol'
import { type HostWorld } from './mundoDaSessao'
import { type HostResult } from './resultadoDaSessao'
import { type LeituraDoPatch } from '../viewPatch'
import { type RevPorConexao } from './revPorConexao'
import { type JogoDeMesaPlayerMessage } from '../protocoloDoJogoDeMesa'
import { type BolhaPlayerMessage } from '../protocoloDaBolha'
import { type FogoPlayerMessage } from '../protocoloDoFogo'
import { type BatalhaDBTPlayerMessage } from '../protocoloDaBatalhaDBT'
import { type DocumentoPlayerMessage } from '../protocoloDoDocumento'
import { type BatalhaPlayerMessage, type BatalhaAcaoPlayerMessage, type BatalhaMiraMessage } from '../protocoloDaBatalha'
import { type AlavancaPlayerMessage } from '../protocoloDaAlavanca'
import { type AlquimiaPlayerMessage } from '../protocoloDaAlquimia'
import { type CassinoNaSessao } from './cassinoNaSessao'
import { type PescaPlayerMessage } from '../protocoloDaPesca'
import { type MedidaCompartilharMessage } from '../protocoloDaMedida'
import { type DancaPlayerMessage } from '../protocoloDaDanca'
import { type TiroPlayerMessage } from '../protocoloDoTiro'
import { type PuzzlePlayerMessage } from '../protocoloDoPuzzle'
import { type PersonagemCriarMessage, type PersonagemEditarMessage, type PersonagemImagemMessage, type PersonagemAjustarMessage } from '../protocoloDoPersonagem'
import { type ObjetoPlayerMessage } from '../protocoloDoObjeto'
import { type LivroPedirMessage } from '../protocoloDoLivro'
import type { DiceRolarMessage } from '../protocoloDosDados'
import type { TokenJeitoMessage } from '../protocoloDoJeito'
import type { FurtividadePlayerMessage } from '../protocoloDaFurtividade'
import type { CanhaoPlayerMessage } from '../protocoloDoCanhao'
import type { TremPlayerMessage } from '../protocoloDoTrem'
import type { ColheitaPlayerMessage } from '../protocoloDaColheita'
import type { PassagemPlayerMessage } from '../protocoloDaPassagem'
import type { PecaDeUsoPlayerMessage } from '../protocoloDasPecasDeUso'
import type { LojaPlayerMessage } from '../protocoloDaLoja'
import type { PinosPlayerMessage } from '../protocoloDosPinos'
import type { VolantePlayerMessage } from '../protocoloDoVolante'
import type { SussurroEnviarMessage } from '../protocoloDoSussurro'
import type { NarracaoNaSessao } from './narracaoNaSessao'

// ROTA NA SESSÃO: cada mensagem do jogador, já validada, vai ao seu tratador.
// O routeMessage é um switch pelo msg.type; os tratadores vêm dos outros criar*NaSessao.
// Quem chama roda protegido (lib/fio/rotaProtegida.ts). Saiu do closure de hostSession.ts (Fase 3).

export interface ContextoDaRota {
  handleJoin: (clientId: string, msg: JoinMessage, world: HostWorld) => HostResult
  handleMove: (clientId: string, msg: TokenMoveMessage, world: HostWorld) => HostResult
  byClient: Map<string, string>
  reply: (clientId: string, msg: HostMessage) => HostResult
  handleResync: (clientId: string, world: HostWorld) => HostResult
  handleViewRejected: (clientId: string, msg: ViewRejectedMessage) => HostResult
  patchClients: Map<string, LeituraDoPatch>
  tableClients: ReadonlySet<string>
  revPorConexao: RevPorConexao
  resendView: (clientId: string, playerId: string, world: HostWorld) => HostResult
  handleSignal: (clientId: string, msg: SignalMessage, world: HostWorld) => HostResult
  handleDestination: (clientId: string, msg: DestinationMessage, world: HostWorld) => HostResult
  handleDoorToggle: (clientId: string, msg: DoorToggleMessage, world: HostWorld) => HostResult
  handleDoorRequest: (clientId: string, msg: DoorRequestMessage, world: HostWorld) => HostResult
  handleCasaBater: (clientId: string, msg: CasaBaterMessage, world: HostWorld) => HostResult
  handleHideRequest: (clientId: string, msg: TokenHideRequestMessage, world: HostWorld) => HostResult
  handleDoorUseKey: (clientId: string, msg: DoorUseKeyMessage, world: HostWorld) => HostResult
  handleDoorPeek: (clientId: string, msg: DoorPeekMessage, world: HostWorld) => HostResult
  handleDoorBar: (clientId: string, msg: DoorBarMessage, world: HostWorld) => HostResult
  handlePinBar: (clientId: string, msg: PinBarMessage, world: HostWorld) => HostResult
  handleTokenEdit: (clientId: string, msg: TokenEditMessage, world: HostWorld) => HostResult
  handleTokenAura: (clientId: string, msg: TokenAuraMessage, world: HostWorld) => HostResult
  handleItemAcender: (clientId: string, msg: ItemAcenderMessage, world: HostWorld) => HostResult
  handleItemUsar: (clientId: string, msg: ItemUsarMessage, world: HostWorld) => HostResult
  handlePersonagemCriar: (clientId: string, msg: PersonagemCriarMessage, world: HostWorld) => HostResult
  handlePersonagemEditar: (clientId: string, msg: PersonagemEditarMessage, world: HostWorld) => HostResult
  handlePersonagemImagem: (clientId: string, msg: PersonagemImagemMessage, world: HostWorld) => HostResult
  handlePersonagemAjustar: (clientId: string, msg: PersonagemAjustarMessage, world: HostWorld) => HostResult
  handleLivroPedir: (clientId: string, msg: LivroPedirMessage, world: HostWorld) => HostResult
  handleTravelRequest: (clientId: string, msg: PinTravelRequestMessage, world: HostWorld) => HostResult
  handlePeek: (clientId: string, msg: PinPeekRequestMessage, world: HostWorld) => HostResult
  handleTravelCancel: (clientId: string) => HostResult
  handleCabineCall: (clientId: string, msg: CabineCallMessage, world: HostWorld) => HostResult
  handlePlayerLaser: (clientId: string, msg: LaserMessage, world: HostWorld) => HostResult
  handleMedidaDoJogador: (clientId: string, msg: MedidaCompartilharMessage, world: HostWorld) => HostResult
  handleMiraDaBatalha: (clientId: string, msg: BatalhaMiraMessage, world: HostWorld) => HostResult
  handleBatalha: (clientId: string, msg: BatalhaPlayerMessage | BatalhaAcaoPlayerMessage, world: HostWorld) => HostResult
  handleBatalhaDBT: (clientId: string, msg: BatalhaDBTPlayerMessage, world: HostWorld) => HostResult
  handleClueRead: (clientId: string, msg: ClueReadMessage, world: HostWorld) => HostResult
  handleCluePeers: (clientId: string, world: HostWorld) => HostResult
  handleClueShow: (clientId: string, msg: ClueShowMessage, world: HostWorld) => HostResult
  handlePinTake: (clientId: string, msg: PinTakeMessage, world: HostWorld) => HostResult
  handlePinBuy: (clientId: string, msg: PinBuyMessage, world: HostWorld) => HostResult
  handleBalcaoFalar: ReturnType<typeof criarBalcaoNaSessao>['handleBalcaoFalar']
  handleBalcaoVender: ReturnType<typeof criarBalcaoNaSessao>['handleBalcaoVender']
  handleItemGive: (clientId: string, msg: ItemGiveMessage, world: HostWorld) => HostResult
  handleCoinsGive: (clientId: string, msg: CoinsGiveMessage, world: HostWorld) => HostResult
  handleTradeAnswer: (clientId: string, msg: TradeAnswerMessage, world: HostWorld) => HostResult
  handleTradeCounter: (clientId: string, msg: TradeCounterMessage, world: HostWorld) => HostResult
  handleCallRaise: (clientId: string, msg: CallRaiseMessage) => HostResult
  handleMyNotesSet: (clientId: string, msg: MyNotesSetMessage) => HostResult
  handleCallLower: (clientId: string) => HostResult
  handlePointAction: (clientId: string, msg: PointActionMessage, world: HostWorld) => HostResult
  handleDiceRoll: (clientId: string, msg: DiceRollMessage | DiceRolarMessage) => HostResult
  handlePinLever: (clientId: string, msg: PinLeverMessage, world: HostWorld) => HostResult
  handleObjetoAcionar: (clientId: string, msg: { propId: string }, world: HostWorld) => HostResult
  handleSeatClaim: (clientId: string, msg: SeatClaimMessage, world: HostWorld) => HostResult
  handlePinRead: (clientId: string, msg: PinReadMessage) => HostResult
  handleCenarioLido: (clientId: string, msg: CenarioLidoMessage, world: HostWorld) => HostResult
  handleSecretCheckAnswer: (clientId: string, msg: SecretCheckAnswerMessage) => HostResult
  handleViewSwitch: (clientId: string, msg: ViewSwitchMessage, world: HostWorld) => HostResult
  handleMapShare: (clientId: string, msg: MapShareMessage, world: HostWorld) => HostResult
  handlePinAnswer: (clientId: string, msg: PinAnswerMessage, world: HostWorld) => HostResult
  handleMarkPlace: (clientId: string, msg: MarkPlaceMessage, world: HostWorld) => HostResult
  handleTokenAction: (clientId: string, msg: TokenActionRequestMessage, world: HostWorld) => HostResult
  handleWaitSet: (clientId: string, msg: WaitSetMessage, world: HostWorld) => HostResult
  handleWaitClear: (clientId: string) => HostResult
  handleAway: (clientId: string, msg: AwayMessage) => HostResult
  handleRouteShow: (clientId: string, msg: RouteShowMessage, world: HostWorld) => HostResult
  handleLetterPeers: (clientId: string) => HostResult
  handleLetterSend: (clientId: string, msg: LetterSendMessage) => HostResult
  handleTokenPiso: (clientId: string, msg: TokenPisoMessage, world: HostWorld) => HostResult
  handleVehicleBoard: (clientId: string, msg: VehicleBoardMessage, world: HostWorld) => HostResult
  handleVehicleLeave: (clientId: string, msg: VehicleLeaveMessage, world: HostWorld) => HostResult
  handleTrem: (clientId: string, msg: TremPlayerMessage, world: HostWorld) => HostResult
  handleChatSend: (clientId: string, msg: ChatSendMessage, world: HostWorld) => HostResult
  handleDanca: (clientId: string, msg: DancaPlayerMessage) => HostResult
  handleFogo: (clientId: string, msg: FogoPlayerMessage, world: HostWorld) => HostResult
  handleBolha: (clientId: string, msg: BolhaPlayerMessage, world: HostWorld) => HostResult
  handleAlavanca: (clientId: string, msg: AlavancaPlayerMessage, world: HostWorld) => HostResult
  handleAlquimia: (clientId: string, msg: AlquimiaPlayerMessage, world: HostWorld) => HostResult
  cassinoNaSessao: Pick<CassinoNaSessao, 'handle' | 'handleKeno' | 'handleBingo' | 'handlePachinko'>
  handlePesca: (clientId: string, msg: PescaPlayerMessage, world: HostWorld) => HostResult
  handleObjeto: (clientId: string, msg: ObjetoPlayerMessage, world: HostWorld) => HostResult
  handleColheita: (clientId: string, msg: ColheitaPlayerMessage, world: HostWorld) => HostResult
  handlePassagem: (clientId: string, msg: PassagemPlayerMessage, world: HostWorld) => HostResult
  handlePecaDeUso: (clientId: string, msg: PecaDeUsoPlayerMessage, world: HostWorld) => HostResult
  handleVolante: (clientId: string, msg: VolantePlayerMessage, world: HostWorld) => HostResult
  handleLoja: (clientId: string, msg: LojaPlayerMessage, world: HostWorld) => HostResult
  handlePinos: (clientId: string, msg: PinosPlayerMessage, world: HostWorld) => HostResult
  handlePuzzle: (clientId: string, msg: PuzzlePlayerMessage, world: HostWorld) => HostResult
  handleDocumento: (clientId: string, msg: DocumentoPlayerMessage, world: HostWorld) => HostResult
  handleTiro: (clientId: string, msg: TiroPlayerMessage, world: HostWorld) => HostResult
  handleJogoDeMesa: (clientId: string, msg: JogoDeMesaPlayerMessage, world: HostWorld) => HostResult
  handleTokenJeito: (clientId: string, msg: TokenJeitoMessage, world: HostWorld) => HostResult
  handleFurtividade: (clientId: string, msg: FurtividadePlayerMessage, world: HostWorld) => HostResult
  handleCanhao: (clientId: string, msg: CanhaoPlayerMessage, world: HostWorld) => HostResult
  telaAoAvisar: (clientId: string, world: HostWorld) => HostResult
  handleSussurro: (clientId: string, msg: SussurroEnviarMessage) => HostResult
  handleNarracaoSubiu: NarracaoNaSessao['handleNarracaoSubiu']
}

export function criarRotaNaSessao(ctx: ContextoDaRota) {
  const {
    handleJoin, handleMove, byClient, reply, handleResync, handleViewRejected, patchClients, tableClients, revPorConexao, resendView, handleSignal, handleDestination,
    handleDoorToggle, handleDoorRequest, handleCasaBater, handleHideRequest, handleDoorUseKey, handleDoorPeek, handleDoorBar, handlePinBar,
    handleTokenEdit, handleTokenAura, handleItemAcender, handleItemUsar, handlePersonagemCriar, handlePersonagemEditar,
    handlePersonagemImagem, handlePersonagemAjustar, handleLivroPedir, handleTravelRequest, handlePeek, handleTravelCancel,
    handleCabineCall, handlePlayerLaser, handleMedidaDoJogador, handleMiraDaBatalha, handleBatalha, handleBatalhaDBT,
    handleClueRead, handleCluePeers, handleClueShow, handlePinTake, handlePinBuy, handleBalcaoFalar, handleBalcaoVender, handleItemGive, handleCoinsGive,
    handleTradeAnswer, handleTradeCounter, handleCallRaise, handleMyNotesSet, handleCallLower, handlePointAction, handleDiceRoll,
    handlePinLever, handleObjetoAcionar, handleSeatClaim, handlePinRead, handleCenarioLido, handleSecretCheckAnswer, handleViewSwitch, handleMapShare,
    handlePinAnswer, handleMarkPlace, handleTokenAction, handleWaitSet, handleWaitClear, handleAway, handleRouteShow,
    handleLetterPeers, handleLetterSend, handleTokenPiso, handleVehicleBoard, handleVehicleLeave, handleTrem, handleChatSend, handleDanca,
    handleFogo, handleBolha, handleAlavanca, handleAlquimia, cassinoNaSessao, handlePesca, handleObjeto, handleColheita, handlePassagem, handlePecaDeUso, handleVolante, handleLoja, handlePinos, handlePuzzle, handleDocumento, handleTiro,
    handleJogoDeMesa, handleTokenJeito, handleFurtividade, handleCanhao, telaAoAvisar, handleSussurro, handleNarracaoSubiu,
  } = ctx

  /** Cada mensagem já validada vai ao seu tratador. Quem chama roda protegido (`lib/fio/rotaProtegida.ts`): o erro vira aviso, sem rollback. */
  function routeMessage(clientId: string, msg: PlayerMessage, world: HostWorld): HostResult {
    switch (msg.type) {
      case 'join':
        return handleJoin(clientId, msg, world)
      case 'token.move':
        return handleMove(clientId, msg, world)
      case 'ping':
        // Só quem está na sala ouve o pong: a conexão dada como caída fica
        // sem resposta, e o cliente dela nota o silêncio e volta pelo resume.
        // `n` (22/12/2026, item 38): o número do ping volta no pong, para ela medir a ida e volta. Página antiga não o manda.
        return byClient.has(clientId) ? reply(clientId, msg.n === undefined ? { type: 'pong' } : { type: 'pong', n: msg.n }) : { outbound: [] }
      case 'view.resync':
        return handleResync(clientId, world)
      case 'view.rejected':
        return handleViewRejected(clientId, msg)
      case 'view.patches': {
        // A MEMÓRIA EM BLOCOS vale também para a TV da mesa, que não aplica remendo.
        const memoriaGrossa = msg.blocos === true && (byClient.has(clientId) || tableClients.has(clientId)) && revPorConexao.avisouBlocos(clientId)
        // Antes do join (ou depois de um join recusado) morre calado: um
        // `not_joined` aqui chegaria depois do `bad_code` e o apagaria na tela.
        const playerId = byClient.get(clientId)
        if (playerId === undefined) return { outbound: [] }
        patchClients.set(clientId, { grupo: msg.grupo === true, vida: msg.vida === true, rastros: msg.rastros === true, jogosDeMesa: msg.jogosDeMesa })
        const deNovo: HostResult = msg.vida === true ? telaAoAvisar(clientId, world) : { outbound: [] }
        // Mapa grande: a tela do `join` foi com a memória mais grossa, e parada ela ficaria assim até algo mudar.
        return memoriaGrossa && deNovo.outbound.length === 0 ? resendView(clientId, playerId, world) : deNovo
      }
      case 'signal':
        return handleSignal(clientId, msg, world)
      case 'destination':
        return handleDestination(clientId, msg, world)
      case 'door.toggle':
        return handleDoorToggle(clientId, msg, world)
      case 'door.request':
        return handleDoorRequest(clientId, msg, world)
      case 'casa.bater':
        return handleCasaBater(clientId, msg, world)
      case 'token.hide.request':
        return handleHideRequest(clientId, msg, world)
      case 'door.useKey':
        return handleDoorUseKey(clientId, msg, world)
      case 'door.peek':
        return handleDoorPeek(clientId, msg, world)
      case 'door.bar':
        return handleDoorBar(clientId, msg, world)
      case 'pin.bar':
        return handlePinBar(clientId, msg, world)
      case 'token.edit':
        return handleTokenEdit(clientId, msg, world)
      case 'token.aura':
        return handleTokenAura(clientId, msg, world)
      case 'token.jeito':
        return handleTokenJeito(clientId, msg, world)
      case 'furtiva.pedra':
      case 'furtiva.lanterna':
        return handleFurtividade(clientId, msg, world)
      case 'canhao.pegar':
      case 'canhao.atirar':
      case 'canhao.largar':
        return handleCanhao(clientId, msg, world)
      case 'item.acender':
        return handleItemAcender(clientId, msg, world)
      case 'item.usar':
        return handleItemUsar(clientId, msg, world)
      case 'personagem.criar':
        return handlePersonagemCriar(clientId, msg, world)
      case 'personagem.editar':
        return handlePersonagemEditar(clientId, msg, world)
      case 'personagem.imagem':
        return handlePersonagemImagem(clientId, msg, world)
      case 'personagem.ajustar':
        return handlePersonagemAjustar(clientId, msg, world)
      case 'livro.pedir':
        return handleLivroPedir(clientId, msg, world)
      case 'pin.travel.request':
        return handleTravelRequest(clientId, msg, world)
      case 'pin.peek':
        return handlePeek(clientId, msg, world)
      case 'pin.travel.cancel':
        return handleTravelCancel(clientId)
      case 'cabine.call':
        return handleCabineCall(clientId, msg, world)
      case 'laser':
        return handlePlayerLaser(clientId, msg, world)
      case 'medida.compartilhar':
        return handleMedidaDoJogador(clientId, msg, world)
      case 'batalha.mira':
        return handleMiraDaBatalha(clientId, msg, world)
      case 'batalha.passar':
      case 'batalha.desfazer':
      case 'batalha.agir':
      case 'batalha.reagir':
      case 'batalha.dano':
      case 'batalha.armas':
      case 'batalha.zerarCarga':
      case 'batalha.recarregar':
      case 'batalha.passiva':
      case 'batalha.evoluir':
      case 'batalha.invocar':
      case 'batalha.marcar':
      case 'batalha.ajustar':
      case 'batalha.contador':
      case 'batalha.ajuda':
      case 'batalha.queda':
      case 'batalha.companions':
        return handleBatalha(clientId, msg, world)
      case 'batalhaDBT.declarar':
      case 'batalhaDBT.agir':
      case 'batalhaDBT.responder':
      case 'batalhaDBT.passar':
      case 'batalhaDBT.desfazer':
        return handleBatalhaDBT(clientId, msg, world)
      case 'clue.read':
        return handleClueRead(clientId, msg, world)
      case 'clue.peers':
        return handleCluePeers(clientId, world)
      case 'clue.show':
        return handleClueShow(clientId, msg, world)
      case 'pin.take':
        return handlePinTake(clientId, msg, world)
      case 'pin.buy':
        return handlePinBuy(clientId, msg, world)
      case 'balcao.falar':
        return handleBalcaoFalar(clientId, msg, world)
      case 'balcao.vender':
        return handleBalcaoVender(clientId, msg, world)
      case 'item.give':
        return handleItemGive(clientId, msg, world)
      case 'coins.give':
        return handleCoinsGive(clientId, msg, world)
      case 'trade.answer':
        return handleTradeAnswer(clientId, msg, world)
      case 'trade.counter':
        return handleTradeCounter(clientId, msg, world)
      case 'call.raise':
        return handleCallRaise(clientId, msg)
      case 'mynotes.set':
        return handleMyNotesSet(clientId, msg)
      case 'call.lower':
        return handleCallLower(clientId)
      case 'point.action':
        return handlePointAction(clientId, msg, world)
      case 'dice.roll':
      case 'dice.rolar':
        return handleDiceRoll(clientId, msg)
      case 'pin.lever':
        return handlePinLever(clientId, msg, world)
      case 'seat.claim':
        return handleSeatClaim(clientId, msg, world)
      case 'pin.read':
        return handlePinRead(clientId, msg)
      case 'cenario.lido':
        return handleCenarioLido(clientId, msg, world)
      case 'secret.check.answer':
        return handleSecretCheckAnswer(clientId, msg)
      case 'view.switch':
        return handleViewSwitch(clientId, msg, world)
      case 'map.share':
        return handleMapShare(clientId, msg, world)
      case 'pin.answer':
        return handlePinAnswer(clientId, msg, world)
      case 'mark.place':
        return handleMarkPlace(clientId, msg, world)
      case 'token.action':
        return handleTokenAction(clientId, msg, world)
      case 'wait.set':
        return handleWaitSet(clientId, msg, world)
      case 'wait.clear':
        return handleWaitClear(clientId)
      case 'away':
        return handleAway(clientId, msg)
      case 'route.show':
        return handleRouteShow(clientId, msg, world)
      case 'letter.peers':
        return handleLetterPeers(clientId)
      case 'letter.send':
        return handleLetterSend(clientId, msg)
      case 'token.piso':
        return handleTokenPiso(clientId, msg, world)
      case 'vehicle.board':
        return handleVehicleBoard(clientId, msg, world)
      case 'vehicle.leave':
        return handleVehicleLeave(clientId, msg, world)
      case 'trem.subir':
      case 'trem.descer':
        return handleTrem(clientId, msg, world)
      case 'chat.send':
        return handleChatSend(clientId, msg, world)
      case 'sussurro.enviar':
        return handleSussurro(clientId, msg)
      case 'narracao.subiu':
        return handleNarracaoSubiu(clientId, msg)
      case 'danca.pronto':
      case 'danca.toques':
      case 'danca.fim':
      case 'danca.desistir':
        return handleDanca(clientId, msg)
      case 'fogo.pedir':
      case 'fogo.pronto':
      case 'fogo.entradas':
      case 'fogo.hash':
      case 'fogo.fim':
      case 'fogo.desistir':
        return handleFogo(clientId, msg, world)
      case 'bolha.pedir':
      case 'bolha.pronto':
      case 'bolha.fim':
      case 'bolha.desistir':
        return handleBolha(clientId, msg, world)
      case 'alavanca.pedir':
      case 'alavanca.pronto':
      case 'alavanca.giro':
      case 'alavanca.pausa':
      case 'alavanca.continuar':
      case 'alavanca.desistir':
        return handleAlavanca(clientId, msg, world)
      case 'alquimia.pedir':
      case 'alquimia.preparar':
      case 'alquimia.fim':
      case 'alquimia.sair':
        return handleAlquimia(clientId, msg, world)
      case 'cassino.pedir':
      case 'cassino.girar':
      case 'cassino.comprar':
      case 'cassino.vender':
      case 'cassino.pilha':
      case 'cassino.voltar':
      case 'cassino.sair':
        return cassinoNaSessao.handle(clientId, msg, world)
      case 'keno.apostar':
      case 'keno.tirar':
      case 'keno.vi':
        return cassinoNaSessao.handleKeno(clientId, msg, world)
      case 'bingo.cartelas':
      case 'bingo.gritar':
        return cassinoNaSessao.handleBingo(clientId, msg, world)
      case 'pachinko.andar':
      case 'pachinko.ver':
        return cassinoNaSessao.handlePachinko(clientId, msg, world)
      case 'pesca.pedir':
      case 'pesca.pronto':
      case 'pesca.vivo':
      case 'pesca.lance':
      case 'pesca.fim':
        return handlePesca(clientId, msg, world)
      case 'objeto.abrir':
      case 'objeto.venceu':
        return handleObjeto(clientId, msg, world)
      case 'objeto.acionar':
        return handleObjetoAcionar(clientId, msg, world)
      case 'colheita.abrir':
      case 'colheita.colher':
        return handleColheita(clientId, msg, world)
      case 'passagem.mover':
        return handlePassagem(clientId, msg, world)
      case 'quadro.olhar':
      case 'quadro.fechar':
      case 'quadro.prender':
      case 'quadro.tirar':
      case 'extintor.usar':
      case 'plataforma.ir':
        return handlePecaDeUso(clientId, msg, world)
      case 'volante.dirigir':
      case 'volante.pedir':
      case 'volante.passar':
      case 'volante.responder':
      case 'volante.largar':
      case 'volante.altura':
      case 'volante.guindaste':
        return handleVolante(clientId, msg, world)
      case 'loja.entrar':
      case 'loja.sair':
      case 'loja.fazer':
        return handleLoja(clientId, msg, world)
      case 'pino.tocar':
      case 'pino.notar':
      case 'pino.resolver':
      case 'pino.guardar':
        return handlePinos(clientId, msg, world)
      case 'puzzle.entrar':
      case 'puzzle.acao':
      case 'puzzle.sair':
        return handlePuzzle(clientId, msg, world)
      case 'documento.ler':
      case 'documento.lido':
        return handleDocumento(clientId, msg, world)
      case 'tiro.pedir':
      case 'tiro.pronto':
      case 'tiro.vivo':
      case 'tiro.fim':
      case 'tiro.desistir':
        return handleTiro(clientId, msg, world)
      case 'jogoDeMesa.abrir':
      case 'jogoDeMesa.desafiar':
      case 'jogoDeMesa.cancelar':
      case 'jogoDeMesa.responder':
      case 'jogoDeMesa.chamar':
      case 'jogoDeMesa.lance':
      case 'jogoDeMesa.desistir':
      case 'jogoDeMesa.assistir':
      case 'jogoDeMesa.sair':
        return handleJogoDeMesa(clientId, msg, world)
    }
  }

  return {
    routeMessage,
  }
}
